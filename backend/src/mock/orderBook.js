const { ORDER_STATUS } = require('../config/constants');
const logger = require('../utils/logger');

/**
 * Mock Order Book for PSP
 * Simulates the PSP's order book that we would validate loan requests against
 */
class MockOrderBook {
  constructor() {
    this.orders = new Map();
    this.orderCounter = 1000;

    // Seed with some initial orders
    this._seedOrders();
  }

  _seedOrders() {
    // Create some mock orders for testing
    const sampleOrders = [
      { amount: 10000, merchant: 'Merchant A', currency: 'USD' },
      { amount: 25000, merchant: 'Merchant B', currency: 'USD' },
      { amount: 50000, merchant: 'Merchant C', currency: 'USD' },
      { amount: 15000, merchant: 'Merchant D', currency: 'USD' },
      { amount: 30000, merchant: 'Merchant E', currency: 'USD' },
    ];

    sampleOrders.forEach(order => {
      this.createOrder(order.amount, order.merchant, order.currency);
    });

    logger.info(`Mock Order Book initialized with ${this.orders.size} orders`);
  }

  /**
   * Create a new order in the book
   */
  createOrder(amount, merchant, currency = 'USD') {
    const orderId = `ORD-${++this.orderCounter}`;
    const order = {
      orderId,
      amount: amount * 1e6, // Convert to USDC smallest units
      amountDisplay: amount,
      merchant,
      currency,
      status: ORDER_STATUS.PENDING,
      createdAt: new Date(),
      fundedAt: null,
      completedAt: null,
      metadata: {}
    };

    this.orders.set(orderId, order);
    logger.info(`Mock order created: ${orderId} for ${amount} ${currency}`);
    return order;
  }

  /**
   * Get order by ID
   */
  getOrder(orderId) {
    return this.orders.get(orderId) || null;
  }

  /**
   * Get all orders
   */
  getAllOrders() {
    return Array.from(this.orders.values());
  }

  /**
   * Get pending orders (unfunded)
   */
  getPendingOrders() {
    return Array.from(this.orders.values())
      .filter(order => order.status === ORDER_STATUS.PENDING);
  }

  /**
   * Validate an order for funding
   * Checks if order exists and is valid for the requested amount
   */
  validateOrder(orderId, requestedAmount) {
    const order = this.orders.get(orderId);

    if (!order) {
      return {
        valid: false,
        reason: 'Order not found',
        order: null
      };
    }

    if (order.status !== ORDER_STATUS.PENDING) {
      return {
        valid: false,
        reason: `Order already ${order.status}`,
        order
      };
    }

    if (requestedAmount > order.amount) {
      return {
        valid: false,
        reason: `Requested amount ${requestedAmount} exceeds order amount ${order.amount}`,
        order
      };
    }

    return {
      valid: true,
      reason: null,
      order
    };
  }

  /**
   * Mark order as funded
   */
  markAsFunded(orderId, loanId) {
    const order = this.orders.get(orderId);
    if (order) {
      order.status = ORDER_STATUS.FUNDED;
      order.fundedAt = new Date();
      order.loanId = loanId;
      logger.info(`Mock order ${orderId} marked as funded`);
      return true;
    }
    return false;
  }

  /**
   * Mark order as completed (after loan repaid)
   */
  markAsCompleted(orderId) {
    const order = this.orders.get(orderId);
    if (order) {
      order.status = ORDER_STATUS.COMPLETED;
      order.completedAt = new Date();
      logger.info(`Mock order ${orderId} marked as completed`);
      return true;
    }
    return false;
  }

  /**
   * Cancel an order
   */
  cancelOrder(orderId) {
    const order = this.orders.get(orderId);
    if (order && order.status === ORDER_STATUS.PENDING) {
      order.status = ORDER_STATUS.CANCELLED;
      logger.info(`Mock order ${orderId} cancelled`);
      return true;
    }
    return false;
  }

  /**
   * Reset order book (for testing)
   */
  reset() {
    this.orders.clear();
    this.orderCounter = 1000;
    this._seedOrders();
  }
}

// Singleton instance
const mockOrderBook = new MockOrderBook();

module.exports = mockOrderBook;
