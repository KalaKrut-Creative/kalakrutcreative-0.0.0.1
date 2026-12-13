import React, { createContext, useContext, ReactNode, useEffect, useState, useCallback } from 'react';
import { AppKitProvider, useAppKit } from '@reown/appkit/react';
import { web3Modal } from '../wallet/web3modal';
import { BrowserProvider, Eip1193Provider, JsonRpcSigner, ethers, BigNumberish } from 'ethers';
import { useLogger } from '../contexts/LogContext';
import { LogLevel, LogCategory } from '../types/logs';
import { PLATFORM_FEE_PERCENT } from '@/config';

// The metadata is now configured centrally in web3modal.ts and passed via the web3Modal object.
// The local definition has been removed to avoid inconsistency.

export interface Balances {
  eth: number;
  kala: number;
  usd: number;
  eur: number;
  inr: number;
  matic: number;
}

interface NativeCurrency {
    name: string;
    symbol: string;
    decimals: number;
}

interface NetworkConfig {
    chainId: string;
    chainName: string;
    nativeCurrency: NativeCurrency;
    rpcUrls: string[];
    blockExplorerUrls: string[];
}

interface SwitchChainError extends Error {
    code: number;
}

const TOKEN_CONTRACT_ADDRESSES = {
  sepolia: {
    kala: '0x4934a84351a8e3ac83190841f89a7209559952b1',
  },
  amoy: {
    kala: '0xe9E5D4a9B223679eB86A0a913A8FafD73C61',
  },
  mainnet: {
    kala: '0xYourKalaTokenAddressOnMainnet',
  }
};

const networks: { [key: string]: NetworkConfig } = {
  '80002': { 
    chainId: '0x13882',
    chainName: 'Amoy',
    nativeCurrency: {
        name: 'MATIC',
        symbol: 'MATIC',
        decimals: 18,
    },
    rpcUrls: ['https://rpc-amoy.polygon.technology/'],
    blockExplorerUrls: ['https://www.oklink.com/amoy'],
  },
  '137': { 
    chainId: '0x89',
    chainName: 'Polygon Mainnet',
    nativeCurrency: {
      name: 'MATIC',
      symbol: 'MATIC',
      decimals: 18,
    },
    rpcUrls: ['https://polygon-rpc.com/'],
    blockExplorerUrls: ['https://polygonscan.com/'],
  }
};

interface WalletContextType {
  isConnected: boolean;
  isConnecting: boolean;
  address?: string;
  provider?: BrowserProvider;
  signer?: JsonRpcSigner;
  isSignerReady: boolean;
  signerError: string | null;
  open: () => Promise<void>;
  close: () => Promise<void>;
  connect: () => Promise<void>;
  disconnect: () => Promise<void>;
  getChainId: () => number | undefined;
  signMessage: (message: string) => Promise<string | undefined>;
  balances: Balances;
  swap: (from: keyof Balances, to: keyof Balances, amount: number) => Promise<void>;
  switchNetwork: (chainId: string) => Promise<void>;
}

const WalletContext = createContext<WalletContextType | undefined>(undefined);

export const useWallet = () => {
  const context = useContext(WalletContext);
  if (!context) {
    throw new Error("useWallet must be used within a WalletProvider");
  }
  return context;
};

function timeout<T>(ms: number, promise: Promise<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('Promise timed out')), ms);
    promise
      .then(value => { clearTimeout(timer); resolve(value); })
      .catch(reason => { clearTimeout(timer); reject(reason); });
  });
}

export const WalletProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  return (
    <AppKitProvider {...web3Modal}>
      <WalletLogic>{children}</WalletLogic>
    </AppKitProvider>
  );
};

const initialBalances: Balances = {
    eth: 0,
    kala: 500,
    usd: 1000,
    eur: 1000,
    inr: 80000,
    matic: 10
};

const platformWallet = { kala: 0, matic: 0 };

