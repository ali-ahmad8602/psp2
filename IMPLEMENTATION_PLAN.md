# PSP Prefunding Platform - Implementation Plan

## Executive Summary

A blockchain-based prefunding platform that provides liquidity to Payment Service Providers (PSPs) through smart contract-managed pools. The system automates loan disbursement after validation against PSP order books and handles repayment with yield tracking.

---

## System Architecture

```
┌─────────────────────────────────────────────────────────────────────────────┐
│                              DAPP (React Frontend)                         │
│  ┌─────────────┐  ┌─────────────┐  ┌─────────────┐  ┌─────────────────┐   │
│  │  Dashboard  │  │ Pool Mgmt   │  │ Loan Mgmt   │  │ Analytics/Reports│   │
│  └─────────────┘  └─────────────┘  └─────────────┘  └─────────────────┘   │
└────────────────────────────────────┬────────────────────────────────────────┘
                                     │
┌────────────────────────────────────┴────────────────────────────────────────┐
│                           Backend (Node.js/Express)                         │
│  ┌──────────────────────────────────────────────────────────────────────┐  │
│  │                         REST API Layer                                │  │
│  └──────────────────────────────────────────────────────────────────────┘  │
│                                                                             │
│  ┌─────────────────┐  ┌─────────────────┐  ┌─────────────────────────┐    │
│  │ VALIDATION      │  │ PAYMENT         │  │ RECONCILIATION          │    │
│  │ AGENT           │  │ AGENT           │  │ AGENT                   │    │
│  │                 │  │                 │  │                         │    │
│  │ • Order Book    │  │ • TX Builder    │  │ • Ledger Sync           │    │
│  │   Verification  │  │ • SC Interaction│  │ • Yield Calculation     │    │
│  │ • Credit Check  │  │ • Event Monitor │  │ • Balance Reconcile     │    │
│  │ • Risk Rules    │  │ • Confirmation  │  │ • Report Generation     │    │
│  └─────────────────┘  └─────────────────┘  └─────────────────────────┘    │
│                                                                             │
│  ┌──────────────────────────────────────────────────────────────────────┐  │
│  │                    Blockchain Service (ethers.js)                     │  │
│  └──────────────────────────────────────────────────────────────────────┘  │
└────────────────────────────────────┬────────────────────────────────────────┘
                                     │
┌────────────────────────────────────┴────────────────────────────────────────┐
│                         MongoDB (Off-chain Data)                            │
│  ┌─────────────┐  ┌─────────────┐  ┌─────────────┐  ┌─────────────────┐   │
│  │   Pools     │  │   Loans     │  │   Ledger    │  │   PSPs/Users    │   │
│  └─────────────┘  └─────────────┘  └─────────────┘  └─────────────────┘   │
└─────────────────────────────────────────────────────────────────────────────┘
                                     │
┌────────────────────────────────────┴────────────────────────────────────────┐
│                      Smart Contracts (Sepolia Testnet)                      │
│                                                                             │
│  ┌─────────────────────────────────────────────────────────────────────┐   │
│  │                     PrefundingPoolFactory                            │   │
│  │  • deployPool()                                                      │   │
│  │  • getPoolsByOwner()                                                 │   │
│  │  • getAllPools()                                                     │   │
│  └─────────────────────────────────────────────────────────────────────┘   │
│                              │ deploys                                      │
│                              ▼                                              │
│  ┌─────────────────────────────────────────────────────────────────────┐   │
│  │                      PrefundingPool                                  │   │
│  │  Config:                                                             │   │
│  │  • creditLimit, yieldBps, gracePeriod, pspWallet                    │   │
│  │                                                                      │   │
│  │  Functions:                                                          │   │
│  │  • depositLiquidity()     • disburseLoan()                          │   │
│  │  • repayLoan()            • withdrawLiquidity()                     │   │
│  │  • initiateShutdown()     • finalizeShutdown()                      │   │
���  │                                                                      │   │
│  │  Events:                                                             │   │
│  │  • LoanDisbursed, LoanRepaid, LiquidityDeposited, etc.              │   │
│  └─────────────────────────────────────────────────────────────────────┘   │
│                                                                             │
│  ┌─────────────────────────────────────────────────────────────────────┐   │
│  │                      MockStablecoin (USDC)                           │   │
│  │  • For testing on Sepolia                                            │   │
│  └─────────────────────────────────────────────────────────────────────┘   │
└─────────────────────────────────────────────────────────────────────────────┘
                                     │
┌────────────────────────────────────┴────────────────────────────────────────┐
│                          Mock Services (Development)                        │
│  ┌─────────────────────────────────────────────────────────────────────┐   │
│  │  Mock Order Book API                                                 │   │
│  │  • GET /orders - List pending orders                                 │   │
│  │  • GET /orders/:id - Get specific order                              │   │
│  │  • POST /orders - Create test order                                  │   │
│  └─────────────────────────────────────────────────────────────────────┘   │
└─────────────────────────────────────────────────────────────────────────────┘
```

