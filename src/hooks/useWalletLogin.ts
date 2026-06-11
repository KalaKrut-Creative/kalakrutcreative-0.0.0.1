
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

    const processWalletLogin = useCallback(() => {
        if (!address) {
            addLog('processWalletLogin called without a wallet address.', LogLevel.WARN, LogCategory.AUTH);
            return null;
        }

        setIsLoggingIn(true);
        addLog('Starting wallet login process...', LogLevel.INFO, LogCategory.AUTH, { walletAddress: address });

        // Perform user check in the background to avoid blocking the UI
        connectWallet(address)
            .then(existingUser => {
                if (existingUser) {
                    // For existing users, log them in.
                    // The app's authentication state listener will handle redirecting to the dashboard.
                    addLog('Wallet user found. Logging in.', LogLevel.INFO, LogCategory.AUTH, { userId: existingUser.id });
                } else {
                    // This is the logic for a new user.
                    // Set a flag to indicate this is a new web3 user.
                    addLog('New wallet detected. Preparing for user registration.', LogLevel.INFO, LogCategory.AUTH, { walletAddress: address });
                    setIsNewWeb3User(true);
                    // The user is already on the join_request page due to the optimistic redirect below.
                    // This flag will ensure the join form is displayed correctly.
                }
            })
            .catch(error => {
                const errorMessage = error instanceof Error ? error.message : 'Unknown error during wallet login';
                addLog('Error during wallet login processing.', LogLevel.ERROR, LogCategory.AUTH, { walletAddress: address, error: errorMessage });
            })
            .finally(() => {
                setIsLoggingIn(false);
            });

        // To provide a responsive UI, we optimistically redirect to the join request page.
        // This allows new users to start filling out the form immediately.
        // Existing users might see this page briefly before being redirected to their dashboard.
        addLog('Optimistically redirecting to join form.', LogLevel.INFO, LogCategory.AUTH);
        return 'join_request';

    }, [address, connectWallet, addLog, setIsNewWeb3User]);

    return { processWalletLogin, isLoggingIn };
};
