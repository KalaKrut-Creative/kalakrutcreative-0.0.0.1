# Crypto Feature Flaws

This document outlines the flaws and inconsistencies found in the smart contracts and blockchain-related code of the KalaKrut project.

## P1: Immediate Security Vulnerabilities (Critical)

### 1. Exposed Private Key in `hardhat.config.cjs`
- **Flaw:** A private key for the Sepolia test network is hardcoded directly into the `hardhat.config.cjs` file.
- **Risk:** This key can be used to control the account on the Sepolia network, potentially leading to the theft of test assets and disruption of development. If this key is reused on other networks (a common but dangerous practice), it could lead to the loss of real funds.
- **File:** `hardhat.config.cjs`
- **Recommendation:**
    1. **Immediate Rotation:** The exposed private key must be considered compromised. A new key pair should be generated, and any assets controlled by the old key should be moved immediately.
    2. **Use Environment Variables:** The new private key should be stored in a `.env` file and loaded into the Hardhat configuration using a library like `dotenv`. The `.env` file must be added to `.gitignore`.
    3. **Remove from Git History:** The commit containing the hardcoded key should be removed from the project's Git history to prevent it from being discovered in the future.
    4. **Audit:** Audit GitHub collaborators, deployment logs and credential usage.

### 2. Exposed RPC URL with Key in `hardhat.config.cjs`
- **Flaw:** The RPC URL for the Sepolia network in `hardhat.config.cjs` contains a key.
- **Risk:** This key could be used by malicious actors to make requests to the RPC provider, potentially leading to service disruptions or hitting rate limits that affect development.
- **File:** `hardhat.config.cjs`
- **Recommendation:**
    1. **Immediate Rotation:** The key should be rotated in the Alchemy dashboard.
    2. **Use Environment Variables:** The new RPC URL with the new key should be stored in a `.env` file and loaded into the Hardhat configuration.

### 3. Exposed Pinata JWT on Client-Side
- **Flaw:** The Pinata JWT is loaded from an environment variable in `src/utils/ipfs.ts` and used directly on the client-side for IPFS uploads.
- **Risk:** Exposing this JWT in the browser allows any user to intercept it and use it to upload files to the project's Pinata account, potentially leading to abuse and additional costs.
- **File:** `src/utils/ipfs.ts`
- **Recommendation:**
    1. **Move to Backend:** All IPFS uploads should be handled by a backend API endpoint. The client should make a request to this endpoint, which then uses the Pinata JWT (stored securely on the server) to upload the file to IPFS.

### 4. Unsecured Smart Contract Management Endpoints
- **Flaw:** The API routes in `src/pages/api/proposals` are mock implementations that do not interact with any smart contracts. This means there are no actual on-chain DAO, voting, or treasury management functions.
- **Risk:** The current implementation provides a false sense of functionality. There are no security controls (like checking for admin roles) on these mock endpoints, and they do not reflect the true state of the blockchain.
- **Files:** `src/pages/api/proposals/collab/index.ts`, `src/pages/api/proposals/collab/[id]/fulfill.ts`, `src/pages/api/proposals/collab/[id]/release.ts`
- **Recommendation:**
    1. **Implement Real On-Chain Logic:** The mock API endpoints should be replaced with real backend logic that interacts with the deployed smart contracts (`KalaKrutGovernor`, `Treasury`, etc.).
    2. **Secure Endpoints:** These new endpoints must be secured to ensure that only authorized users (e.g., DAO members, governors) can perform sensitive actions like creating proposals, voting, and releasing funds.

### 5. Incorrect SIWE Challenge and Verification
- **Flaw:** The Sign-In with Ethereum (SIWE) implementation has flaws in its challenge and verification process.
- **Risk:** An incorrect SIWE implementation can lead to authentication bypass, allowing attackers to impersonate users and gain unauthorized access to accounts and assets.
- **Recommendation:**
    1. **Correct SIWE Implementation:** Review and correct the SIWE challenge and verification process to ensure it follows best practices and is secure.

## P2: Blockchain Functionality (High)

### 1. Simulated KALA Swaps
- **Flaw:** The platform simulates KALA swaps instead of executing real transactions on the blockchain.
- **Recommendation:** Replace simulated KALA swaps with real transactions that interact with the `KalaKrutToken` smart contract.