---

## Project Structure

```
psp-prefunding/
├── contracts/                    # Solidity Smart Contracts
│   ├── PrefundingPool.sol
│   ├── PrefundingPoolFactory.sol
│   ├── MockUSDC.sol
│   └── interfaces/
│       └── IPrefundingPool.sol
│
├── backend/                      # Node.js/Express Backend
│   ├── src/
│   │   ├── config/
│   │   │   ├── database.js
│   │   │   ├── blockchain.js
│   │   │   └── constants.js
│   │   │
│   │   ├── models/
│   │   │   ├── Pool.js
│   │   │   ├── Loan.js
│   │   │   ├── LedgerEntry.js
│   │   │   ├── PSP.js
│   │   │   └── Transaction.js
│   │   │
│   │   ├── services/
│   │   │   ├── blockchain.service.js
│   │   │   ├── pool.service.js
│   │   │   ├── loan.service.js
│   │   │   └── ledger.service.js
│   │   │
│   │   ├── agents/
│   │   │   ├── validation.agent.js      # Order book validation
│   │   │   ├── payment.agent.js         # Smart contract interactions
│   │   │   └── reconciliation.agent.js  # Accounting & sync
│   │   │
│   │   ├── controllers/
│   │   │   ├── pool.controller.js
│   │   │   ├── loan.controller.js
│   │   │   ├── psp.controller.js
│   │   │   └── dashboard.controller.js
│   │   │
│   │   ├── routes/
│   │   │   ├── index.js
│   │   │   ├── pool.routes.js
│   │   │   ├── loan.routes.js
│   │   │   ├── psp.routes.js
│   │   │   └── dashboard.routes.js
│   │   │
│   │   ├── middleware/
│   │   │   ├── auth.js
│   │   │   ├── validation.js
│   │   │   └── errorHandler.js
│   │   │
│   │   ├── utils/
│   │   │   ├── logger.js
│   │   │   ├── helpers.js
│   │   │   └── calculations.js
│   │   │
│   │   ├── jobs/
│   │   │   ├── eventListener.job.js     # Listen to SC events
│   │   │   ├── yieldCalculator.job.js   # Daily yield accrual
│   │   │   └── poolMonitor.job.js       # Grace period check
│   │   │
│   │   └── app.js
│   │
│   ├── mock/
│   │   ├── orderBook.js                 # Mock PSP order book
│   │   └── mockData.js
│   │
│   ├── tests/
│   ├── package.json
│   └── .env.example
│
├── frontend/                     # React Frontend
│   ├── src/
│   │   ├── components/
│   │   │   ├── common/
│   │   │   ├── pools/
│   │   │   ├── loans/
│   │   │   ├── dashboard/
│   │   │   └── layout/
│   │   │
│   │   ├── pages/
│   │   │   ├── Dashboard.jsx
│   │   │   ├── Pools.jsx
│   │   │   ├── PoolDetail.jsx
│   │   │   ├── Loans.jsx
│   │   │   ├── LoanRequest.jsx
│   │   │   └── Settings.jsx
│   │   │
│   │   ├── hooks/
│   │   │   ├── useContract.js
│   │   │   ├── usePool.js
│   │   │   └── useLoan.js
│   │   │
│   │   ├── services/
│   │   │   ├── api.js
│   │   │   └── web3.js
│   │   │
│   │   ├── store/
│   │   │   ├── slices/
│   │   │   └── index.js
│   │   │
│   │   ├── utils/
│   │   │   ├── formatters.js
│   │   │   └── constants.js
│   │   │
│   │   ├── App.jsx
│   │   └── index.jsx
│   │
│   ├── public/
│   ├── package.json
│   └── .env.example
│
├── scripts/                      # Deployment & utility scripts
│   ├── deploy.js
│   ├── deployPool.js
│   └── seed.js
│
├── test/                         # Smart contract tests
│   ├── PrefundingPool.test.js
│   └── Factory.test.js
│
├── hardhat.config.js
├── package.json
└── README.md
```

