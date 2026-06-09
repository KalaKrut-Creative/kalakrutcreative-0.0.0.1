
import { useCallback, useState, useRef } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { useWallet } from '../contexts/WalletContext';
import { useLogger } from '../contexts/LogContext';
import { LogLevel, LogCategory } from '../types/logs';

export const useWalletLogin = () => {
    const { connectWallet, setIsNewWeb3User } = useAuth();
    const { address } = useWallet();
    const { addLog } = useLogger();
    const [isLoggingIn, setIsLoggingIn] = useState(false);
    const processedWalletAddressRef = useRef<string | null>(null);

    const processWalletLogin = useCallback(async (): Promise<string | null> => {
        if (!address || processedWalletAddressRef.current === address) {
            return null;
        }

        processedWalletAddressRef.current = address;
        setIsLoggingIn(true);

        try {
            addLog('Processing wallet login...', LogLevel.INFO, LogCategory.AUTH, { walletAddress: address });
            const existingUser = await connectWallet(address);

            if (existingUser) {
                addLog('Wallet user found. Logging in.', LogLevel.INFO, LogCategory.AUTH, { userId: existingUser.id });
                return 'dashboard';
            } else {
                addLog('No user found with this wallet. Will redirect to join form.', LogLevel.INFO, LogCategory.AUTH, { walletAddress: address });
                setIsNewWeb3User(true); 
                return 'join_request';
            }
        } catch (error) {
            addLog('Error during wallet login processing.', LogLevel.ERROR, LogCategory.AUTH, { error });
            return null;
        } finally {
            setIsLoggingIn(false);
            setTimeout(() => {
                processedWalletAddressRef.current = null;
            }, 1000); 
        }
    }, [address, connectWallet, addLog, setIsNewWeb3User]);

    return { processWalletLogin, isLoggingIn };
};
