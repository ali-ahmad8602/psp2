const hre = require("hardhat");

async function main() {
  const [deployer] = await hre.ethers.getSigners();

  console.log("Deploying contracts with account:", deployer.address);
  console.log("Account balance:", (await hre.ethers.provider.getBalance(deployer.address)).toString());

  // Deploy MockUSDC
  console.log("\n1. Deploying MockUSDC...");
  const MockUSDC = await hre.ethers.getContractFactory("MockUSDC");
  const mockUSDC = await MockUSDC.deploy();
  await mockUSDC.waitForDeployment();
  const mockUSDCAddress = await mockUSDC.getAddress();
  console.log("MockUSDC deployed to:", mockUSDCAddress);

  // Deploy PrefundingPoolFactory
  console.log("\n2. Deploying PrefundingPoolFactory...");
  const Factory = await hre.ethers.getContractFactory("PrefundingPoolFactory");
  const factory = await Factory.deploy();
  await factory.waitForDeployment();
  const factoryAddress = await factory.getAddress();
  console.log("PrefundingPoolFactory deployed to:", factoryAddress);

  // Summary
  console.log("\n========================================");
  console.log("Deployment Complete!");
  console.log("========================================");
  console.log("MockUSDC:", mockUSDCAddress);
  console.log("Factory:", factoryAddress);
  console.log("\nAdd these to your .env file:");
  console.log(`MOCK_USDC_ADDRESS=${mockUSDCAddress}`);
  console.log(`FACTORY_ADDRESS=${factoryAddress}`);

  // Verify contracts on Etherscan (if on Sepolia)
  if (hre.network.name === "sepolia") {
    console.log("\nWaiting for block confirmations before verification...");
    await new Promise((resolve) => setTimeout(resolve, 30000)); // Wait 30 seconds

    try {
      console.log("\nVerifying MockUSDC...");
      await hre.run("verify:verify", {
        address: mockUSDCAddress,
        constructorArguments: [],
      });
    } catch (error) {
      console.log("MockUSDC verification error:", error.message);
    }

    try {
      console.log("\nVerifying PrefundingPoolFactory...");
      await hre.run("verify:verify", {
        address: factoryAddress,
        constructorArguments: [],
      });
    } catch (error) {
      console.log("Factory verification error:", error.message);
    }
  }
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error(error);
    process.exit(1);
  });
