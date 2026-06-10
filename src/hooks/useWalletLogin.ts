
import { useCallback, useState } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { useWallet } from '../contexts/WalletContext';
import { useLogger } from '../contexts/LogContext';
import { LogLevel, LogCategory } from '../types/logs';

export const useWalletLogin = () => {
    const { connectWallet, setIsNewWeb3User } = useAuth();
    const { address } = useWallet();
    const { addLog } = useLogger();
    const [isLoggingIn, setIsLoggingIn] = useState(false);

    const processWalletLogin = useCallback(async (): Promise<string | null> => {
        if (!address) {
            addLog('processWalletLogin called without a wallet address.', LogLevel.WARN, LogCategory.AUTH);
            return null;
        }

        setIsLoggingIn(true);

        try {
            addLog('Processing wallet login...', LogLevel.INFO, LogCategory.AUTH, { walletAddress: address });
            const existingUser = await connectWallet(address);

            if (existingUser) {
                addLog('Wallet user found. Redirecting to dashboard.', LogLevel.INFO, LogCategory.AUTH, { userId: existingUser.id });
                return 'dashboard';
            } else {
                addLog('No user found with this wallet. Redirecting to join form.', LogLevel.INFO, LogCategory.AUTH, { walletAddress: address });
                setIsNewWeb3User(true); 
                return 'join_request';
            }
        } catch (error) {
            const errorMessage = error instanceof Error ? error.message : 'Unknown error during wallet login';
            addLog('Error during wallet login processing.', LogLevel.ERROR, LogCategory.AUTH, { walletAddress: address, error: errorMessage });
            return null;
        } finally {
            setIsLoggingIn(false);
        }
    }, [address, connectWallet, addLog, setIsNewWeb3User]);

    return { processWalletLogin, isLoggingIn };
};
