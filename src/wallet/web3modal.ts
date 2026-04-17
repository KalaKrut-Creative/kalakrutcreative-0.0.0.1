// src/wallet/web3modal.ts
import { createAppKit } from '@reown/appkit/react';
import { EthersAdapter } from '@reown/appkit-adapter-ethers';
// DO NOT import networks from '@reown/appkit'
import { mainnet, sepolia, polygon, polygonAmoy } from '@reown/appkit/networks';

// 1. Get project ID from WalletConnect Cloud
const projectId = 'af6a6ff3baf7e99199d839ea4bce5c45';

// 2. Define app metadata
const metadata = {
  name: 'KalaKrut',
  description: 'A decentralized platform for artists and creators.',
  url: typeof window !== 'undefined' ? window.location.origin : 'https://kalakrutcreativekg1-3047-4bbf8.web.app/',
  icons: ['https://kalakrutcreativekg1-3047-4bbf8.web.app/logo.png']
};

// 3. Create the AppKit instance
export const web3Modal = createAppKit({
  adapters: [new EthersAdapter()],
  networks: [polygonAmoy, polygon, sepolia, mainnet], // use polygonAmoy here
  metadata,
  projectId,
  allowUnsupportedChain: true,
  enableEIP6963: true,   // Essential for fast MetaMask discovery
  enableInjected: true,  // This was false, causing the modal to hang
  showWallets: true,
  featuredWalletIds: [
    'c57ca95b47569778a828d19178114f4db18a6353b59583d9a11c97ca945d', // MetaMask
    'fd20dc426c395345cf0e8344e5907794361e5a3863079b5a74c079b5c92f4e93'  // Coinbase
  ],
  features: {
    analytics: false,    // Set to true if you want to track usage in Reown dashboard
    email: true,         // Enables social/email login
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
});
