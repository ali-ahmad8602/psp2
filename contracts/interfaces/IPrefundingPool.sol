// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

/**
 * @title IPrefundingPool
 * @notice Interface for the Prefunding Pool contract
 */
interface IPrefundingPool {
    // Structs
    struct Loan {
        uint256 id;
        uint256 amount;
        uint256 disbursedAt;
        uint256 repaidAt;
        uint256 principalRepaid;
        uint256 yieldPaid;
        address pspWallet;
        bool isRepaid;
    }

    struct PoolConfig {
        uint256 creditLimit;
        uint256 yieldBps;
        uint256 gracePeriodDays;
        address pspWallet;
        address stablecoin;
        address owner;
    }

    struct PoolStats {
        uint256 totalDeposited;
        uint256 totalLoaned;
        uint256 availableLiquidity;
        uint256 totalYieldEarned;
        uint256 activeLoansCount;
        bool isShutdownInitiated;
        uint256 shutdownTimestamp;
    }

    // Events
    event LiquidityDeposited(address indexed depositor, uint256 amount, uint256 newTotal);
    event LiquidityWithdrawn(address indexed depositor, uint256 amount, uint256 remaining);
    event LoanDisbursed(uint256 indexed loanId, uint256 amount, address indexed pspWallet, uint256 timestamp);
    event LoanRepaid(uint256 indexed loanId, uint256 principal, uint256 yieldAmount, uint256 timestamp);
    event ShutdownInitiated(uint256 timestamp, uint256 gracePeriodEnd);
    event PoolFinalized(uint256 totalYieldEarned, uint256 timestamp);

    // Core functions
    function depositLiquidity(uint256 amount) external;
    function withdrawLiquidity(uint256 amount) external;
    function disburseLoan(uint256 loanId, uint256 amount) external;
    function repayLoan(uint256 loanId) external;
    function initiateShutdown() external;
    function finalizeShutdown() external;

    // View functions
    function getPoolConfig() external view returns (PoolConfig memory);
    function getPoolStats() external view returns (PoolStats memory);
    function getLoan(uint256 loanId) external view returns (Loan memory);
    function getAvailableCredit() external view returns (uint256);
    function calculateYieldDue(uint256 loanId) external view returns (uint256);
}
