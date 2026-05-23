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
  const inMemoryStore: { [key: string]: string } = {};
  try {
    window.localStorage.setItem('__test', '1');
    window.localStorage.removeItem('__test');
    return window.localStorage;
  } catch {
    console.warn('localStorage is not available. Using in-memory storage.');
    return {
      getItem: (key: string) => inMemoryStore[key] || null,
      setItem: (key: string, value: string) => { inMemoryStore[key] = value; },
      removeItem: (key: string) => { delete inMemoryStore[key]; },
      clear: () => { for (const key in inMemoryStore) delete inMemoryStore[key]; }
    };
  }
};

const safeStorage = createSafeStorage();

interface AuthContextType {
  currentUser: RosterMember | null;
  loading: boolean;
  walletConnecting: boolean;
  isNewWeb3User: boolean;
  setIsNewWeb3User: (isNew: boolean) => void;
  login: (
    role: UserRole,
    method: 'web2' | 'web3',
    credentials?: { email: string; password: string }
  ) => Promise<void>;
  logout: () => void;
  signup: (profile: ArtistProfile) => Promise<void>;
  setCurrentUser: (user: RosterMember | null) => void;
  connectWallet: (walletAddress: string) => Promise<RosterMember | null>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

interface AuthProviderProps {
  children: ReactNode;
}

export const AuthProvider: React.FC<AuthProviderProps> = ({ children }) => {
  const [currentUser, setCurrentUser] = useState<RosterMember | null>(null);
  const [loading, setLoading] = useState(true);
  const [walletConnecting, setWalletConnecting] = useState(false);
  const [isNewWeb3User, setIsNewWeb3User] = useState(false);
  const { notify } = useToast();
  const { findUserByEmail, addUser } = useData();

  useEffect(() => {
    try {
      const storedUser = safeStorage.getItem('kk_currentUser');
      if (storedUser) {
        const user: RosterMember = JSON.parse(storedUser);
        setCurrentUser(user);
        loggingService.log('Restored user from storage', LogLevel.INFO, LogCategory.AUTH, user);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  const connectWallet = useCallback(async (walletAddress: string): Promise<RosterMember | null> => {
    if (!walletAddress) return null;

    loggingService.log('connectWallet called', LogLevel.INFO, LogCategory.AUTH, { walletAddress });
    setWalletConnecting(true);
    let user: RosterMember | null = null;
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
        user = data.user;
        setCurrentUser(user);
        safeStorage.setItem('kk_currentUser', JSON.stringify(user));
        notify(`Welcome back, ${user.name}!`, 'success');
        setIsNewWeb3User(false);
      } else if (response.status === 404) {
        setCurrentUser(null);
        safeStorage.removeItem('kk_currentUser');
        notify(data.message || 'Please complete your registration.', 'info');
        setIsNewWeb3User(true);
        loggingService.log('New web3 user detected', LogLevel.INFO, LogCategory.AUTH);
      } else {
        throw new Error(data.message || 'An error occurred during login.');
      }
    } catch (error) {
      console.error('Web3 login error:', error);
      const errorMessage = error instanceof Error ? error.message : 'A network error occurred.';
      notify(errorMessage, 'error');
      loggingService.log('Web3 login error', LogLevel.ERROR, LogCategory.AUTH, { errorMessage });
      setCurrentUser(null);
      safeStorage.removeItem('kk_currentUser');
    } finally {
      setWalletConnecting(false);
    }
    return user;
  }, [notify]);

  const login = useCallback(
    async (role: UserRole, method: 'web2' | 'web3', credentials?: { email: string; password: string }) => {
      if (method === 'web3') {
        // Wallet connection is handled by the App.tsx useEffect which calls connectWallet
        return;
      }

      if (!credentials) {
        notify('Credentials required for this login method.', 'error');
        return;
      }
      
      setLoading(true);
      try {
        const { email, password } = credentials;
        const existingUser = findUserByEmail(email);

        if (existingUser) {
          if (existingUser.password === password) {
            if (existingUser.role !== role) {
              notify(`Role Mismatch: Your account is a ${existingUser.role}, not a ${role}.`,'error');
              loggingService.log('Login role mismatch', LogLevel.WARN, LogCategory.AUTH, { email, requestedRole: role, actualRole: existingUser.role });
            } else {
              setCurrentUser(existingUser);
              safeStorage.setItem('kk_currentUser', JSON.stringify(existingUser));
              notify(`Welcome back, ${existingUser.name}!`, 'success');
              loggingService.log('User logged in', LogLevel.INFO, LogCategory.AUTH, { email });
            }
          } else {
            notify('Invalid Credentials: The password you entered is incorrect.','error');
            loggingService.log('Invalid password attempt', LogLevel.WARN, LogCategory.AUTH, { email });
          }
        } else {
          notify('New User? Creating Account... You will be guided through onboarding.','info');
          const newProfile: ArtistProfile = {
            id: `user_${Date.now()}`,
            name: email.split('@')[0],
            email,
            password,
            role,
            avatar: '', 
            xp: 0, 
            level: 1, 
            coverImage: '', 
            bio: '', 
            description: '', // Added description property
            location: '', 
            genres: [], 
            verified: false, 
            pressKit: { photos: [], topTracks: [], techRiderUrl: '', socials: [] }, 
            stats: { gigsCompleted: 0, activeGigs: 0, rating: 0, responseTime: 'N/A' },
            onboardingComplete: false,
          };
          await addUser(newProfile);
          const newUser = findUserByEmail(email);
          if (newUser) {
            setCurrentUser(newUser);
            safeStorage.setItem('kk_currentUser', JSON.stringify(newUser));
            notify(`Account created for ${newUser.name}!`, 'success');
            loggingService.log('New user account created', LogLevel.INFO, LogCategory.AUTH, { email });
          } else {
            notify('Error creating account. Please try again.', 'error');
            loggingService.log('Account creation failed', LogLevel.ERROR, LogCategory.AUTH, { email });
          }
        }
      } finally {
        setLoading(false);
      }
    },
    [findUserByEmail, addUser, notify]
  );

  const signup = useCallback(
    async (profile: ArtistProfile) => {
      if (findUserByEmail(profile.email)) {
        notify('Registration Failed: An account with this email already exists.', 'error');
        loggingService.log('Signup failed: email exists', LogLevel.WARN, LogCategory.AUTH, { email: profile.email });
        return;
      }
      await addUser(profile);
      const newUser = findUserByEmail(profile.email);
      if (newUser) {
        setCurrentUser(newUser);
        safeStorage.setItem('kk_currentUser', JSON.stringify(newUser));
        notify(`Account created for ${newUser.name}! Please complete your profile.`, 'success');
        loggingService.log('User signed up successfully', LogLevel.INFO, LogCategory.AUTH, { email: profile.email });
      } else {
        notify('Error creating account.', 'error');
        loggingService.log('Signup failed after add', LogLevel.ERROR, LogCategory.AUTH, { email: profile.email });
      }
    },
    [findUserByEmail, addUser, notify]
  );

  const logout = useCallback(() => {
    loggingService.log('User logged out', LogLevel.INFO, LogCategory.AUTH, { userId: currentUser?.id });
    setCurrentUser(null);
    safeStorage.removeItem('kk_currentUser');
    notify('You have been logged out.', 'success');
  }, [notify, currentUser]);

  const value = { 
    currentUser, 
    loading,
    walletConnecting,
    login, 
    logout, 
    signup, 
    setCurrentUser, 
    connectWallet, 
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
