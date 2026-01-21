const hre = require("hardhat");
require("dotenv").config();

async function main() {
  const [deployer] = await hre.ethers.getSigners();

  // Configuration - modify these values
  const config = {
    factoryAddress: process.env.FACTORY_ADDRESS,
    stablecoinAddress: process.env.MOCK_USDC_ADDRESS,
    creditLimit: hre.ethers.parseUnits("100000", 6), // 100,000 USDC
    yieldBps: 5, // 5 basis points per day (0.05%)
    gracePeriodDays: 30,
    pspWallet: process.env.PSP_WALLET || deployer.address, // Use deployer if not specified
  };

  console.log("Deploying new Prefunding Pool...");
  console.log("Factory:", config.factoryAddress);
  console.log("PSP Wallet:", config.pspWallet);
  console.log("Credit Limit:", hre.ethers.formatUnits(config.creditLimit, 6), "USDC");
  console.log("Yield:", config.yieldBps, "bps/day");
  console.log("Grace Period:", config.gracePeriodDays, "days");

  // Get factory contract
  const factory = await hre.ethers.getContractAt("PrefundingPoolFactory", config.factoryAddress);

  // Deploy pool
  const tx = await factory.deployPool(
    config.creditLimit,
    config.yieldBps,
    config.gracePeriodDays,
    config.pspWallet,
    config.stablecoinAddress
  );

  const receipt = await tx.wait();

  // Find the PoolDeployed event
  const event = receipt.logs.find((log) => {
    try {
      const parsed = factory.interface.parseLog(log);
      return parsed?.name === "PoolDeployed";
    } catch {
      return false;
    }
  });

  if (event) {
    const parsed = factory.interface.parseLog(event);
    console.log("\n========================================");
    console.log("Pool Deployed Successfully!");
    console.log("========================================");
    console.log("Pool Address:", parsed.args.poolAddress);
    console.log("Owner:", parsed.args.owner);
    console.log("PSP Wallet:", parsed.args.pspWallet);
  }
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error(error);
    process.exit(1);
  });
