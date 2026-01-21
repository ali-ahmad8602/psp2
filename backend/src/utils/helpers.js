const { ethers } = require('ethers');
const { USDC_DECIMALS } = require('../config/constants');

/**
 * Convert USDC amount to smallest units (6 decimals)
 */
function toUSDCUnits(amount) {
  return ethers.parseUnits(amount.toString(), USDC_DECIMALS);
}

/**
 * Convert from smallest units to USDC
 */
function fromUSDCUnits(amount) {
  return parseFloat(ethers.formatUnits(amount, USDC_DECIMALS));
}

/**
 * Generate a unique loan ID
 */
function generateLoanId() {
  return Date.now() * 1000 + Math.floor(Math.random() * 1000);
}

/**
 * Calculate days between two timestamps
 */
function daysBetween(startTimestamp, endTimestamp) {
  const start = new Date(startTimestamp * 1000);
  const end = new Date(endTimestamp * 1000);
  const diffTime = Math.abs(end - start);
  return Math.ceil(diffTime / (1000 * 60 * 60 * 24));
}

/**
 * Calculate yield for a loan
 * @param {number} principal - Loan principal in USDC units
 * @param {number} yieldBps - Daily yield in basis points
 * @param {number} days - Number of days
 * @returns {number} Yield amount in USDC units
 */
function calculateYield(principal, yieldBps, days) {
  return (BigInt(principal) * BigInt(yieldBps) * BigInt(days)) / BigInt(10000);
}

/**
 * Validate Ethereum address
 */
function isValidAddress(address) {
  return ethers.isAddress(address);
}

/**
 * Format address for display (0x1234...5678)
 */
function formatAddress(address) {
  if (!address) return '';
  return `${address.slice(0, 6)}...${address.slice(-4)}`;
}

/**
 * Sleep for specified milliseconds
 */
function sleep(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

/**
 * Retry a function with exponential backoff
 */
async function retryWithBackoff(fn, maxRetries = 3, baseDelay = 1000) {
  for (let i = 0; i < maxRetries; i++) {
    try {
      return await fn();
    } catch (error) {
      if (i === maxRetries - 1) throw error;
      const delay = baseDelay * Math.pow(2, i);
      await sleep(delay);
    }
  }
}

module.exports = {
  toUSDCUnits,
  fromUSDCUnits,
  generateLoanId,
  daysBetween,
  calculateYield,
  isValidAddress,
  formatAddress,
  sleep,
  retryWithBackoff
};