### 2. DAO Voting Not Connected to Governor
- **Flaw:** The DAO voting functionality is not connected to the `KalaKrutGovernor` smart contract.
- **Recommendation:** Connect the DAO voting interface to the `KalaKrutGovernor` smart contract to enable on-chain governance.

### 3. Lack of Real Token Transfers and Balances
- **Flaw:** The platform does not implement real token transfers and balances.
- **Recommendation:** Implement real token transfers and balances by interacting with the `KalaKrutToken` smart contract.

### 4. Inconsistent Contract Addresses and Network IDs
- **Flaw:** There are inconsistencies in the contract addresses and network IDs used across the application.
- **Recommendation:** Reconcile all contract addresses and network IDs to ensure they are correct and consistent.

### 5. Token Compilation Compatibility Issues
- **Flaw:** The `KalaKrutToken` smart contract has compilation compatibility issues.
- **Recommendation:** Repair the token compilation compatibility issues to ensure the contract can be compiled and deployed successfully.

## P3: Contract Security (High)

### 1. Flawed Fractionalization and Redemption
- **Flaw:** The fractionalization and redemption logic in the `Fractionalizer` smart contract is flawed.
- **Recommendation:** Redesign the fractionalization and redemption logic to ensure it is secure and functions as intended.

### 2. Insecure NFT Minting Permissions
- **Flaw:** The NFT minting permissions in the `KalaKrutNFT` smart contract are not secure.
- **Recommendation:** Audit and improve the NFT minting permissions to prevent unauthorized minting.

### 3. Weak Escrow and ServiceAgreement Validation
- **Flaw:** The validation in the `Escrow` and `ServiceAgreement` smart contracts is weak.
- **Recommendation:** Improve the validation in the `Escrow` and `ServiceAgreement` smart contracts to prevent exploits.

### 4. Lack of Treasury ERC20 Accounting and Withdrawals
- **Flaw:** The `Treasury` smart contract lacks proper ERC20 accounting and withdrawal functionality.
- **Recommendation:** Implement proper ERC20 accounting and withdrawal functionality in the `Treasury` smart contract.

## P4: Data Integrity (Medium)

### 1. Static Mock and Real Wallet Histories
- **Flaw:** The platform uses static mock and real wallet histories.
- **Recommendation:** Implement dynamic wallet histories that are updated in real-time.

### 2. Static Treasury Reporting
- **Flaw:** The treasury reporting is static and does not reflect the true state of the treasury.
- **Recommendation:** Implement dynamic treasury reporting that is updated in real-time.

### 3. Lack of Transaction Indexing and Reconciliation
- **Flaw:** The platform lacks transaction indexing and reconciliation.
- **Recommendation:** Implement transaction indexing and reconciliation to ensure data integrity.
- **Goal:** Keep the hybrid and dual structure of the portal intact and make the portal ready for launch.

## P5: Wallet Connection & Environment Configuration (Critical)

### 1. Hardcoded URLs in Wallet Provider Configuration
- **Flaw:** The wallet connection logic, specifically within `src/wallet/web3modal.ts` and `src/hooks/useWalletLogin.ts`, contained hardcoded URLs pointing to the production environment (`https://kalakrutcreativekg1-3047-4bbf8.web.app/`). This caused the MetaMask wallet modal to hang indefinitely when the application was run from any other URL (e.g., a local or development server like Cloud Workstation). The wallet provider's configuration (`@reown/appkit`) and the Sign-In With Ethereum (SIWE) message were being created with a mismatched origin, which MetaMask correctly blocked for security reasons.
- **Risk:** This completely breaks the wallet login functionality in any non-production environment, making development and testing of authenticated features impossible. It's a critical workflow blocker.
- **Files:** `src/wallet/web3modal.ts`, `src/hooks/useWalletLogin.ts`, `.env`
- **Solution:**
    1. **Centralize URLs in Environment Variables:** All environment-specific URLs were centralized in the `.env` file using the `VITE_FRONTEND_URL` and `VITE_HARDHAT_RPC_URL` variables.
    2. **Dynamic Configuration:** The wallet configuration files (`src/wallet/web3modal.ts`, `src/hooks/useWalletLogin.ts`, `src/contexts/WalletContext.tsx`) were updated to read their URLs dynamically from `import.meta.env`.
    3. **Production Readiness:** This new approach is production-ready. To deploy, the CI/CD pipeline or deployment environment simply needs to be configured with a production `.env` file containing the final production URLs. No code changes are required to move from development to production.
