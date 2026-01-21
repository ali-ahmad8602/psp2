// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import "@openzeppelin/contracts/utils/ReentrancyGuard.sol";
import "@openzeppelin/contracts/utils/Pausable.sol";
import "./interfaces/IPrefundingPool.sol";

/**
 * @title PrefundingPool
 * @notice A pool that provides prefunding liquidity to PSPs
 * @dev Single depositor (owner) provides liquidity, loans are disbursed to PSP wallet
 */
contract PrefundingPool is IPrefundingPool, ReentrancyGuard, Pausable {
    using SafeERC20 for IERC20;

    // ============ State Variables ============

    // Configuration (immutable after deployment)
    uint256 public immutable creditLimit;
    uint256 public immutable yieldBps; // Basis points per day (5 bps = 0.05%)
    uint256 public immutable gracePeriodDays;
    address public immutable pspWallet;
    IERC20 public immutable stablecoin;
    address public immutable owner;

    // Pool state
    uint256 public totalDeposited;
    uint256 public totalLoaned;
    uint256 public totalYieldEarned;
    uint256 public activeLoansCount;

    // Shutdown state
    bool public isShutdownInitiated;
    uint256 public shutdownTimestamp;

    // Loan tracking
    mapping(uint256 => Loan) public loans;
    uint256[] public activeLoanIds;

    // ============ Constants ============

    uint256 private constant BPS_DENOMINATOR = 10000;
    uint256 private constant SECONDS_PER_DAY = 86400;

    // ============ Modifiers ============

    modifier onlyOwner() {
        require(msg.sender == owner, "Not owner");
        _;
    }

    modifier notShutdown() {
        require(!isShutdownInitiated, "Pool is shutdown");
        _;
    }

    modifier onlyDuringGracePeriod() {
        require(isShutdownInitiated, "Shutdown not initiated");
        require(block.timestamp <= shutdownTimestamp + (gracePeriodDays * SECONDS_PER_DAY), "Grace period ended");
        _;
    }

    // ============ Constructor ============

    constructor(
        uint256 _creditLimit,
        uint256 _yieldBps,
        uint256 _gracePeriodDays,
        address _pspWallet,
        address _stablecoin,
        address _owner
    ) {
        require(_creditLimit > 0, "Invalid credit limit");
        require(_yieldBps > 0 && _yieldBps <= 1000, "Invalid yield bps"); // Max 10% per day
        require(_gracePeriodDays > 0, "Invalid grace period");
        require(_pspWallet != address(0), "Invalid PSP wallet");
        require(_stablecoin != address(0), "Invalid stablecoin");
        require(_owner != address(0), "Invalid owner");

        creditLimit = _creditLimit;
        yieldBps = _yieldBps;
        gracePeriodDays = _gracePeriodDays;
        pspWallet = _pspWallet;
        stablecoin = IERC20(_stablecoin);
        owner = _owner;
    }

    // ============ External Functions ============

    /**
     * @notice Deposit liquidity into the pool
     * @param amount Amount of stablecoin to deposit
     */
    function depositLiquidity(uint256 amount) external override onlyOwner nonReentrant whenNotPaused {
        require(amount > 0, "Amount must be > 0");
        require(!isShutdownInitiated, "Cannot deposit after shutdown");

        stablecoin.safeTransferFrom(msg.sender, address(this), amount);
        totalDeposited += amount;

        emit LiquidityDeposited(msg.sender, amount, totalDeposited);
    }

    /**
     * @notice Withdraw liquidity from the pool
     * @param amount Amount of stablecoin to withdraw
     */
    function withdrawLiquidity(uint256 amount) external override onlyOwner nonReentrant {
        require(amount > 0, "Amount must be > 0");
        uint256 available = getAvailableLiquidity();
        require(amount <= available, "Insufficient available liquidity");

        totalDeposited -= amount;
        stablecoin.safeTransfer(msg.sender, amount);

        emit LiquidityWithdrawn(msg.sender, amount, totalDeposited);
    }

    /**
     * @notice Disburse a loan to the PSP
     * @param loanId Unique identifier for this loan
     * @param amount Loan amount to disburse
     */
    function disburseLoan(uint256 loanId, uint256 amount)
        external
        override
        onlyOwner
        nonReentrant
        whenNotPaused
        notShutdown
    {
        require(amount > 0, "Amount must be > 0");
        require(loans[loanId].id == 0, "Loan ID already exists");
        require(amount <= getAvailableCredit(), "Exceeds available credit");
        require(amount <= getAvailableLiquidity(), "Insufficient liquidity");

        // Create loan record
        loans[loanId] = Loan({
            id: loanId,
            amount: amount,
            disbursedAt: block.timestamp,
            repaidAt: 0,
            principalRepaid: 0,
            yieldPaid: 0,
            pspWallet: pspWallet,
            isRepaid: false
        });

        activeLoanIds.push(loanId);
        totalLoaned += amount;
        activeLoansCount++;

        // Transfer funds to PSP
        stablecoin.safeTransfer(pspWallet, amount);

        emit LoanDisbursed(loanId, amount, pspWallet, block.timestamp);
    }

    /**
     * @notice Repay a loan (called by PSP or on behalf of PSP)
     * @param loanId The loan ID to repay
     */
    function repayLoan(uint256 loanId) external override nonReentrant {
        Loan storage loan = loans[loanId];
        require(loan.id != 0, "Loan does not exist");
        require(!loan.isRepaid, "Loan already repaid");

        uint256 yieldDue = calculateYieldDue(loanId);
        uint256 totalDue = loan.amount + yieldDue;

        // Transfer repayment from sender
        stablecoin.safeTransferFrom(msg.sender, address(this), totalDue);

        // Update loan record
        loan.isRepaid = true;
        loan.repaidAt = block.timestamp;
        loan.principalRepaid = loan.amount;
        loan.yieldPaid = yieldDue;

        // Update pool state
        totalLoaned -= loan.amount;
        totalYieldEarned += yieldDue;
        activeLoansCount--;

        // Remove from active loans
        _removeActiveLoan(loanId);

        emit LoanRepaid(loanId, loan.amount, yieldDue, block.timestamp);
    }

    /**
     * @notice Initiate graceful shutdown of the pool
     */
    function initiateShutdown() external override onlyOwner notShutdown {
        isShutdownInitiated = true;
        shutdownTimestamp = block.timestamp;

        emit ShutdownInitiated(block.timestamp, block.timestamp + (gracePeriodDays * SECONDS_PER_DAY));
    }

    /**
     * @notice Finalize shutdown after all loans are repaid
     */
    function finalizeShutdown() external override onlyOwner nonReentrant {
        require(isShutdownInitiated, "Shutdown not initiated");
        require(activeLoansCount == 0, "Active loans exist");
        require(
            block.timestamp >= shutdownTimestamp + (gracePeriodDays * SECONDS_PER_DAY),
            "Grace period not ended"
        );

        // Transfer all remaining funds to owner
        uint256 balance = stablecoin.balanceOf(address(this));
        if (balance > 0) {
            stablecoin.safeTransfer(owner, balance);
        }

        emit PoolFinalized(totalYieldEarned, block.timestamp);

        // Pause the contract permanently
        _pause();
    }

    /**
     * @notice Pause the pool (emergency)
     */
    function pause() external onlyOwner {
        _pause();
    }

    /**
     * @notice Unpause the pool
     */
    function unpause() external onlyOwner {
        _unpause();
    }

    // ============ View Functions ============

    /**
     * @notice Get pool configuration
     */
    function getPoolConfig() external view override returns (PoolConfig memory) {
        return PoolConfig({
            creditLimit: creditLimit,
            yieldBps: yieldBps,
            gracePeriodDays: gracePeriodDays,
            pspWallet: pspWallet,
            stablecoin: address(stablecoin),
            owner: owner
        });
    }

    /**
     * @notice Get pool statistics
     */
    function getPoolStats() external view override returns (PoolStats memory) {
        return PoolStats({
            totalDeposited: totalDeposited,
            totalLoaned: totalLoaned,
            availableLiquidity: getAvailableLiquidity(),
            totalYieldEarned: totalYieldEarned,
            activeLoansCount: activeLoansCount,
            isShutdownInitiated: isShutdownInitiated,
            shutdownTimestamp: shutdownTimestamp
        });
    }

    /**
     * @notice Get loan details
     */
    function getLoan(uint256 loanId) external view override returns (Loan memory) {
        require(loans[loanId].id != 0, "Loan does not exist");
        return loans[loanId];
    }

    /**
     * @notice Get available credit (credit limit minus active loans)
     */
    function getAvailableCredit() public view override returns (uint256) {
        if (totalLoaned >= creditLimit) return 0;
        return creditLimit - totalLoaned;
    }

    /**
     * @notice Get available liquidity for loans
     */
    function getAvailableLiquidity() public view returns (uint256) {
        uint256 balance = stablecoin.balanceOf(address(this));
        return balance;
    }

    /**
     * @notice Calculate yield due for a loan
     * @param loanId The loan ID
     * @return Yield amount due
     */
    function calculateYieldDue(uint256 loanId) public view override returns (uint256) {
        Loan storage loan = loans[loanId];
        require(loan.id != 0, "Loan does not exist");

        if (loan.isRepaid) return 0;

        uint256 daysElapsed = (block.timestamp - loan.disbursedAt) / SECONDS_PER_DAY;
        if (daysElapsed == 0) daysElapsed = 1; // Minimum 1 day

        // Yield = principal * yieldBps * days / 10000
        return (loan.amount * yieldBps * daysElapsed) / BPS_DENOMINATOR;
    }

    /**
     * @notice Get all active loan IDs
     */
    function getActiveLoanIds() external view returns (uint256[] memory) {
        return activeLoanIds;
    }

    /**
     * @notice Get total amount due for a loan (principal + yield)
     */
    function getTotalDue(uint256 loanId) external view returns (uint256) {
        Loan storage loan = loans[loanId];
        require(loan.id != 0, "Loan does not exist");
        if (loan.isRepaid) return 0;
        return loan.amount + calculateYieldDue(loanId);
    }

    // ============ Internal Functions ============

    function _removeActiveLoan(uint256 loanId) internal {
        uint256 length = activeLoanIds.length;
        for (uint256 i = 0; i < length; i++) {
            if (activeLoanIds[i] == loanId) {
                activeLoanIds[i] = activeLoanIds[length - 1];
                activeLoanIds.pop();
                break;
            }
        }
    }
}
