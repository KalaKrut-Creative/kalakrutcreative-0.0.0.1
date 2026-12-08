import { useCallback, useState } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { useWallet } from '../contexts/WalletContext';
import { useLogger } from '../contexts/LogContext';
import { useToast } from '../contexts/ToastContext';
import { LogLevel, LogCategory } from '../types/logs';
import { API_BASE_URL } from '@/config';
import { UserStatus, OnboardingStatus } from '@/types';

export const useWalletLogin = () => {
    const { setToken, setCurrentUser, setIsNewWeb3User, logout } = useAuth();
    const { address, getChainId, signMessage, disconnect } = useWallet();
    const { addLog } = useLogger();
    const { notify } = useToast();
    const [isLoggingIn, setIsLoggingIn] = useState(false);

    const processWalletLogin = useCallback(async () => {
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
            
            // 2. Create SIWE message, using the required absolute domain from .env
            const frontendUrl = import.meta.env.VITE_FRONTEND_URL;
            if (!frontendUrl) {
                throw new Error("VITE_FRONTEND_URL is not defined in .env file.");
            }
            const url = new URL(frontendUrl);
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

            if (!verifyRes.ok) {
                // New user flow
                if (verifyRes.status === 404) {
                    addLog('New wallet user detected.', LogLevel.INFO, LogCategory.AUTH, { walletAddress: address });
                    setIsNewWeb3User(true);
                    return '/join_request';
                }
                // Suspended user flow
                if (data.status === UserStatus.SUSPENDED) {
                     addLog('Login attempt by a suspended user.', LogLevel.WARN, LogCategory.AUTH, { walletAddress: address });
                     notify('Your account has been suspended. Contact support for more info.', 'error');
                     await logout(false);
                     await disconnect();
                     return '/';
                }
                throw new Error(data.message || 'SIWE verification failed.');
            }
            
            // 5. Handle successful verification
            const { user, token: apiToken, joinRequest } = data;

            // Handle join request status for pending users
            if (joinRequest) {
                if (joinRequest.status === OnboardingStatus.PENDING) {
                    addLog('Login for user with pending join request.', LogLevel.INFO, LogCategory.AUTH, { userId: user.id });
                    setCurrentUser(user);
                    return '/pending';
                }
                if (joinRequest.status === OnboardingStatus.REJECTED) {
                    addLog('Login attempt by a user with a rejected join request.', LogLevel.WARN, LogCategory.AUTH, { walletAddress: address });
                    notify('Your application to join was denied. Contact support for more info.', 'error');
                    await logout(false);
                    await disconnect();
                    return '/';
                }
            }

            // Handle user status for existing users
            if (user.status === UserStatus.ACTIVE) {
                addLog('SIWE login successful for active user.', LogLevel.SUCCESS, LogCategory.AUTH, { userId: user.id });
                setCurrentUser(user);
                setToken(apiToken);
                localStorage.setItem('kk_currentUser', JSON.stringify(user));
                setIsNewWeb3User(false);
                return '/dashboard';
            }

            if (user.status === UserStatus.PENDING_PASSWORD_SETUP) {
                addLog('User needs to set a password.', LogLevel.INFO, LogCategory.AUTH, { userId: user.id });
                setCurrentUser(user);
                return '/auth/set-password';
            }

            // Default fallback for any other status
            notify('Your account is not in a recognizable state. Please contact support.', 'warn');
            await logout(false);
            await disconnect();
            return '/';

        } catch (error) {
            const errorMessage = error instanceof Error ? error.message : 'Unknown error during wallet login';
            if (!errorMessage.includes('cancelled')) {
                addLog(`Error during wallet login: ${errorMessage}`, LogLevel.ERROR, LogCategory.AUTH, { walletAddress: address });
                notify('An unexpected error occurred during login. Please try again.', 'error');
            }
            
            // 6. Perform full teardown on ANY failure
            await logout(false);
            await disconnect();

            return null; 
        } finally {
            setIsLoggingIn(false);
        }
    }, [address, getChainId, signMessage, disconnect, addLog, notify, logout, setCurrentUser, setToken, setIsNewWeb3User]);

    return { processWalletLogin, isLoggingIn };
};