const WalletLogic: React.FC<{ children: ReactNode }> = ({ children }) => {
    const { state, disconnect, open, close } = useAppKit();
    const { address, networkId, isConnected } = state || {};
    const walletProvider = state?.provider;
    const { addLog } = useLogger();
    const [isConnecting, setIsConnecting] = useState(false);
    const [provider, setProvider] = useState<BrowserProvider | undefined>();
    const [signer, setSigner] = useState<JsonRpcSigner | undefined>();
    const [balances, setBalances] = useState<Balances>(initialBalances);
    const [signerError, setSignerError] = useState<string | null>(null);

    const isSignerReady = isConnected && !!signer;

    const openModal = useCallback(async () => {
        if(open) {
            setIsConnecting(true);
            try {
                await open();
            } catch (err: unknown) {
                addLog('Wallet modal open error', LogLevel.ERROR, LogCategory.WALLET, { error: err });
            } finally {
                setIsConnecting(false);
            }
        }
    }, [open, addLog]);

    const disconnectWallet = useCallback(async () => {
        if(disconnect) {
            try { await disconnect(); } catch (err) { 
                addLog('Wallet modal disconnect error', LogLevel.WARN, LogCategory.WALLET, { error: err });
            }
        }
    }, [disconnect, addLog]);

    const closeModal = useCallback(async () => {
        if (close) {
            try { await close(); } catch (err) { 
                addLog('Wallet modal close error', LogLevel.WARN, LogCategory.WALLET, { error: err });
            }
        }
    }, [close, addLog]);

    useEffect(() => {
        if (isConnected) {
            closeModal();
        }
    }, [isConnected, closeModal]);

    useEffect(() => {
      let cancelled = false;
      setSigner(undefined);
      setProvider(undefined);
      const setupSigner = async () => {
          if (isConnected && walletProvider && address) {
              try {
                  const ethersProvider = new BrowserProvider(walletProvider as Eip1193Provider);
                  const newSigner = await ethersProvider.getSigner();
                  const signerAddress = await newSigner.getAddress();
                  if (cancelled) return;
                  if (signerAddress.toLowerCase() !== address.toLowerCase()) {
                      throw new Error("Signer address does not match connected wallet address.");
                  }

                  if (cancelled) return;
                  setProvider(ethersProvider);
                  setSignerError(null);
                  setSigner(newSigner);
                  addLog("Ethers signer is set and verified.", LogLevel.INFO, LogCategory.WALLET, { address });

              } catch (err) {
                  if (cancelled) return;
                  addLog("Failed to get or verify wallet signer", LogLevel.ERROR, LogCategory.WALLET, { error: err });
                  setSignerError("Could not get a valid signer from your wallet. Please ensure it is unlocked and on the correct network, then reconnect.");
                  setSigner(undefined);
              }
          } else {
              // Cleanup on disconnect or if dependencies are missing
              setProvider(undefined);
              setSigner(undefined);
              setSignerError(null);
              setBalances(initialBalances);
          }
      };

      setupSigner();
      return () => { cancelled = true; };
  }, [isConnected, walletProvider, address, addLog]);

    useEffect(() => {
        const updateBalances = async () => {
            if (!provider || !address || !networkId) {
                setBalances(initialBalances);
                return;
            }

            let ethBalance = 0;
            let kalaBalance = 0;
            let maticBalance = 0;

            try {
                const balance = await provider.getBalance(address);
                if (networkId === 80002 || networkId === 137) {
                    maticBalance = parseFloat(ethers.formatEther(balance));
                } else {
                    ethBalance = parseFloat(ethers.formatEther(balance));
                }
            } catch (error) {
                addLog("Failed to fetch native on-chain balance", LogLevel.ERROR, LogCategory.WALLET, { error });
            }

            const networkName = networkId === 11155111 ? 'sepolia' : networkId === 80002 ? 'amoy' : null;
            if (networkName) {
                try {
                    const kalaContractAddress = TOKEN_CONTRACT_ADDRESSES[networkName].kala;
                    const abi = ["function balanceOf(address) view returns (uint256)"];
                    const contract = new ethers.Contract(kalaContractAddress, abi, provider);

                    const balance: BigNumberish = await timeout(5000, contract.balanceOf(address));
                    kalaBalance = parseFloat(ethers.formatUnits(balance, 18));
                } catch (error) {
                    addLog(`Failed to fetch KALA balance on chain ${networkId}`, LogLevel.ERROR, LogCategory.WALLET, { error });
                }
            }
            setBalances(prev => ({ ...prev, eth: ethBalance, kala: kalaBalance, matic: maticBalance }));
        };

        updateBalances();
        const interval = setInterval(updateBalances, 60000);
        return () => clearInterval(interval);

    }, [provider, address, networkId, addLog]);

    const signMessage = useCallback(async (message: string): Promise<string | undefined> => {
        if (!signer) {
            const errorMsg = "signMessage called but signer is not available.";
            addLog(errorMsg, LogLevel.ERROR, LogCategory.WALLET);
            setSignerError(errorMsg);
            return undefined;
        }
        setSignerError(null);
        try {
            return await signer.signMessage(message);
        } catch (error) {
            const errorMessage = error instanceof Error ? error.message : "Unknown signing error";
            if (!errorMessage.toLowerCase().includes('cancelled')) {
                addLog("Error signing message", LogLevel.ERROR, LogCategory.WALLET, { error: errorMessage });
                setSignerError(errorMessage);
            }
            return undefined;
        }
    }, [signer, addLog]);

    const swap = useCallback(async (from: keyof Balances, to: keyof Balances, amount: number) => {
        const RATES: Record<string, number> = {
            eth: 2200, kala: 0.15, usd: 1, eur: 1.09, inr: 0.012, matic: 0.55,
        };

        addLog(`Processing mock swap of ${amount} ${from} to ${to}`, LogLevel.INFO, LogCategory.WALLET);

        return new Promise<void>((resolve, reject) => {
            setTimeout(() => {
                setBalances(prev => {
                    const newBalances = { ...prev };
                    const fee = (amount * PLATFORM_FEE_PERCENT) / 100;
                    const totalDeducted = amount + fee;

                    if (newBalances[from] < totalDeducted) {
                        const errorMsg = 'Mock swap failed: Insufficient balance.';
                        addLog(errorMsg, LogLevel.ERROR, LogCategory.WALLET);
                        reject(new Error(errorMsg));
                        return prev;
                    }

                    const fromRate = RATES[from] || 1;
                    const toRate = RATES[to] || 1;
                    const swapRate = fromRate / toRate;

                    newBalances[from] -= totalDeducted;
                    newBalances[to] = (newBalances[to] || 0) + amount * swapRate;

                    if (from === 'kala' || from === 'matic') {
                        const platformFeeKey = from as keyof typeof platformWallet;
                        platformWallet[platformFeeKey] = (platformWallet[platformFeeKey] || 0) + fee;
                        addLog(`Platform wallet ${from.toUpperCase()} balance: ${platformWallet[platformFeeKey]}`, LogLevel.INFO, LogCategory.WALLET);
                    }
                    
                    addLog('Mock swap successful!', LogLevel.SUCCESS, LogCategory.WALLET);
                    return newBalances;
                });
                resolve();
            }, 1500);
        });
    }, [addLog]);

    const switchNetwork = useCallback(async (chainId: string) => {
        if (!walletProvider) {
            const errorMsg = "Wallet provider is not available to switch network.";
            addLog(errorMsg, LogLevel.ERROR, LogCategory.WALLET);
            return;
        }
        const hexChainId = `0x${parseInt(chainId, 10).toString(16)}`;
        try {
          await (walletProvider as Eip1193Provider).request({
            method: 'wallet_switchEthereumChain',
            params: [{ chainId: hexChainId }],
          });
        } catch (error: unknown) {
          const switchError = error as SwitchChainError;
          if (switchError.code === 4902) {
            if (!networks[chainId]) {
              addLog(`Configuration for network ${chainId} not found.`, LogLevel.ERROR, LogCategory.WALLET);
              return;
            }
            try {
              await (walletProvider as Eip1193Provider).request({
                method: 'wallet_addEthereumChain',
                params: [networks[chainId]],
              });
            } catch (addError) {
              addLog(`Failed to add network ${chainId}`, LogLevel.ERROR, LogCategory.WALLET, { error: addError });
            }
          } else {
              addLog(`Failed to switch to network ${chainId}`, LogLevel.ERROR, LogCategory.WALLET, { error: switchError });
          }
        }
      }, [walletProvider, addLog]);

    const value: WalletContextType = {
        isConnected: isConnected || false,
        isConnecting,
        address,
        provider,
        signer,
        isSignerReady,
        signerError,
        open: openModal,
        close: closeModal,
        connect: openModal,
        disconnect: disconnectWallet,
        getChainId: () => networkId,
        signMessage,
        balances,
        swap,
        switchNetwork,
    };

    return (
        <WalletContext.Provider value={value}>
            {children}
        </WalletContext.Provider>
    );
};