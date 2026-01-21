# PSP Prefunding Platform

A blockchain-based prefunding platform that provides liquidity to Payment Service Providers (PSPs) through smart contract-managed pools.

## Architecture

```
┌─────────────────────────────────────────────────────────────────┐
│                         Frontend (React)                        │
│              Dashboard | Pools | Loans | PSPs                   │
└────────────────────────────────────┬────────────────────────────┘
                                     │
┌────────────────────────────────────┴────────────────────────────┐
│                      Backend (Node.js/Express)                  │
│  ┌─────────────┐  ┌─────────────┐  ┌────────────────────────┐  │
│  │ Validation  │  │  Payment    │  │    Reconciliation      │  │
│  │   Agent     │  │   Agent     │  │       Agent            │  │
│  └─────────────┘  └─────────────┘  └────────────────────────┘  │
└────────────────────────────────────┬────────────────────────────┘
                                     │
┌────────────────────────────────────┴────────────────────────────┐
│                    Smart Contracts (Sepolia)                    │
│         PrefundingPoolFactory | PrefundingPool | MockUSDC       │
└─────────────────────────────────────────────────────────────────┘
```

## Features

- **Smart Contract Pools**: Deploy prefunding pools with configurable credit limits, yield rates, and grace periods
- **Automated Loan Processing**: Validation Agent verifies requests against PSP order book
- **Instant Disbursement**: Payment Agent executes blockchain transactions automatically
- **Real-time Reconciliation**: Syncs blockchain state with database for accurate reporting
- **Graceful Shutdown**: 30-day grace period before pool finalization
- **Full Ledger Tracking**: Complete transaction history on-chain and off-chain

## Quick Start

### Prerequisites

- Node.js v18+
- MongoDB
- MetaMask wallet
- Sepolia ETH (for gas)

### Installation

```bash
# Clone and install dependencies
git clone https://github.com/ali-ahmad8602/psp2.git
cd psp2

# Install root dependencies
npm install

# Install all project dependencies
npm run install:all
```

### Configuration

1. Copy environment files:
```bash
cp .env.example .env
cp backend/.env.example backend/.env
cp frontend/.env.example frontend/.env
```

2. Fill in your configuration:
```env
# .env (root)
SEPOLIA_RPC_URL=https://sepolia.infura.io/v3/YOUR_KEY
PRIVATE_KEY=your_deployer_private_key

# backend/.env
MONGODB_URI=mongodb://localhost:27017/psp-prefunding
JWT_SECRET=your_secret
SEPOLIA_RPC_URL=https://sepolia.infura.io/v3/YOUR_KEY
PRIVATE_KEY=your_private_key
```

### Deploy Contracts

```bash
# Compile contracts
npm run compile

# Deploy to Sepolia
npm run deploy:sepolia

# Or deploy locally
npm run node  # Terminal 1
npm run deploy:local  # Terminal 2
```

After deployment, add the contract addresses to your `.env` files:
```env
FACTORY_ADDRESS=0x...
MOCK_USDC_ADDRESS=0x...
```

### Start the Application

```bash
# Start MongoDB (if not running)
mongod

# Start backend (Terminal 1)
npm run backend

# Start frontend (Terminal 2)
npm run frontend
```

Access the app at http://localhost:3000

## Usage Flow

### 1. Register a PSP
- Go to PSPs page
- Click "Register PSP"
- Enter name and wallet address

### 2. Deploy a Pool
- Go to Pools page
- Click "Deploy New Pool"
- Select PSP, set credit limit (e.g., 100,000 USDC)
- Set yield (5 bps = 0.05%/day = 18.25% APR)

### 3. Deposit Liquidity
- Open pool details
- Click "Deposit"
- Enter amount and confirm

### 4. Create Test Orders (Mock Order Book)
- Go to Order Book page
- Create orders that simulate PSP merchant payments

### 5. Request a Loan
- Go to Loans page
- Click "Request Loan"
- Select pool and order reference
- System validates against order book
- If valid, loan is automatically disbursed

### 6. Repay Loan
- View active loan
- Click "Repay"
- System calculates principal + accrued yield

## Project Structure

```
psp2/
├── contracts/              # Solidity smart contracts
│   ├── PrefundingPool.sol
│   ├── PrefundingPoolFactory.sol
│   └── MockUSDC.sol
├── backend/
│   └── src/
│       ├── agents/         # Validation, Payment, Reconciliation
│       ├── models/         # MongoDB schemas
│       ├── routes/         # API endpoints
│       └── services/       # Business logic
├── frontend/
│   └── src/
│       ├── pages/          # React pages
│       ├── components/     # UI components
│       └── services/       # API & Web3
├── scripts/                # Deployment scripts
└── test/                   # Contract tests
```

## API Endpoints

### Pools
- `POST /api/pools` - Deploy new pool
- `GET /api/pools` - List all pools
- `GET /api/pools/:id` - Get pool details
- `POST /api/pools/:id/deposit` - Deposit liquidity
- `POST /api/pools/:id/withdraw` - Withdraw liquidity
- `POST /api/pools/:id/shutdown` - Initiate shutdown

### Loans
- `POST /api/loans/request` - Request loan
- `GET /api/loans` - List all loans
- `POST /api/loans/:id/repay` - Repay loan

### PSPs
- `POST /api/psps` - Register PSP
- `GET /api/psps` - List PSPs

### Dashboard
- `GET /api/dashboard/overview` - Platform stats
- `GET /api/dashboard/pool/:id` - Pool report

## Smart Contract Details

### PrefundingPool

**Configuration:**
- `creditLimit` - Maximum total loans (e.g., 100,000 USDC)
- `yieldBps` - Daily yield in basis points (5 bps = 0.05%)
- `gracePeriodDays` - Days before shutdown finalization (30)

**Key Functions:**
- `depositLiquidity(amount)` - Owner deposits funds
- `disburseLoan(loanId, amount)` - Disburse to PSP
- `repayLoan(loanId)` - Repay principal + yield
- `initiateShutdown()` - Begin grace period
- `finalizeShutdown()` - Complete after grace period

### Yield Calculation

```
Daily Yield = Principal × (yieldBps / 10000)

Example: 5 bps on $10,000 for 5 days
Yield = $10,000 × 0.0005 × 5 = $25
Total Repayment = $10,025
```

## Testing

```bash
# Run contract tests
npm test

# Run specific test
npx hardhat test test/PrefundingPool.test.js
```

## Security Considerations

- Single owner per pool (single depositor model)
- Reentrancy guards on all state-changing functions
- Only owner can disburse loans
- Pausable functionality for emergencies
- Grace period prevents abrupt withdrawals

## Future Enhancements

- Multiple liquidity providers per pool
- Real PSP order book API integration
- Multi-sig for large disbursements
- Default handling and recovery
- Analytics dashboard with charts

## License

MIT
