const { ethers } = require('ethers');
const logger = require('../utils/logger');

// ABIs (simplified - import full ABIs from artifacts in production)
const FACTORY_ABI = [
  "function deployPool(uint256 creditLimit, uint256 yieldBps, uint256 gracePeriodDays, address pspWallet, address stablecoin) external returns (address)",
  "function getAllPools() external view returns (address[])",
  "function getPoolsByOwner(address owner) external view returns (address[])",
  "function getPoolsByPSP(address pspWallet) external view returns (address[])",
  "function isValidPool(address poolAddress) external view returns (bool)",
  "event PoolDeployed(address indexed poolAddress, address indexed owner, address indexed pspWallet, uint256 creditLimit, uint256 yieldBps, uint256 gracePeriodDays)"
];

const POOL_ABI = [
  "function depositLiquidity(uint256 amount) external",
  "function withdrawLiquidity(uint256 amount) external",
  "function disburseLoan(uint256 loanId, uint256 amount) external",
  "function repayLoan(uint256 loanId) external",
  "function initiateShutdown() external",
  "function finalizeShutdown() external",
  "function getPoolConfig() external view returns (tuple(uint256 creditLimit, uint256 yieldBps, uint256 gracePeriodDays, address pspWallet, address stablecoin, address owner))",
  "function getPoolStats() external view returns (tuple(uint256 totalDeposited, uint256 totalLoaned, uint256 availableLiquidity, uint256 totalYieldEarned, uint256 activeLoansCount, bool isShutdownInitiated, uint256 shutdownTimestamp))",
  "function getLoan(uint256 loanId) external view returns (tuple(uint256 id, uint256 amount, uint256 disbursedAt, uint256 repaidAt, uint256 principalRepaid, uint256 yieldPaid, address pspWallet, bool isRepaid))",
  "function getAvailableCredit() external view returns (uint256)",
  "function calculateYieldDue(uint256 loanId) external view returns (uint256)",
  "function getTotalDue(uint256 loanId) external view returns (uint256)",
  "function getActiveLoanIds() external view returns (uint256[])",
  "event LiquidityDeposited(address indexed depositor, uint256 amount, uint256 newTotal)",
  "event LiquidityWithdrawn(address indexed depositor, uint256 amount, uint256 remaining)",
  "event LoanDisbursed(uint256 indexed loanId, uint256 amount, address indexed pspWallet, uint256 timestamp)",
  "event LoanRepaid(uint256 indexed loanId, uint256 principal, uint256 yieldAmount, uint256 timestamp)",
  "event ShutdownInitiated(uint256 timestamp, uint256 gracePeriodEnd)",
  "event PoolFinalized(uint256 totalYieldEarned, uint256 timestamp)"
];

const ERC20_ABI = [
  "function balanceOf(address owner) view returns (uint256)",
  "function decimals() view returns (uint8)",
  "function symbol() view returns (string)",
  "function transfer(address to, uint256 amount) returns (bool)",
  "function approve(address spender, uint256 amount) returns (bool)",
  "function allowance(address owner, address spender) view returns (uint256)",
  "function transferFrom(address from, address to, uint256 amount) returns (bool)"
];

class BlockchainConfig {
  constructor() {
    this.provider = null;
    this.signer = null;
    this.factory = null;
  }

  async initialize() {
    try {
      this.provider = new ethers.JsonRpcProvider(process.env.SEPOLIA_RPC_URL);

      if (process.env.PRIVATE_KEY) {
        this.signer = new ethers.Wallet(process.env.PRIVATE_KEY, this.provider);
        logger.info(`Blockchain signer initialized: ${this.signer.address}`);
      }

      if (process.env.FACTORY_ADDRESS) {
        this.factory = new ethers.Contract(
          process.env.FACTORY_ADDRESS,
          FACTORY_ABI,
          this.signer || this.provider
        );
        logger.info(`Factory contract connected: ${process.env.FACTORY_ADDRESS}`);
      }

      const network = await this.provider.getNetwork();
      logger.info(`Connected to network: ${network.name} (chainId: ${network.chainId})`);
    } catch (error) {
      logger.error(`Blockchain initialization error: ${error.message}`);
      throw error;
    }
  }

  getProvider() {
    return this.provider;
  }

  getSigner() {
    return this.signer;
  }

  getFactory() {
    return this.factory;
  }

  getPoolContract(address) {
    return new ethers.Contract(address, POOL_ABI, this.signer || this.provider);
  }

  getTokenContract(address) {
    return new ethers.Contract(address, ERC20_ABI, this.signer || this.provider);
  }
}

const blockchainConfig = new BlockchainConfig();

module.exports = {
  blockchainConfig,
  FACTORY_ABI,
  POOL_ABI,
  ERC20_ABI
};
