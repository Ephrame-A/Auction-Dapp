# 🏆 Enhanced Auction dApp

A decentralized auction platform built with React (frontend), Hardhat (backend), and Solidity smart contracts.

## 🚀 Features

- **Smart Contract Features:**
  - Minimum bid validation
  - Gas-optimized code with custom errors
  - Reserve price protection
  - Auction time management
  - Winner announcement system
  - Reentrancy protection

- **Frontend Features:**
  - Real-time auction listing
  - Advanced filtering and search
  - Wallet integration with MetaMask
  - Auction creation and bidding
  - Winner celebration modal
  - Responsive design

## 📋 Prerequisites

- Node.js (v16 or higher)
- MetaMask browser extension
- Git


## 🛠️ Setup Instructions

### 1. Install Dependencies
```bash
cd backend
npm install
cd ../frontend
npm install
```

### 2. Start the Hardhat Network
```bash
cd backend
npx hardhat node
```
This starts a local blockchain on `localhost:8545` with 20 pre-funded accounts.

### 3. Deploy Smart Contracts
Open a new terminal:
```bash
cd backend
npx hardhat run scripts/deploy.js --network localhost
```
This deploys contracts and writes ABIs/addresses to `frontend/src/contracts/`.

### 4. Start the Frontend
Open another terminal:
```bash
cd frontend
npm run dev
```
Frontend runs at `http://localhost:5173`

## 🔗 Wallet Connection Setup

### MetaMask Configuration
1. **Install MetaMask** if you haven't already
2. **Add Hardhat Network** to MetaMask:
  - Network Name: `Hardhat Localhost`
  - RPC URL: `http://127.0.0.1:8545`
  - Chain ID: `31337`
  - Currency Symbol: `ETH`
  # Auction dApp

  A simple auction dApp built with Solidity (Hardhat) and a React + Vite frontend. This README gives a concise developer workflow to run the local blockchain, deploy contracts, start the frontend, and run tests.

   ## Quick start (dev)

   1. Install dependencies (backend + frontend):

   ```bash
   # backend (Hardhat + contracts)
  cd backend
   npm install

   # frontend (React + Vite)
  cd ../frontend
   npm install
   ```

   2. Start the local Hardhat node (new terminal):

   ```bash
  cd backend
   npx hardhat node
   ```

   3. Deploy contracts to the local node (new terminal):

   ```bash
  cd backend
   npx hardhat run scripts/deploy.js --network localhost
   ```

   4. Start the frontend (new terminal):

   ```bash
  cd frontend
   npm run dev
   ```

   Open the frontend at the URL printed by Vite (usually http://localhost:5173).


## 🧪 Run Tests
Run Solidity unit tests from the `backend` folder:
```bash
cd backend
npx hardhat test
```
The test suite covers core `Auction` behavior (bidding, ending auction, withdrawals). Add more tests under `backend/test/` as needed.


## 🗂️ Important Files & Structure
- `backend/contracts/Auction.sol` — core auction contract
- `backend/contracts/AuctionFactory.sol` — factory for creating auctions
- `backend/scripts/deploy.js` — deploys factory and saves ABIs to frontend
- `backend/test/` — Solidity unit tests
- `frontend/src/services/AuctionService.js` — frontend contract helper
- `frontend/src/components/` — React UI components


## ⚙️ Frontend Configuration
- After deploying contracts, `scripts/deploy.js` writes ABIs and the `AuctionFactory` address into `frontend/src/contracts/contract-address.json` and ABI files. If you redeploy, re-run the deploy script so the frontend can find the new address.
- Connect MetaMask to the Hardhat local network (RPC `http://127.0.0.1:8545`, Chain ID `31337`) and use one of the pre-funded accounts from the Hardhat node.


## 🛠️ Troubleshooting
- "Contract not found" in the frontend: make sure you ran the deploy script after starting the Hardhat node.
- Network / RPC errors: confirm the Hardhat node is running on port 8545 and your MetaMask network points to `http://127.0.0.1:8545`.
- Outdated ABIs: re-run `npx hardhat compile` and `npx hardhat run scripts/deploy.js --network localhost`.