---

## Phase 1: Foundation & Smart Contracts (Week 1-2)

### 1.1 Project Setup
- [ ] Initialize monorepo structure
- [ ] Set up Hardhat for smart contract development
- [ ] Configure Sepolia testnet connection
- [ ] Set up backend with Express.js
- [ ] Set up frontend with React + Vite
- [ ] Configure MongoDB connection

### 1.2 Smart Contracts Development

#### PrefundingPoolFactory.sol
```solidity
// Key Functions:
- deployPool(params) → address      // Deploy new prefunding pool
- getPoolsByOwner(owner) → address[] // Get pools by deployer
- getAllPools() → address[]          // List all pools
```

#### PrefundingPool.sol
```solidity
// Configuration Parameters:
- creditLimit: uint256              // Max loan amount (e.g., 100,000 USDC)
- yieldBps: uint256                 // Daily yield in basis points (e.g., 10 = 0.1%)
- gracePeriodDays: uint256          // Days before shutdown (e.g., 30)
- pspWallet: address                // Designated PSP wallet
- stablecoin: address               // USDC/USDT address

// State Variables:
- totalDeposited: uint256
- totalLoaned: uint256
- availableLiquidity: uint256
- isShutdownInitiated: bool
- shutdownTimestamp: uint256

// Core Functions:
- depositLiquidity(amount)          // LPs deposit funds
- withdrawLiquidity(amount)         // LPs withdraw (if available)
- disburseLoan(loanId, amount, pspWallet)  // Send loan to PSP
- repayLoan(loanId, principal, yield)      // PSP repays loan
- initiateShutdown()                // Start graceful shutdown
- finalizeShutdown()                // Complete shutdown after all settled

// View Functions:
- getPoolStats() → (deposited, loaned, available, yieldEarned)
- getLoanDetails(loanId) → LoanInfo
- getAvailableCredit() → uint256

// Events:
- LiquidityDeposited(depositor, amount)
- LiquidityWithdrawn(depositor, amount)
- LoanDisbursed(loanId, amount, pspWallet, timestamp)
- LoanRepaid(loanId, principal, yield, timestamp)
- ShutdownInitiated(timestamp, gracePeriodEnd)
- PoolFinalized(totalYieldEarned)
```

#### MockUSDC.sol
```solidity
// Simple ERC20 for testing
- mint(to, amount)                  // For testing purposes
- Standard ERC20 functions
```

### 1.3 Contract Testing
- [ ] Unit tests for all contract functions
- [ ] Integration tests for loan lifecycle
- [ ] Edge case testing (shutdown, over-limit, etc.)

---

## Phase 2: Backend Development (Week 2-3)

### 2.1 Database Models

#### Pool Model
```javascript
{
  _id: ObjectId,
  contractAddress: String,
  name: String,
  pspId: ObjectId,
  creditLimit: Number,
  yieldBps: Number,
  gracePeriodDays: Number,
  status: Enum['active', 'shutdown_pending', 'finalized'],
  deployedAt: Date,
  shutdownInitiatedAt: Date,
  // Cached from blockchain
  totalDeposited: Number,
  totalLoaned: Number,
  availableLiquidity: Number,
  totalYieldEarned: Number,
  lastSyncedBlock: Number
}
```

#### Loan Model
```javascript
{
  _id: ObjectId,
  loanId: String,                   // On-chain ID
  poolId: ObjectId,
  pspId: ObjectId,
  orderReference: String,           // PSP order book reference
  amount: Number,
  status: Enum['pending_validation', 'approved', 'disbursed', 'repaid', 'defaulted'],
  yieldBps: Number,
  disbursedAt: Date,
  repaidAt: Date,
  principalRepaid: Number,
  yieldPaid: Number,
  daysOutstanding: Number,
  txHashes: {
    disbursement: String,
    repayment: String
  },
  validationDetails: {
    orderBookMatch: Boolean,
    validatedAt: Date,
    validatorNotes: String
  }
}
```

#### LedgerEntry Model
```javascript
{
  _id: ObjectId,
  poolId: ObjectId,
  loanId: ObjectId,                 // Optional
  type: Enum['deposit', 'withdrawal', 'disbursement', 'repayment_principal', 'repayment_yield'],
  amount: Number,
  balance: Number,                  // Running balance after entry
  txHash: String,
  timestamp: Date,
  metadata: Object
}
```

