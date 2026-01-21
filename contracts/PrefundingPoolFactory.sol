// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "./PrefundingPool.sol";

/**
 * @title PrefundingPoolFactory
 * @notice Factory contract to deploy and track Prefunding Pools
 */
contract PrefundingPoolFactory {
    // ============ Events ============

    event PoolDeployed(
        address indexed poolAddress,
        address indexed owner,
        address indexed pspWallet,
        uint256 creditLimit,
        uint256 yieldBps,
        uint256 gracePeriodDays
    );

    // ============ State Variables ============

    address[] public allPools;
    mapping(address => address[]) public poolsByOwner;
    mapping(address => address[]) public poolsByPSP;
    mapping(address => bool) public isPool;

    // ============ External Functions ============

    /**
     * @notice Deploy a new prefunding pool
     * @param creditLimit Maximum credit line for the pool
     * @param yieldBps Daily yield in basis points (e.g., 5 = 0.05%)
     * @param gracePeriodDays Days after shutdown before finalization
     * @param pspWallet Address of the PSP to receive loans
     * @param stablecoin Address of the stablecoin (USDC)
     * @return pool Address of the deployed pool
     */
    function deployPool(
        uint256 creditLimit,
        uint256 yieldBps,
        uint256 gracePeriodDays,
        address pspWallet,
        address stablecoin
    ) external returns (address pool) {
        PrefundingPool newPool = new PrefundingPool(
            creditLimit,
            yieldBps,
            gracePeriodDays,
            pspWallet,
            stablecoin,
            msg.sender
        );

        pool = address(newPool);

        allPools.push(pool);
        poolsByOwner[msg.sender].push(pool);
        poolsByPSP[pspWallet].push(pool);
        isPool[pool] = true;

        emit PoolDeployed(
            pool,
            msg.sender,
            pspWallet,
            creditLimit,
            yieldBps,
            gracePeriodDays
        );

        return pool;
    }

    // ============ View Functions ============

    /**
     * @notice Get all deployed pools
     */
    function getAllPools() external view returns (address[] memory) {
        return allPools;
    }

    /**
     * @notice Get pools by owner address
     */
    function getPoolsByOwner(address owner) external view returns (address[] memory) {
        return poolsByOwner[owner];
    }

    /**
     * @notice Get pools by PSP wallet address
     */
    function getPoolsByPSP(address pspWallet) external view returns (address[] memory) {
        return poolsByPSP[pspWallet];
    }

    /**
     * @notice Get total number of pools
     */
    function getPoolCount() external view returns (uint256) {
        return allPools.length;
    }

    /**
     * @notice Check if an address is a valid pool
     */
    function isValidPool(address poolAddress) external view returns (bool) {
        return isPool[poolAddress];
    }
}
