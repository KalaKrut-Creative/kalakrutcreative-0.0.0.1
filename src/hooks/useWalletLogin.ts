import { useCallback, useState } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { useWallet } from '../contexts/WalletContext';
import { useLogger } from '../contexts/LogContext';
import { useToast } from '../contexts/ToastContext';
import { LogLevel, LogCategory } from '../types/logs';
import { API_BASE_URL, FRONTEND_URL } from '@/config';
import { WalletAuthResponse, WalletAuthResultStatus } from '@/types';

export const useWalletLogin = () => {
    const { setToken, setCurrentUser, setIsNewWeb3User } = useAuth();
    const { address, getChainId, signMessage } = useWallet();
    const { addLog } = useLogger();
    const { notify } = useToast();
    const [isLoggingIn, setIsLoggingIn] = useState(false);

    const processWalletLogin = useCallback(async (): Promise<WalletAuthResponse | null> => {
        if (!address || !signMessage || !getChainId) {
            addLog('processWalletLogin called without a connected wallet.', LogLevel.WARN, LogCategory.AUTH);
            return { status: WalletAuthResultStatus.ERROR, message: 'Wallet not connected.' };
        }

        setIsLoggingIn(true);
        addLog('Starting SIWE wallet login...', LogLevel.INFO, LogCategory.AUTH, { walletAddress: address });

        try {
            // 1. Get challenge from the backend
            const nonceRes = await fetch(`${API_BASE_URL}/api/auth/wallet/challenge`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ address }),
            });

            if (!nonceRes.ok) {
                const errorData = await nonceRes.json().catch(() => ({ message: 'Failed to get SIWE nonce.' }));
                addLog('Nonce request failed', LogLevel.WARN, LogCategory.AUTH, { error: errorData.message });
                return { status: WalletAuthResultStatus.ERROR, message: errorData.message || 'Could not start the login process.' };
            }
            
            const { nonce } = await nonceRes.json();
            if (!nonce) {
                addLog('Nonce response was OK but nonce was empty', LogLevel.ERROR, LogCategory.AUTH);
                return { status: WalletAuthResultStatus.ERROR, message: 'Received an invalid challenge from the server.' };
            }

            // --- STATIC SIWE MESSAGE FOR RELIABILITY ---
            const chainId = getChainId();
            const configuredOrigin = new URL(FRONTEND_URL || window.location.origin);
            const domain = configuredOrigin.host;
            const uri = configuredOrigin.origin;
            const issuedAt = new Date().toISOString();
            const statement = 'Sign in with Ethereum to the KalaKrut platform.';
            const message = `${domain} wants you to sign in with your Ethereum account:\n${address}\n\n${statement}\n\nURI: ${uri}\nVersion: 1\nChain ID: ${chainId}\nNonce: ${nonce}\nIssued At: ${issuedAt}`;

            // 3. Sign the message
            const signature = await signMessage(message);
            if (!signature) {
                addLog('Message signing was cancelled by the user.', LogLevel.INFO, LogCategory.AUTH);
                return { status: WalletAuthResultStatus.CANCELLED, message: 'Signature request was cancelled by the user.' };
            }

            // 4. Verify the signature with the backend
            const verifyRes = await fetch(`${API_BASE_URL}/api/auth/wallet/verify`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ message, signature }),
            });

            const data: WalletAuthResponse = await verifyRes.json();

            if (!verifyRes.ok) {
                addLog(`Wallet verification failed`, LogLevel.WARN, LogCategory.AUTH, { walletAddress: address, status: data.status, message: data.message });
                return data; // Return the structured error from the backend
            }

            // 5. Handle successful verification
            addLog(`Wallet login status: ${data.status}`, LogLevel.INFO, LogCategory.AUTH, { userId: data.user?.id });

            if (data.status === WalletAuthResultStatus.SUCCESS && data.user && data.token) {
                setCurrentUser(data.user);
                setToken(data.token);
                localStorage.setItem('kk_currentUser', JSON.stringify(data.user));
                setIsNewWeb3User(false);
            }

            return data;

        } catch (error) {
            const errorMessage = error instanceof Error ? error.message : 'Unknown error during wallet login';
            if (!errorMessage.includes('cancelled')) {
                addLog(`Critical error during wallet login: ${errorMessage}`, LogLevel.ERROR, LogCategory.AUTH, { walletAddress: address });
                notify('An unexpected error occurred. Please check your connection and try again.', 'error');
            }
            return { status: WalletAuthResultStatus.ERROR, message: errorMessage };
        } finally {
            setIsLoggingIn(false);
        }
    }, [address, getChainId, signMessage, addLog, notify, setCurrentUser, setToken, setIsNewWeb3User]);

    return { processWalletLogin, isLoggingIn };
};
