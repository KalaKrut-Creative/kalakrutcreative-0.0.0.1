
# Smart Contract System: Overview and Implementation Guide

## 1. Introduction

This document describes the on-chain contracts and the current user-driven factory flow. The system has two categories:

1.  **Core Platform Contracts**: Singleton contracts that form the foundational infrastructure of the DAO, the treasury, and the main NFT marketplace. These are deployed once by administrators.
2.  **User-Driven Contracts**: Per-asset or per-deal contracts, created from the existing project Solidity templates for a particular NFT, escrow, or ticket series.

---

## 2. Managing Contract Addresses (Critical Step)

The `scripts/deploy.cjs` script deploys `ContractFactory`, its factory-bound template deployers, and the core contracts through the factory. The factory can also create user-specific NFT, ticket, fractionalizer, escrow, and service-agreement instances from the existing source templates. This deployment flow has only been verified locally; public testnet deployment and address verification are still required.

### **IMPORTANT: Local vs. Public Network Addresses**

The default Hardhat network is temporary. Its deployment addresses are printed for tests and are deliberately not saved. Use the configured `localhost` network when deploying to a running local node; that HTTP deployment is persisted in `src/data/contractAddresses.json`. Neither local network's addresses are publicly accessible.

To get the real, persistent addresses that your web application will use, you must deploy the contracts to a public network like the **Sepolia testnet**.

### The Correct Workflow

1.  **Compile and test first**: Run `npm run compile` and `npm test`. Do not deploy contracts that have not passed review and testing.
2.  **Configure production addresses**: Set `GOVERNANCE_ADMIN_ADDRESS` to a secured multisig address and `KALA_INITIAL_TREASURY_ADDRESS` to the initial KALA holder. The deployment signer must be distinct from the governance admin.
3.  **Deploy to a test network**: After review, run `npx hardhat run scripts/deploy.cjs --network sepolia`. The script prints addresses and writes them to the network entry in `src/data/contractAddresses.json`.
4.  **Verify addresses and configuration**: Confirm each address, helper binding, and contract role on the target chain. The frontend factory address in `src/data/contractAddresses.ts` is intentionally unset unless `VITE_CONTRACT_FACTORY_ADDRESS` is configured; set it only to the independently verified deployment address before enabling real-chain actions.

Do not deploy to mainnet or use real funds until the remaining items in `MVP_READINESS_GAPS.txt` are closed.

---

## 3. Core Platform Contracts

These are the central pillars of the platform, deployed once per network.

### a. `KalaKrutNFT.sol`
-   **Purpose**: The central ERC-721 contract for all art minted on the platform.
-   **Portal Integration**: The **`CreativeStudio.tsx`** component allows artists to mint new tokens within this contract.

### b. `KalaKrutToken.sol` (KKT)
-   **Purpose**: An ERC-20 governance token representing voting power in the DAO.
-   **Portal Integration**: Users view their balance in their profile. The **`DaoGovernance.tsx`** page uses the balance to determine voting power.

### c. `KalaKrutGovernor.sol`
-   **Purpose**: The core of the DAO, allowing KKT holders to create and vote on proposals.
-   **Portal Integration**: The **`DaoGovernance.tsx`** component is the main interface for all voting and proposal activities.

### d. `Treasury.sol`
-   **Purpose**: Holds platform funds. Can only be controlled by the DAO's `Timelock`.
-   **Portal Integration**: The **`TreasuryDashboard.tsx`** provides a view-only interface for transparency. All fund movements must be approved via a governance vote.

### e. `TimelockController.sol`
-   **Purpose**: Adds a mandatory time delay to all passed proposals for security.
-   **Portal Integration**: Works in the background. The **`DaoGovernance.tsx`** page displays the timelock status of proposals.

---

## 4. User-Driven Contracts and Factory

`ContractFactory.sol` routes creation to small, factory-bound deployer contracts in `ContractDeployers.sol`. Each deployer instantiates one of the project's existing Solidity templates; the factory does not accept arbitrary bytecode or user-provided implementation addresses. The deployer set can be configured once, and configuration verifies that each helper has code and is bound to that factory. Platform token, timelock, governor, and treasury creation is restricted to the factory admin. User asset/deal creation uses the fixed templates and emits `ContractCreated`.

The fractionalization flow in `CreativeStudio.tsx` calls `createFractionalizer`, then approves and deposits the NFT. Its local contract creation and custody path are covered by tests. Keep live factory use disabled until the deployed factory and all helper addresses, roles, and emitted events are verified on a supported testnet.

### b. `Escrow.sol`
-   **Purpose**: Payer-funded escrow. The payer may release the funds to the payee or cancel before release and receive a refund. There is no arbiter and no deadline; do not describe it as dispute-protected escrow.

### c. `EventTicket.sol`
-   **Purpose**: An ERC-1155 ticket contract. Check-in burns one unit to prevent that same unit from being reused.
