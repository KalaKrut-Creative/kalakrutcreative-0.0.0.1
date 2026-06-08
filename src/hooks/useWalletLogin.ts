
import { useCallback, useState, useRef } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { useData } from '../hooks/useData';
import { useWallet } from '../contexts/WalletContext';
import { useLogger } from '../contexts/LogContext';
import { LogLevel, LogCategory } from '../types/logs';

export const useWalletLogin = (navigate: (view: string) => void) => {
    const { setCurrentUser } = useAuth();
    const { connectWallet } = useData();
    const { address } = useWallet();
    const { addLog } = useLogger();
    const [isLoggingIn, setIsLoggingIn] = useState(false);
    const processedWalletAddressRef = useRef<string | null>(null);

    const processWalletLogin = useCallback(async () => {
        if (!address || processedWalletAddressRef.current === address || !navigate) {
            return;
        }

        processedWalletAddressRef.current = address;
        setIsLoggingIn(true);

        try {
            addLog('Processing wallet login...', LogLevel.INFO, LogCategory.AUTH, { walletAddress: address });
            const existingUser = await connectWallet(address);

            if (existingUser) {
                setCurrentUser(existingUser);
                addLog('Wallet user found. Logging in.', LogLevel.INFO, LogCategory.AUTH, { userId: existingUser.id });
                navigate('dashboard');
            } else {
                addLog('No user found with this wallet. Redirecting to join form.', LogLevel.INFO, LogCategory.AUTH, { walletAddress: address });
                navigate('join_request');
            }
        } catch (error) {
            addLog('Error during wallet login processing.', LogLevel.ERROR, LogCategory.AUTH, { error });
            // Optionally, notify the user of the error
        } finally {
            setIsLoggingIn(false);
            setTimeout(() => {
                processedWalletAddressRef.current = null;
            }, 1000); // Reset after a second
        }
    }, [address, connectWallet, setCurrentUser, addLog, navigate]);

    return { processWalletLogin, isLoggingIn };
};
