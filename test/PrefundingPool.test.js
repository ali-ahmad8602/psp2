const { expect } = require("chai");
const { ethers } = require("hardhat");

describe("PrefundingPool", function () {
  let factory, mockUSDC, pool;
  let owner, psp, liquidityProvider;
  const CREDIT_LIMIT = ethers.parseUnits("100000", 6); // 100k USDC
  const YIELD_BPS = 5; // 0.05% per day
  const GRACE_PERIOD = 30;

  beforeEach(async function () {
    [owner, psp, liquidityProvider] = await ethers.getSigners();

    // Deploy MockUSDC
    const MockUSDC = await ethers.getContractFactory("MockUSDC");
    mockUSDC = await MockUSDC.deploy();

    // Deploy Factory
    const Factory = await ethers.getContractFactory("PrefundingPoolFactory");
    factory = await Factory.deploy();

    // Deploy Pool via Factory
    const tx = await factory.deployPool(
      CREDIT_LIMIT,
      YIELD_BPS,
      GRACE_PERIOD,
      psp.address,
      await mockUSDC.getAddress()
    );
    const receipt = await tx.wait();

    // Get pool address from event
    const event = receipt.logs.find(log => {
      try {
        const parsed = factory.interface.parseLog(log);
        return parsed?.name === "PoolDeployed";
      } catch {
        return false;
      }
    });
    const poolAddress = factory.interface.parseLog(event).args.poolAddress;
    pool = await ethers.getContractAt("PrefundingPool", poolAddress);

    // Mint USDC to owner for testing
    await mockUSDC.mint(owner.address, ethers.parseUnits("500000", 6));
  });

  describe("Deployment", function () {
    it("Should set correct configuration", async function () {
      const config = await pool.getPoolConfig();
      expect(config.creditLimit).to.equal(CREDIT_LIMIT);
      expect(config.yieldBps).to.equal(YIELD_BPS);
      expect(config.gracePeriodDays).to.equal(GRACE_PERIOD);
      expect(config.pspWallet).to.equal(psp.address);
      expect(config.owner).to.equal(owner.address);
    });

    it("Should be registered in factory", async function () {
      const pools = await factory.getAllPools();
      expect(pools.length).to.equal(1);
      expect(pools[0]).to.equal(await pool.getAddress());
    });
  });

  describe("Liquidity Management", function () {
    const depositAmount = ethers.parseUnits("50000", 6);

    it("Should allow owner to deposit liquidity", async function () {
      await mockUSDC.approve(await pool.getAddress(), depositAmount);
      await expect(pool.depositLiquidity(depositAmount))
        .to.emit(pool, "LiquidityDeposited")
        .withArgs(owner.address, depositAmount, depositAmount);

      const stats = await pool.getPoolStats();
      expect(stats.totalDeposited).to.equal(depositAmount);
      expect(stats.availableLiquidity).to.equal(depositAmount);
    });

    it("Should allow owner to withdraw available liquidity", async function () {
      await mockUSDC.approve(await pool.getAddress(), depositAmount);
      await pool.depositLiquidity(depositAmount);

      const withdrawAmount = ethers.parseUnits("20000", 6);
      await expect(pool.withdrawLiquidity(withdrawAmount))
        .to.emit(pool, "LiquidityWithdrawn");

      const stats = await pool.getPoolStats();
      expect(stats.totalDeposited).to.equal(depositAmount - withdrawAmount);
    });

    it("Should prevent non-owner from depositing", async function () {
      await mockUSDC.mint(psp.address, depositAmount);
      await mockUSDC.connect(psp).approve(await pool.getAddress(), depositAmount);
      await expect(pool.connect(psp).depositLiquidity(depositAmount))
        .to.be.revertedWith("Not owner");
    });
  });

  describe("Loan Disbursement", function () {
    const depositAmount = ethers.parseUnits("50000", 6);
    const loanAmount = ethers.parseUnits("10000", 6);
    const loanId = 1001;

    beforeEach(async function () {
      await mockUSDC.approve(await pool.getAddress(), depositAmount);
      await pool.depositLiquidity(depositAmount);
    });

    it("Should disburse loan to PSP wallet", async function () {
      const pspBalanceBefore = await mockUSDC.balanceOf(psp.address);

      await expect(pool.disburseLoan(loanId, loanAmount))
        .to.emit(pool, "LoanDisbursed")
        .withArgs(loanId, loanAmount, psp.address, await getBlockTimestamp());

      const pspBalanceAfter = await mockUSDC.balanceOf(psp.address);
      expect(pspBalanceAfter - pspBalanceBefore).to.equal(loanAmount);

      const loan = await pool.getLoan(loanId);
      expect(loan.amount).to.equal(loanAmount);
      expect(loan.isRepaid).to.equal(false);
    });

    it("Should prevent loan exceeding credit limit", async function () {
      const excessAmount = CREDIT_LIMIT + ethers.parseUnits("1", 6);
      await mockUSDC.mint(owner.address, excessAmount);
      await mockUSDC.approve(await pool.getAddress(), excessAmount);
      await pool.depositLiquidity(excessAmount - depositAmount);

      await expect(pool.disburseLoan(loanId, excessAmount))
        .to.be.revertedWith("Exceeds available credit");
    });

    it("Should prevent duplicate loan IDs", async function () {
      await pool.disburseLoan(loanId, loanAmount);
      await expect(pool.disburseLoan(loanId, loanAmount))
        .to.be.revertedWith("Loan ID already exists");
    });
  });

  describe("Loan Repayment", function () {
    const depositAmount = ethers.parseUnits("50000", 6);
    const loanAmount = ethers.parseUnits("10000", 6);
    const loanId = 1001;

    beforeEach(async function () {
      await mockUSDC.approve(await pool.getAddress(), depositAmount);
      await pool.depositLiquidity(depositAmount);
      await pool.disburseLoan(loanId, loanAmount);

      // Give PSP tokens to repay
      await mockUSDC.mint(psp.address, ethers.parseUnits("20000", 6));
    });

    it("Should calculate yield correctly", async function () {
      // Advance time by 5 days
      await ethers.provider.send("evm_increaseTime", [5 * 24 * 60 * 60]);
      await ethers.provider.send("evm_mine");

      const yieldDue = await pool.calculateYieldDue(loanId);
      // Yield = 10000 * 5 * 5 / 10000 = 2.5 USDC
      const expectedYield = ethers.parseUnits("2.5", 6);
      expect(yieldDue).to.equal(expectedYield);
    });

    it("Should process full repayment", async function () {
      // Advance time by 5 days
      await ethers.provider.send("evm_increaseTime", [5 * 24 * 60 * 60]);
      await ethers.provider.send("evm_mine");

      const totalDue = await pool.getTotalDue(loanId);
      await mockUSDC.connect(psp).approve(await pool.getAddress(), totalDue);

      await expect(pool.connect(psp).repayLoan(loanId))
        .to.emit(pool, "LoanRepaid");

      const loan = await pool.getLoan(loanId);
      expect(loan.isRepaid).to.equal(true);
      expect(loan.principalRepaid).to.equal(loanAmount);
    });
  });

  describe("Shutdown", function () {
    const depositAmount = ethers.parseUnits("50000", 6);

    beforeEach(async function () {
      await mockUSDC.approve(await pool.getAddress(), depositAmount);
      await pool.depositLiquidity(depositAmount);
    });

    it("Should allow owner to initiate shutdown", async function () {
      await expect(pool.initiateShutdown())
        .to.emit(pool, "ShutdownInitiated");

      const stats = await pool.getPoolStats();
      expect(stats.isShutdownInitiated).to.equal(true);
    });

    it("Should prevent new loans after shutdown", async function () {
      await pool.initiateShutdown();
      await expect(pool.disburseLoan(1001, ethers.parseUnits("1000", 6)))
        .to.be.revertedWith("Pool is shutdown");
    });

    it("Should allow finalization after grace period with no active loans", async function () {
      await pool.initiateShutdown();

      // Advance time past grace period
      await ethers.provider.send("evm_increaseTime", [31 * 24 * 60 * 60]);
      await ethers.provider.send("evm_mine");

      await expect(pool.finalizeShutdown())
        .to.emit(pool, "PoolFinalized");
    });
  });

  // Helper function
  async function getBlockTimestamp() {
    const block = await ethers.provider.getBlock("latest");
    return block.timestamp;
  }
});
