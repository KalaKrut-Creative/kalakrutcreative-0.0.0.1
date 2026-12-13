import React, {
  createContext,
  useContext,
  useState,
  useEffect,
  ReactNode,
  useCallback,
} from 'react';
import { useToast } from '../contexts/ToastContext';
import { RosterMember, UserRole, ArtistProfile } from '../types';
import { API_BASE_URL } from '@/config';
import { useData } from './DataContext';
import { loggingService } from '@/services/loggingService';
import { LogLevel, LogCategory } from '@/types/logs';

// Helper for safe storage
const createSafeStorage = () => {
  try {
    window.localStorage.setItem('__test', '1');
    window.localStorage.removeItem('__test');
    return window.localStorage;
  } catch {
    console.warn('localStorage is not available. Using in-memory storage.');
    const inMemoryStore: { [key: string]: string } = {};
    return {
      getItem: (key: string) => inMemoryStore[key] || null,
      setItem: (key: string, value: string) => { inMemoryStore[key] = value; },
      removeItem: (key: string) => { delete inMemoryStore[key]; },
      clear: () => { Object.keys(inMemoryStore).forEach(key => delete inMemoryStore[key]); }
    };
  }
};

const safeStorage = createSafeStorage();

interface AuthContextType {
  currentUser: RosterMember | null;
  token: string | null;
  setToken: (token: string | null) => void;
  loading: boolean;
  walletConnecting: boolean;
  isNewWeb3User: boolean;
  setIsNewWeb3User: (isNew: boolean) => void;
  login: (
    role: UserRole,
    method: 'web2' | 'web3',
    credentials?: { email: string; password: string }
  ) => Promise<void>;
  logout: (shouldReload?: boolean) => void;
  handleLoginFailure: () => void; // New function for cleanup
  signup: (profile: ArtistProfile) => Promise<void>;
  setCurrentUser: (user: RosterMember | null) => void;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

interface AuthProviderProps {
  children: ReactNode;
}

export const AuthProvider: React.FC<AuthProviderProps> = ({ children }) => {
  const [currentUser, setCurrentUser] = useState<RosterMember | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [walletConnecting, setWalletConnecting] = useState(false);
  const [isNewWeb3User, setIsNewWeb3User] = useState(false);
  const { notify } = useToast();
  const { findUserByEmail, addUser } = useData();
  // Internal state to manage the initial session restoration
  const [isRestoring, setIsRestoring] = useState(true);

  const handleSetToken = useCallback((newToken: string | null) => {
    setToken(newToken);
    if (newToken) {
      safeStorage.setItem('kk_token', newToken);
    } else {
      safeStorage.removeItem('kk_token');
    }
  }, []);

  const handleLoginFailure = useCallback(() => {
    loggingService.log('Handling login failure: clearing user and token.', LogLevel.INFO, LogCategory.AUTH);
    setCurrentUser(null);
    handleSetToken(null);
    safeStorage.removeItem('kk_currentUser');
  }, [handleSetToken]);

  const logout = useCallback(async (shouldReload = true) => {
    loggingService.log('Initiating user logout', LogLevel.INFO, LogCategory.AUTH, { shouldReload });

    setCurrentUser(null);
    handleSetToken(null);
    
    safeStorage.clear();
    window.sessionStorage.clear();
    
    if ('serviceWorker' in navigator) {
        try {
            const registrations = await navigator.serviceWorker.getRegistrations();
            for (const registration of registrations) {
                await registration.unregister();
            }
        } catch (error) {
            loggingService.log('Service Worker unregistration failed.', LogLevel.ERROR, LogCategory.AUTH, { error });
        }
    }

    if (shouldReload) {
        notify('You have been securely logged out.', 'success');
        window.location.href = '/';
    }
  }, [notify, handleSetToken]);

  // This hook runs ONCE on app load to start the session restoration process.
  useEffect(() => {
    setIsRestoring(true);
    try {
      const storedToken = safeStorage.getItem('kk_token');
      const storedUser = safeStorage.getItem('kk_currentUser');

      if (storedUser && storedToken) {
        const user: RosterMember = JSON.parse(storedUser);
        // Schedule the state updates
        setCurrentUser(user);
        handleSetToken(storedToken);
        loggingService.log('Restored user session from storage', LogLevel.INFO, LogCategory.AUTH, { userId: user.id });
      } else {
        // If no session, explicitly set to null and finish restoring
        setCurrentUser(null);
        handleSetToken(null);
      }
    } catch (error) {
      loggingService.log('Could not restore session, clearing storage.', LogLevel.WARN, LogCategory.AUTH, { error });
      setCurrentUser(null);
      handleSetToken(null);
    } finally {
      // This signals that the initial attempt to load from storage is done.
      setIsRestoring(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [handleSetToken]);

  // DEFINITIVE FIX: This new useEffect hook ensures `loading` is only set to `false`
  // AFTER the user state has been successfully updated from the initial restoration.
  useEffect(() => {
    if (!isRestoring) {
      setLoading(false);
    }
  }, [isRestoring, currentUser, token]);

  /* 
  // Deprecated: This logic is incorrect and has been replaced by the SIWE flow in the useWalletLogin hook.
  const connectWallet = useCallback(async (walletAddress: string): Promise<RosterMember | null> => {
    if (!walletAddress) return null;

    loggingService.log('connectWallet called', LogLevel.INFO, LogCategory.AUTH, { walletAddress });
    setWalletConnecting(true);
    try {
      const response = await fetch(`${API_BASE_URL}/api/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ walletAddress }),
        credentials: 'include',
      });

      const data = await response.json();
      loggingService.log('Login API response', LogLevel.INFO, LogCategory.AUTH, { status: response.status, data });

      if (response.ok) {
        const { user, token: apiToken } = data;
        setCurrentUser(user);
        handleSetToken(apiToken);
        safeStorage.setItem('kk_currentUser', JSON.stringify(user));
        notify(`Welcome back, ${user.name}!`, 'success');
        setIsNewWeb3User(false);
        return user;
      } else if (response.status === 404) {
        setCurrentUser(null);
        handleSetToken(null);
        safeStorage.removeItem('kk_currentUser');
        notify(data.message || 'Please complete your registration.', 'info');
        setIsNewWeb3User(true);
      } else {
        throw new Error(data.message || 'An error occurred during login.');
      }
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'A network error occurred.';
      notify(errorMessage, 'error');
      setCurrentUser(null);
      handleSetToken(null);
      safeStorage.removeItem('kk_currentUser');
    } finally {
      setWalletConnecting(false);
    }
    return null;
  }, [notify, handleSetToken]);
  */

  const login = useCallback(
    async (role: UserRole, method: 'web2' | 'web3', credentials?: { email: string; password: string }) => {
      if (method === 'web3') {
        return;
      }

      if (!credentials) {
        notify('Credentials required for this login method.', 'error');
        return;
      }
      
      setLoading(true);
      try {
        const { email, password } = credentials;
        
        const response = await fetch(`${API_BASE_URL}/api/auth/login`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ email: email.trim(), password, role }),
        });

        const contentType = response.headers.get('content-type') || '';
        if (!contentType.includes('application/json')) {
            throw new Error(`Authentication API returned a non-JSON response (HTTP ${response.status}). Check VITE_API_BASE_URL and the backend route.`);
        }
        const data = await response.json();
        if (!response.ok) throw new Error(data.error || data.message || `Login failed (HTTP ${response.status}).`);
        const { user, token: apiToken } = data;
        if (!user || !apiToken) throw new Error('Authentication response is missing the user or token.');
        if (user.role?.toUpperCase() !== role.toUpperCase()) throw new Error('The selected login role does not match your registered account role.');

        setCurrentUser(user);
        handleSetToken(apiToken);
        safeStorage.setItem('kk_currentUser', JSON.stringify(user));

        notify(`Welcome back, ${user.name}!`, 'success');
        loggingService.log('User logged in via web2', LogLevel.INFO, LogCategory.AUTH, { email: user.email });

        window.location.href = '/dashboard';

      } catch (error) {
        const errorMessage = error instanceof Error ? error.message : 'An unexpected login error occurred.';
        console.error('[WEB2 LOGIN] Authentication failed:', error);
        loggingService.log('Email/password login failed', LogLevel.ERROR, LogCategory.AUTH, { error: errorMessage });
        notify(errorMessage, 'error');
        // Preserve any existing authenticated session after a failed login attempt.
      } finally {
        setLoading(false);
      }
    },
    [notify, handleSetToken]
  );

  const signup = useCallback(
    async (profile: ArtistProfile) => {
      if (findUserByEmail(profile.email)) {
        notify('Registration Failed: An account with this email already exists.', 'error');
        return;
      }
      await addUser(profile);
      const newUser = findUserByEmail(profile.email);
      if (newUser) {
        setCurrentUser(newUser);
        handleSetToken(null); // A new signup does not grant a token
        safeStorage.setItem('kk_currentUser', JSON.stringify(newUser));
        notify(`Account created for ${newUser.name}! Please complete your profile.`, 'success');
      } else {
        notify('Error creating account.', 'error');
      }
    },
    [findUserByEmail, addUser, notify, handleSetToken]
  );

  const value = { 
    currentUser, 
    token,
    setToken: handleSetToken,
    loading,
    walletConnecting,
    login, 
    logout, 
    handleLoginFailure, 
    signup, 
    setCurrentUser, 
    isNewWeb3User, 
    setIsNewWeb3User 
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};