#### PSP Model
```javascript
{
  _id: ObjectId,
  name: String,
  walletAddress: String,
  orderBookApiUrl: String,          // Mock URL for now
  apiKey: String,
  status: Enum['active', 'suspended'],
  creditScore: Number,
  createdAt: Date
}
```

### 2.2 Three Core Agents

#### Validation Agent (`validation.agent.js`)
```javascript
// Responsibilities:
1. Receive loan request from PSP
2. Fetch order from PSP's order book (mock API)
3. Validate order exists and matches request
4. Check credit line availability
5. Apply risk rules
6. Return validation result

// Process Flow:
validateLoanRequest(request) {
  - Verify PSP is registered and active
  - Query order book API for order reference
  - Validate: order exists, amount matches, not already funded
  - Check pool has sufficient liquidity
  - Check PSP hasn't exceeded credit limit
  - Return { valid: boolean, reason: string, orderDetails: object }
}
```

#### Payment Agent (`payment.agent.js`)
```javascript
// Responsibilities:
1. Execute approved loan disbursements
2. Interact with smart contracts
3. Monitor transaction confirmations
4. Handle payment receipts (repayments)

// Process Flow:
disburseLoan(loanId, poolAddress, amount, pspWallet) {
  - Build transaction for disburseLoan()
  - Sign and send transaction
  - Wait for confirmation
  - Emit event for reconciliation
  - Return txHash and status
}

processRepayment(loanId, poolAddress, principal, yield) {
  - Verify repayment amount
  - Update loan status
  - Trigger reconciliation
}
```

#### Reconciliation Agent (`reconciliation.agent.js`)
```javascript
// Responsibilities:
1. Sync blockchain state with database
2. Calculate accrued yields
3. Update ledger entries
4. Generate reports
5. Monitor pool health

// Scheduled Tasks:
- syncPoolState(poolAddress)        // Every block or 1 min
- calculateDailyYield()             // Daily at midnight
- reconcileLedger(poolId)           // After each transaction
- generatePoolReport(poolId)        // On demand
- checkGracePeriods()               // Daily
```

### 2.3 API Endpoints

```
# Pool Management
POST   /api/pools                   # Deploy new pool
GET    /api/pools                   # List all pools
GET    /api/pools/:id               # Get pool details
GET    /api/pools/:id/stats         # Get pool statistics
POST   /api/pools/:id/deposit       # Deposit liquidity
POST   /api/pools/:id/withdraw      # Withdraw liquidity
POST   /api/pools/:id/shutdown      # Initiate shutdown

# Loan Management
POST   /api/loans/request           # PSP requests loan
GET    /api/loans                   # List all loans
GET    /api/loans/:id               # Get loan details
POST   /api/loans/:id/repay         # Process repayment
GET    /api/pools/:id/loans         # Loans by pool

# PSP Management
POST   /api/psps                    # Register PSP
GET    /api/psps                    # List PSPs
GET    /api/psps/:id                # Get PSP details

# Dashboard & Reports
GET    /api/dashboard/overview      # Platform overview
GET    /api/dashboard/pool/:id      # Pool dashboard data
GET    /api/reports/ledger/:poolId  # Ledger report
GET    /api/reports/yield/:poolId   # Yield report

# Mock Order Book (Development)
GET    /api/mock/orders             # List mock orders
POST   /api/mock/orders             # Create mock order
GET    /api/mock/orders/:id         # Get order by ID
```

### 2.4 Background Jobs

```javascript
// Event Listener Job - Continuous
- Listen to PrefundingPool events
- Process: LoanDisbursed, LoanRepaid, LiquidityDeposited, etc.
- Update database accordingly

// Yield Calculator Job - Daily
- Calculate accrued yield for all active loans
- Update loan records
- Create ledger entries

// Pool Monitor Job - Hourly
- Check pool grace periods
- Alert on low liquidity
- Monitor for anomalies
```

---

## Phase 3: Frontend Development (Week 3-4)

### 3.1 Pages & Components

#### Dashboard Page
- Platform overview metrics
- Total pools, total loaned, total yield
- Recent activity feed
- Quick actions

#### Pools Page
- List of all pools with status
- Filter by status (active, shutdown, finalized)
- Deploy new pool button
- Pool cards with key metrics

