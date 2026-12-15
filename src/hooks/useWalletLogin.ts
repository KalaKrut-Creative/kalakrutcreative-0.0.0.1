import { useCallback, useState } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { useWallet } from '../contexts/WalletContext';
import { useLogger } from '../contexts/LogContext';
import { useToast } from '../contexts/ToastContext';
import { LogLevel, LogCategory } from '../types/logs';
import { API_BASE_URL } from '@/config';
import { WalletAuthResponse, WalletAuthResultStatus } from '@/types';

// Per AGENTS.md, the SIWE message MUST be bound to the canonical URL of the deployed application.
// Using a dynamic origin (like window.location.origin) will cause signature verification to fail
// because the server-side validator does not know about the redirect path (/dashboard).
const PERSISTENT_WEB_APP_URL = 'https://kalakrutcreativekg1-3047-4bbf8.web.app';

export const useWalletLogin = () => {
    const { logout } = useAuth();
    const { address, getChainId, signMessage, disconnect } = useWallet();
    const { addLog } = useLogger();
    const { notify } = useToast();
    const [isLoggingIn, setIsLoggingIn] = useState(false);

    const processWalletLogin = useCallback(async (): Promise<WalletAuthResponse | null> => {
        if (!address || !signMessage || !getChainId) {
            addLog('processWalletLogin called without a connected wallet.', LogLevel.WARN, LogCategory.AUTH);
            return null;
        }

        setIsLoggingIn(true);
        addLog('Starting SIWE wallet login...', LogLevel.INFO, LogCategory.AUTH, { walletAddress: address });

        try {
            // 1. Get challenge from the backend
            const nonceRes = await fetch(`${API_BASE_URL}/api/auth/wallet/challenge`);
            if (!nonceRes.ok) throw new Error('Failed to get SIWE nonce.');
            const { nonce } = await nonceRes.json();
            if (!nonce) throw new Error('Nonce was empty.');

            const chainId = getChainId();
            
            // 2. Bind the SIWE message to the CANONICAL origin, not the dynamic one.
            const url = new URL(PERSISTENT_WEB_APP_URL);
            const domain = url.hostname;
            const uri = url.origin;
            const issuedAt = new Date().toISOString();
            const statement = 'Sign in with Ethereum to the KalaKrut platform.';
            const message = `${domain} wants you to sign in with your Ethereum account:\n${address}\n\n${statement}\n\nURI: ${uri}\nVersion: 1\nChain ID: ${chainId}\nNonce: ${nonce}\nIssued At: ${issuedAt}`;

            // 3. Sign the message
            const signature = await signMessage(message);
            if (!signature) {
                addLog('Message signing was cancelled by the user.', LogLevel.INFO, LogCategory.AUTH);
                await logout(false);
                await disconnect();
                return null;
            }

            // 4. Verify the signature with the backend
            const verifyRes = await fetch(`${API_BASE_URL}/api/auth/wallet/verify`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ message, signature }),
            });

            const data = await verifyRes.json();

            if (
                !verifyRes.ok &&
                data.status !== WalletAuthResultStatus.USER_NOT_FOUND &&
                data.status !== WalletAuthResultStatus.JOIN_REQUEST_DENIED &&
                data.status !== WalletAuthResultStatus.USER_SUSPENDED
            ) {
                throw new Error(data.message || 'SIWE verification failed.');
            }

            if (!Object.values(WalletAuthResultStatus).includes(data.status)) {
                throw new Error(data.message || 'The wallet login response was invalid.');
            }

            if (
                data.status === WalletAuthResultStatus.USER_PENDING_PASSWORD &&
                (!data.user || !data.passwordSetupToken)
            ) {
                throw new Error('The password setup response was incomplete.');
            }

            if (
                data.status === WalletAuthResultStatus.SUCCESS &&
                (!data.user || !data.token)
            ) {
                throw new Error('The wallet login response was incomplete.');
            }

            return data as WalletAuthResponse;

        } catch (error) {
            const errorMessage = error instanceof Error ? error.message : 'Unknown error during wallet login';
            if (!errorMessage.includes('cancelled')) {
                addLog(`Error during wallet login: ${errorMessage}`, LogLevel.ERROR, LogCategory.AUTH, { walletAddress: address });
                notify('An unexpected error occurred during login. Please try again.', 'error');
            }
            
            await logout(false);
            await disconnect();

            return null; 
        } finally {
            setIsLoggingIn(false);
        }
    }, [address, getChainId, signMessage, disconnect, addLog, notify, logout]);

    return { processWalletLogin, isLoggingIn };
};
