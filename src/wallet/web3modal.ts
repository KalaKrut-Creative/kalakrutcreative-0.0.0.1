import { type CreateAppKit } from '@reown/appkit/react';
import { EthersAdapter } from '@reown/appkit-adapter-ethers';
import { mainnet, sepolia, polygon, polygonAmoy } from '@reown/appkit/networks';
import { defineChain } from 'viem';

// --- Environment-driven Configuration ---
// Hardhat RPC URL is still sourced from the environment for flexibility in local testing.
const hardhatRpcUrl = import.meta.env.VITE_HARDHAT_RPC_URL;

// --- CRITICAL CONFIGURATION from AGENTS.md ---
// The WalletConnect/Reown AppKit requires a persistent, absolute domain for its metadata,
// especially when running in sandboxed iframes like Cloud Workstation.
// Using dynamic URLs (like the workstation URL) causes the connection to hang.
const persistentWebAppUrl = 'https://kalakrutcreativekg1-3047-4bbf8.web.app';
const redirectUrl = `${persistentWebAppUrl}/dashboard`;

if (!hardhatRpcUrl) {
  console.warn(
    `[web3modal] VITE_HARDHAT_RPC_URL is not set. Local Hardhat network will not be available.`
  );
}

// --- Dynamic Network & Static App Configuration ---

// Define the Hardhat network configuration using the environment variable
export const hardhat = defineChain({
  id: 31337,
  name: 'Hardhat',
  nativeCurrency: { name: 'ETH', symbol: 'ETH', decimals: 18 },
  rpcUrls: {
    default: { http: [hardhatRpcUrl || 'http://localhost:8545'] },
  },
});

// Get project ID from WalletConnect Cloud
const projectId = 'af6a6ff3baf7e99199d839ea4bce5c45';

// Define app metadata using the REQUIRED persistent URL
const metadata = {
  name: 'KalaKrut',
  description: 'A decentralized platform for artists and creators.',
  url: persistentWebAppUrl,
  icons: [`${persistentWebAppUrl}/logo.png`],
  redirect: {
    native: redirectUrl,
    universal: redirectUrl,
  }
};

// AppKitProvider creates the instance from this shared configuration.
export const web3ModalConfig: CreateAppKit = {
  adapters: [new EthersAdapter()],
  networks: [hardhat, polygonAmoy, polygon, sepolia, mainnet],
  metadata, // Use the static metadata object
  projectId,
  allowUnsupportedChain: true,
  enableEIP6963: true,
  enableInjected: true,
  showWallets: true,
  featuredWalletIds: [
    'c57ca95b47569778a828d19178114f4db18a6353b59583d9a11c97ca945d', // MetaMask
    'fd20dc426c395345cf0e8344e5907794361e5a74c079b5c92f4e93'  // Coinbase
  ],
  features: {
    analytics: false,
    email: true,
    socials: ['google', 'x', 'apple'],
    onramp: false,
    swaps: false
  },
  themeMode: 'dark',
  themeVariables: {
    '--w3m-color-mix': '#0f172a',
    '--w3m-color-mix-strength': 20,
    '--w3m-accent': '#06b6d4',
    '--w3m-border-radius-master': '1rem'
  }
};