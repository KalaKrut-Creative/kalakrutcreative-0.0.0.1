export interface ChainConfig {
  chainId: number;
  name: string;
  nativeSymbol: string;
  explorerUrl: string;
  rpcUrl?: string;
  kalaAddress?: string;
}

export const SUPPORTED_CHAINS: Record<number, ChainConfig> = {
  31337: {
    chainId: 31337,
    name: 'Hardhat',
    nativeSymbol: 'ETH',
    explorerUrl: '',
    rpcUrl: import.meta.env.VITE_HARDHAT_RPC_URL || 'http://localhost:8545',
  },
  11155111: {
    chainId: 11155111,
    name: 'Sepolia',
    nativeSymbol: 'ETH',
    explorerUrl: 'https://sepolia.etherscan.io',
  },
  80002: {
    chainId: 80002,
    name: 'Polygon Amoy',
    nativeSymbol: 'POL',
    explorerUrl: 'https://www.oklink.com/amoy',
  },
  137: {
    chainId: 137,
    name: 'Polygon',
    nativeSymbol: 'POL',
    explorerUrl: 'https://polygonscan.com',
  },
};

export const getChainConfig = (chainId?: number) =>
  chainId ? SUPPORTED_CHAINS[chainId] : undefined;