#### Pool Detail Page
- Pool configuration & stats
- Liquidity management (deposit/withdraw)
- Active loans list
- Yield tracking chart
- Ledger/transaction history
- Shutdown controls

#### Loan Request Page (PSP View)
- Request form: amount, order reference
- Real-time validation status
- Submission and confirmation

#### Loans List Page
- All loans with filters
- Status indicators
- Repayment actions
- Export functionality

### 3.2 Web3 Integration
- Connect wallet (MetaMask)
- Switch to Sepolia network
- Sign transactions
- Monitor transaction status

---

## Phase 4: Integration & Testing (Week 4-5)

### 4.1 End-to-End Flow Testing
1. Deploy pool via dApp
2. Deposit liquidity
3. PSP creates order in mock order book
4. PSP requests loan
5. Validation agent checks order book
6. Payment agent disburses loan
7. Reconciliation agent updates ledger
8. PSP repays loan
9. Yield distributed to pool
10. Graceful shutdown test

### 4.2 Edge Cases
- Insufficient liquidity
- Invalid order reference
- Duplicate loan requests
- Network failures
- Transaction reversions

---

## Phase 5: Polish & Documentation (Week 5-6)

### 5.1 UI/UX Polish
- Loading states
- Error handling
- Notifications
- Responsive design

### 5.2 Documentation
- API documentation
- Smart contract documentation
- User guides
- Developer setup guide

---

## Key Technical Decisions

### 1. Why Separate Agents?
- **Validation Agent**: Isolated for security; only reads external data
- **Payment Agent**: Handles sensitive blockchain interactions
- **Reconciliation Agent**: Ensures data consistency; can run independently

### 2. Off-chain vs On-chain Data
- **On-chain**: Pool balances, loan records, yield calculations (source of truth)
- **Off-chain**: Enhanced metadata, faster queries, historical analytics

### 3. Event-Driven Architecture
- Smart contract events trigger backend updates
- Ensures consistency between chain and database
- Enables real-time dashboard updates

### 4. Mock Services Strategy
- Order book API is mocked for development
- Clear interfaces for production integration
- Easy to swap mock with real PSP APIs

---

## Environment Variables

```env
# Backend
PORT=5000
MONGODB_URI=mongodb://localhost:27017/psp-prefunding
JWT_SECRET=your-secret

# Blockchain
SEPOLIA_RPC_URL=https://sepolia.infura.io/v3/YOUR_KEY
PRIVATE_KEY=your-deployer-private-key
FACTORY_ADDRESS=deployed-factory-address
MOCK_USDC_ADDRESS=deployed-mock-usdc-address

# Mock Services
MOCK_ORDER_BOOK_ENABLED=true
MOCK_ORDER_BOOK_URL=http://localhost:5000/api/mock

# Frontend
VITE_API_URL=http://localhost:5000/api
VITE_SEPOLIA_RPC_URL=https://sepolia.infura.io/v3/YOUR_KEY
VITE_FACTORY_ADDRESS=deployed-factory-address
```

---

## Yield Calculation Formula

```
Daily Yield = Principal × (yieldBps / 10000)

Example:
- Loan: $10,000
- Yield: 15 bps/day (0.15%)
- Day 1: $10,000 × 0.0015 = $15
- Day 5: $10,000 × 0.0015 × 5 = $75

Total Repayment = Principal + Accrued Yield
```

---

## Security Considerations

1. **Smart Contract Security**
   - Reentrancy guards
   - Access control (only authorized can disburse)
   - Integer overflow protection (Solidity 0.8+)
   - Pausable functionality

2. **Backend Security**
   - API authentication (JWT)
   - Rate limiting
   - Input validation
   - Secure key management

3. **Frontend Security**
   - Wallet connection security
   - Transaction confirmation UI
   - XSS prevention

---

## Next Steps (Immediate Actions)

1. **Set up project structure** - Initialize all folders and configurations
2. **Deploy MockUSDC** - Get test tokens on Sepolia
3. **Implement PrefundingPool.sol** - Core smart contract
4. **Basic backend API** - Pool and loan endpoints
5. **Simple frontend** - Connect wallet and view pools

---

## Questions Before Proceeding

1. Should multiple LPs be able to deposit into one pool, or is each pool single-depositor?
2. What's the expected yield range (in bps)?
3. Should there be a minimum/maximum loan amount?
4. Do you need multi-sig for pool deployment or large disbursements?
5. Should PSPs be able to view only their pools or all pools?
