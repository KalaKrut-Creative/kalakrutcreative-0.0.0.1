
import { useWallet } from '@/contexts/WalletContext';
import React, { useState, useEffect, useTransition, useRef } from 'react';
import Layout from '@/components/Layout';
import Home from '@/components/Home';
import Dashboard from '@/components/Dashboard';
import { ToastProvider, useToast } from '@/contexts/ToastContext';
import { DataProvider, useData, transformRosterMemberToArtistProfile } from '@/contexts/DataContext';
import { AuthProvider, useAuth } from '@/contexts/AuthContext';
import { LogProvider, useLogger } from './contexts/LogContext';
import { SubscriptionProvider } from '@/contexts/SubscriptionContext';
import { LogLevel, LogCategory, OnboardingStatus, ApprovalStatus } from '@/types';
import SystemLogPage from '@/pages/SystemLogPage';
import { ErrorBoundary } from '@/components/ErrorBoundary';
import { API_BASE_URL } from '@/config';
import {
  UserRole,
  ModerationCase,
  ArtistProfile as IArtistProfile,
  Artist,
  OnboardingRequest,
  Lead,
  RosterMember
} from '@/types';
import {
  Bell,
  Search,
  LogOut,
  Loader2,
  UploadCloud,
  MessageSquare,
  CreditCard,
  CheckCircle,
  ShieldAlert,
  AlertTriangle,
  X,
  RefreshCw,
  ArrowLeft,
} from 'lucide-react';
import {
  MOCK_LEADERBOARD,
  MOCK_ARTIST_PROFILE,
  MOCK_ROSTER,
  MOCK_USERS_BY_ROLE,
  MOCK_MODERATION_CASES,
} from '@/mockData';
import { useNavigate, BrowserRouter as Router, Routes, Route } from 'react-router-dom';


// Statically Imported Components
import Announcements from '@/components/Announcements';
import ChatOverlay from '@/components/ChatOverlay';
import WalletHistory from '@/components/WalletHistory';
import SearchResults from '@/components/SearchResults';
import Sitemap from '@/components/Sitemap';
import SystemDiagrams from '@/components/SystemDiagrams';
import WhitePaper from '@/components/WhitePaper';
import TokenExchange from '@/components/TokenExchange';
import BookingHub from '@/components/BookingHub';
import DaoGovernance from '@/components/DaoGovernance';
import Marketplace from '@/components/Marketplace';
import ServicesHub from '@/components/ServicesHub';
import AnalyticsDashboard from '@/components/AnalyticsDashboard';
import ArtistProfile from '@/components/ArtistProfile';
import Roster from '@/components/Roster';
import JoinForm from '@/components/JoinForm';
import LeadsAndAi from '@/components/LeadsAndAi';
import AdminEmailTemplates from '@/components/AdminEmailTemplates';
import AdminSupport from '@/components/AdminSupport';
import TreasuryPage from '@/pages/TreasuryPage';
import HRDashboard from '@/components/HRDashboard';
import Forum from '@/components/Forum';
import CreativeStudio from '@/components/CreativeStudio';
import MembershipPlans from '@/components/MembershipPlans';
import MyNetwork from '@/components/MyNetwork';
import AdminReview from '@/components/AdminReview';
import ContractsDashboard from '@/components/ContractsDashboard';
import AdminPage from '@/pages/AdminPage';
import TablesPage from '@/pages/TablesPage';
import SupportRequestsPage from '@/pages/SupportRequestsPage';
import OnboardingPage from '@/pages/OnboardingPage';
import RosterAnalyticsPage from '@/pages/RosterAnalyticsPage';
import MySupportTickets from '@/components/MySupportTickets';
import HRDPage from '@/pages/HRDPage';
import PendingPage from '@/pages/Pending';
import UrgentBookingsPage from '@/pages/UrgentBookingsPage';
import ResetPasswordPage from '@/pages/ResetPasswordPage';

const PageLoader = () => (
  <div className="h-[60vh] w-full flex flex-col items-center justify-center text-kala-400">
    <div className="relative">
      <div className="w-16 h-16 border-4 border-kala-800 border-t-kala-secondary rounded-full animate-spin"></div>
      <div className="absolute inset-0 flex items-center justify-center">
        <div className="w-2 h-2 bg-kala-secondary rounded-full"></div>
      </div>
    </div>
    <p className="text-sm font-bold mt-6 tracking-widest uppercase animate-pulse">
      Loading KalaKrut Network...
    </p>
  </div>
);

const BlockedScreen: React.FC<{ onAppeal: (reason: string) => void }> = ({
  onAppeal,
}) => {
  const [appealReason, setAppealReason] = useState('');
  const [hasAppealed, setHasAppealed] = useState(false);
  const { notify } = useToast();
  const { addLog } = useLogger();

  const handleSubmit = () => {
    if (!appealReason.trim()) return;
    onAppeal(appealReason);
    setHasAppealed(true);
    notify('Appeal submitted to moderation team.', 'info');
    addLog('User submitted an appeal for account suspension.', LogLevel.WARN, LogCategory.SECURITY, { reason: appealReason });
  };

  return (
    <div className="min-h-screen bg-kala-900 flex flex-col items-center justify-center p-4 text-center">
      <div className="bg-red-900/20 p-8 rounded-full border-4 border-red-500 mb-8 animate-pulse">
        <ShieldAlert className="w-24 h-24 text-red-500" />
      </div>
      <h1 className="text-4xl font-bold text-white mb-4">Account Suspended</h1>
      <div className="max-w-xl mx-auto space-y-4 mb-8">
        <p className="text-red-200 text-lg">
          Your account has been automatically flagged and blocked for violating
          our <span className="font-bold">Zero Tolerance Policy</span> regarding
          illicit or foul content.
        </p>
        <p className="text-kala-400 text-sm">
          This block is immediate and applies to all portal features.
        </p>
      </div>
      {!hasAppealed ? (
        <div className="w-full max-w-md bg-kala-800 p-6 rounded-xl border border-kala-700">
          <h3 className="text-white font-bold mb-3 flex items-center justify-center gap-2">
            <AlertTriangle className="w-4 h-4 text-yellow-500" /> File Formal
            Appeal
          </h3>
          <textarea
            className="w-full bg-kala-900 border border-kala-600 rounded-lg p-3 text-white text-sm mb-4 outline-none focus:border-kala-secondary"
            rows={4}
            placeholder="Explain why this block was an error..."
            value={appealReason}
            onChange={(e) => setAppealReason(e.target.value)}
          />
          <button
            onClick={handleSubmit}
            disabled={!appealReason}
            className="w-full px-8 py-3 bg-kala-700 hover:bg-kala-600 text-white font-bold rounded-xl border border-kala-500 transition-colors disabled:opacity-50"
          >
            Submit Appeal to Admins
          </button>
        </div>
      ) : (
        <div className="bg-green-900/20 border border-green-500/30 p-6 rounded-xl max-w-md">
          <div className="text-green-400 font-bold text-lg mb-2 flex items-center justify-center gap-2">
            <CheckCircle className="w-5 h-5" /> Appeal Submitted
          </div>
          <p className="text-green-200 text-sm">
            Your case ID is #BL-{Math.floor(Math.random() * 1000)}. Our
            moderation team will review your request within 48-72 hours.
          </p>
        </div>
      )}
    </div>
  );
};


const AppContent: React.FC = () => {
  const { addLog } = useLogger();
  const [isPending, startTransition] = useTransition();
  const [currentView, setCurrentView] = useState('home');
  const [activeTableView, setActiveTableView] = useState(''); 
  const [isLoggingIn, setIsLoggingIn] = useState(false);
  const [showDualLogin, setShowDualLogin] = useState(false);
  const [showChat, setShowChat] = useState(false);
  const [chatRecipient, setChatRecipient] = useState(MOCK_ARTIST_PROFILE);
  const [isProfileComplete, setIsProfileComplete] = useState(true);
  const [showWalletHistory, setShowWalletHistory] = useState(false);
  const [showTokenExchange, setShowTokenExchange] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedProfile, setSelectedProfile] = useState<RosterMember | IArtistProfile>(MOCK_ARTIST_PROFILE);
  const [isUserBlocked, setIsUserBlocked] = useState(false);
  const [moderationCases, setModerationCases] = useState<ModerationCase[]>(
    MOCK_MODERATION_CASES
  );
  const [onboardingRequests, setOnboardingRequests] = useState<OnboardingRequest[]>([]);
  const [aiLeads, setAiLeads] = useState<Lead[]>([]);
  const [onboardingFilter, setOnboardingFilter] = useState<'all' | 'Lead' | 'Join Request'>('all');
  const [profileTab, setProfileTab] = useState('overview');
  const [walletLoginAttempted, setWalletLoginAttempted] = useState(false);
  const [joinRequestSubmitted, setJoinRequestSubmitted] = useState(false);
  const processedWalletAddressRef = useRef<string | null>(null);

  const { isConnected: isWalletConnected, address: walletAddress, open, disconnect } = useWallet();
  const { notify } = useToast();
  const { addUser, findUserByEmail, findUserByWallet, updateUser } =
    useData();
  const { currentUser, loading: authLoading, login, logout, connectWallet, setCurrentUser, isNewWeb3User, setIsNewWeb3User } = useAuth();

  const reactNavigate = useNavigate();

  const navigate = (view: string) => {
    addLog(`Navigating to view: ${view}`, LogLevel.INFO, LogCategory.NAVIGATION, { newView: view });
    startTransition(() => {
      const tableViews = [
        'artists', 'events', 'event-tickets', 'contracts', 'proposals', 
        'organizers', 'service-providers', 'marketplace-table', 
        'revellers', 'venues', 'sponsors', 'roster-bookings', 'dao-members', 
        'dao-proposals', 'dao-governors', 'contractfactory', 'hrds'
      ];

      if (view === 'roster_management') {
          const isAdmin = currentUser?.role === UserRole.ADMIN || currentUser?.role === UserRole.SYSTEM_ADMIN_LIVE;
          if(isAdmin) {
              setActiveTableView('roster_management');
              setCurrentView('tables');
          } else {
              addLog('Unauthorized access attempt to roster_management', LogLevel.WARN, LogCategory.SECURITY, { userId: currentUser?.id });
              setCurrentView('roster') // or redirect to a default view
          }
      } else if (view === 'leads') {
        setCurrentView('leads_and_ai');
      } else if (view === 'join_requests') {
        setOnboardingFilter('Join Request');
        setCurrentView('onboarding');
       } else if (view === 'urgent-bookings') {
        setCurrentView('urgent_bookings');
      } else if (tableViews.includes(view) || view === 'tables') {
        setActiveTableView(view);
        setCurrentView('tables');
      } else {
        setOnboardingFilter('all');
        setCurrentView(view);
      }
    });
  };
  
  useEffect(() => {
    const publicViews = ['home', 'announcements_public', 'join_request', 'pending', 'auth/reset-password'];
    
    // Extract the base path from the current window location
    const currentPath = window.location.pathname.split('/')[1] || 'home';
    
    if (!currentUser && !publicViews.includes(currentPath) && currentView !== 'join_request' && currentView !== 'pending') {
      addLog(`Public view guard: Not logged in, redirecting from "${currentView}" to home.`, LogLevel.INFO, LogCategory.NAVIGATION);
      navigate('home');
    } else if (currentUser && currentView === 'home') {
      addLog(`Public view guard: Logged in, redirecting from home to dashboard.`, LogLevel.INFO, LogCategory.NAVIGATION);
      navigate('dashboard');
    }
  }, [currentUser, currentView, addLog]);


 useEffect(() => {
    const handleWalletConnect = async () => {
        if (!isWalletConnected || !walletAddress) {
            return;
        }

        // Only proceed if a login was attempted, to avoid acting on unintended connections.
        if (!walletLoginAttempted) {
            return;
        }

        // Avoid reprocessing the same wallet address on re-renders
        if (processedWalletAddressRef.current === walletAddress) {
            return;
        }
        processedWalletAddressRef.current = walletAddress;

        setIsLoggingIn(true);
        try {
            addLog('Wallet connected, processing login...', LogLevel.INFO, LogCategory.AUTH, { walletAddress });
            const existingUser = await connectWallet(walletAddress);

            if (existingUser) {
                addLog('Existing user found, navigating to dashboard.', LogLevel.INFO, LogCategory.AUTH, { userId: existingUser.id });
                setCurrentUser(existingUser);
                setSelectedProfile(transformRosterMemberToArtistProfile(existingUser, MOCK_ARTIST_PROFILE));
                notify(`Welcome back, ${existingUser.name}!`, 'success');
                navigate('dashboard');
            } else {
                addLog('No user account for wallet, checking join request status.', LogLevel.INFO, LogCategory.ONBOARDING, { walletAddress });
                try {
                    const response = await fetch(`${API_BASE_URL}/api/join-requests/status/${walletAddress}`);
                    if (!response.ok) {
                        const errorBody = await response.text();
                        addLog('API error checking join request status', LogLevel.ERROR, LogCategory.API, { status: response.status, body: errorBody });
                        throw new Error(`API request failed with status ${response.status}`);
                    }
                    
                    const data = await response.json();

                    switch (data.status) {
                        case 'PENDING':
                            addLog('Join request is pending, navigating to pending page.', LogLevel.INFO, LogCategory.ONBOARDING);
                            navigate('pending');
                            break;
                        case 'DENIED':
                            addLog('Join request was denied, navigating to join form.', LogLevel.WARN, LogCategory.ONBOARDING);
                            notify('Your previous join request was not approved. You may submit a new one.', 'info');
                            navigate('join_request');
                            break;
                        case 'NOT_FOUND':
                        default:
                            addLog('No user or join request found, directing to join form for new user.', LogLevel.INFO, LogCategory.ONBOARDING);
                            navigate('join_request');
                            break;
                    }
                } catch (error) {
                    addLog('Failed to check join request status. Defaulting to join form.', LogLevel.ERROR, LogCategory.ONBOARDING, { error });
                    notify('Could not verify your previous application status. Please proceed with joining.', 'warn');
                    navigate('join_request'); // Fallback route
                }
            }
        } catch (error) {
            addLog('Error during wallet connection process.', LogLevel.ERROR, LogCategory.AUTH, { error });
            notify('An unexpected error occurred. Please try again.', 'error');
        } finally {
            setIsLoggingIn(false);
            setShowDualLogin(false);
            setWalletLoginAttempted(false); // Reset intent after processing.
            // A small timeout helps prevent race conditions on rapid reconnects.
            setTimeout(() => {
                processedWalletAddressRef.current = null;
            }, 1000);
        }
    };

    handleWalletConnect();
}, [isWalletConnected, walletAddress, walletLoginAttempted, connectWallet, setCurrentUser, notify, addLog, navigate]);


  
    useEffect(() => {
      const fetchOnboardingRequests = async () => {
        if (currentUser?.isMock) {
            addLog('Skipping onboarding fetch for demo user', LogLevel.INFO, LogCategory.DATA);
            return; 
        }
        addLog('Fetching onboarding requests (leads and join requests)', LogLevel.INFO, LogCategory.DATA);
        try {
          const [leadsResponse, joinRequestsResponse] = await Promise.all([
            fetch(`${API_BASE_URL}/api/leads`, { credentials: 'include' }),
            fetch(`${API_BASE_URL}/api/join-requests/admin/all`, { credentials: 'include' })
          ]);
  
          let leadsData = [];
          if (leadsResponse.ok) {
            leadsData = await leadsResponse.json();
            addLog('Successfully fetched leads data', LogLevel.INFO, LogCategory.DATA, { count: leadsData.length });
          } else {
            const errorText = await leadsResponse.text();
            addLog('Failed to fetch leads data', LogLevel.ERROR, LogCategory.API, { status: leadsResponse.status, error: errorText });
            notify('Failed to fetch leads data.', 'error');
          }
  
          let joinRequestsData = [];
          if (joinRequestsResponse.ok) {
            joinRequestsData = await joinRequestsResponse.json();
            addLog('Successfully fetched join requests data', LogLevel.INFO, LogCategory.DATA, { count: joinRequestsData.length });
          } else {
            const errorText = await joinRequestsResponse.text();
            addLog('Failed to fetch join requests data', LogLevel.ERROR, LogCategory.API, { status: joinRequestsResponse.status, error: errorText });
            notify('Failed to fetch join requests data.', 'error');
          }
  
          const transformedAiLeads = leadsData.map((lead: any) => ({
            id: lead.id,
            user: lead.user,
            userId: lead.userId,
            status: lead.status,
            createdAt: lead.createdAt,
            updatedAt: lead.updatedAt,
          }));
          setAiLeads(transformedAiLeads);
  
          const transformedOnboardingLeads: OnboardingRequest[] = leadsData.map((lead: any) => ({
            id: lead.id,
            name: lead.user.name,
            email: lead.user.email,
            type: 'Lead',
            date: new Date(lead.createdAt),
            status: lead.status,
            role: lead.user.role,
            location: lead.user.location,
            bio: lead.user.bio
        }));
  
          const transformedJoinRequests: OnboardingRequest[] = joinRequestsData.map((req: any) => ({
              id: req.id,
              name: req.name,
              email: req.email,
              type: 'Join Request',
              date: new Date(req.createdAt),
              status: req.status,
              role: req.role,
              location: req.location,
              bio: req.bio
          }));
  
          setOnboardingRequests([...transformedOnboardingLeads, ...transformedJoinRequests]);
        } catch (error) {
          addLog('Network error fetching onboarding requests', LogLevel.ERROR, LogCategory.API, { error });
          notify('A network error occurred while fetching onboarding data.', 'error');
        }
      };
  
      if (currentUser && (currentUser.role === UserRole.ADMIN || currentUser.role === UserRole.SYSTEM_ADMIN_LIVE)) {
        fetchOnboardingRequests();
      }
    }, [currentUser, notify, addLog]);

  const handleLogin = async (
    role: UserRole | null,
    method: 'web2' | 'web3',
    credentials?: any
  ) => {
    addLog(`Login attempt: role=${role}, method=${method}`, LogLevel.INFO, LogCategory.AUTH);
    if (method === 'web3') {
        if (isWalletConnected) {
            await disconnect();
            setCurrentUser(null);
        }
        setIsNewWeb3User(false);
        addLog('Initiating Web3 login for existing user', LogLevel.INFO, LogCategory.AUTH);
        setWalletLoginAttempted(true);
        setShowDualLogin(true);
        open();
        return;
    }

    setIsLoggingIn(true);

    if (credentials?.isDemo) {
        login(role!, 'web2', { isDemo: true });
        setIsLoggingIn(false);
        return;
    }

    let userToLogin: RosterMember | null = null;

    if (method === 'web3') {
      if (!walletAddress) {
        addLog('Web3 login failed: wallet address not available', LogLevel.WARN, LogCategory.AUTH);
        notify('Wallet is connected but address is not available. Please try reconnecting.', 'error');
        setIsLoggingIn(false);
        return;
      }
      
      userToLogin = findUserByWallet(walletAddress) || null;
      
    } else { // web2 login
      if (
        credentials?.email === 'bhoominpandya@gmail.com' &&
        credentials?.password === 'Creatkala!2'
      ) {
        addLog(`Bypassing live login for test role: ${role}`, LogLevel.INFO, LogCategory.AUTH);
        notify(`Bypassing live login for test role: ${role}`, 'info');
        userToLogin = MOCK_USERS_BY_ROLE[role!] as RosterMember;
      } else {
        try {
          const response = await fetch(`${API_BASE_URL}/api/login`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(credentials),
            credentials: 'include',
          });
          const data = await response.json();
          if (!response.ok) {
            addLog('Web2 login failed: invalid credentials or server error', LogLevel.WARN, LogCategory.AUTH, { email: credentials.email, message: data.message });
            notify(data.message || 'Login failed.', 'error');
            setIsLoggingIn(false);
            return;
          }
          userToLogin = data.user;
        } catch (error) {
          addLog('Web2 login failed: network error', LogLevel.ERROR, LogCategory.AUTH, { error });
          notify('Login request failed. Is the server running?', 'error');
          setIsLoggingIn(false);
          return;
        }
      }
    }

    if (!userToLogin) {
      addLog('Login failed: user not found', LogLevel.WARN, LogCategory.AUTH, { method, identifier: method === 'web3' ? walletAddress : credentials.email });
      if (method === 'web3') {
        notify('Wallet connected, but no user found for this address. Please register.', 'info');
        navigate('join_request');
      } else {
        notify('User not found. Please register to join.', 'info');
        navigate('join_request');
      }
      setIsLoggingIn(false);
      return;
    }
    
    const finalUser = {
        ...userToLogin,
        assets: userToLogin.assets || {
            ips: [], contents: [], events: [], products: [], services: [], equipment: [], instruments: [], tickets: []
        }
    };

    addLog('Login successful', LogLevel.SUCCESS, LogCategory.AUTH, { userId: finalUser.id, name: finalUser.name, role: finalUser.role });
    setCurrentUser(finalUser);
    setSelectedProfile(transformRosterMemberToArtistProfile(finalUser, MOCK_ARTIST_PROFILE));
    setIsUserBlocked(false);

    // This navigation will be handled by the useEffect watching `currentUser`
    // startTransition(() => {
    //   setCurrentView('dashboard');
    // });

    notify(`Welcome back, ${finalUser.name}!`, 'info');
    setIsLoggingIn(false);
  };

  const addLead = (artist: Artist): Promise<boolean> => {
    return new Promise((resolve) => {
      setAiLeads((prevLeads) => {
        if (prevLeads.some((lead) => lead.id === artist.id)) {
          addLog('Add lead skipped: already exists', LogLevel.INFO, LogCategory.LEAD_MANAGEMENT, { artistId: artist.id, artistName: artist.name });
          notify(`${artist.name} is already in your leads list.`, 'info');
          resolve(false);
          return prevLeads;
        }

        const newAiLead: Lead = {
          id: artist.id,
          user: null,
          userId: artist.id,
          status: 'New',
          createdAt: new Date(),
          updatedAt: new Date(),
        };

        addLog('Added new lead', LogLevel.SUCCESS, LogLevel.LEAD_MANAGEMENT, { leadId: newAiLead.id, name: artist.name });

        setOnboardingRequests((prevOnboarding) => {
            const newOnboardingRequest: OnboardingRequest = {
                id: artist.id,
                user: {id: artist.id, name: artist.name, role: UserRole.ARTIST},
                userId: artist.id,
                status: OnboardingStatus.PENDING,
                submittedAt: new Date(),
            };
            if (prevOnboarding.some(r => r.id === newOnboardingRequest.id)) {
                return prevOnboarding;
            }
            return [newOnboardingRequest, ...prevOnboarding];
        });

        notify(`Successfully added ${artist.name} as a new lead.`, 'success');
        resolve(true);
        return [newAiLead, ...prevLeads];
      });
    });
  };

  const handleOnboardingStatusChange = async (id: string, newStatus: ApprovalStatus) => {
    const request = onboardingRequests.find(r => r.id === id);
    if (!request) return;

    addLog(`Updating onboarding status for request ${id} to ${newStatus}`, LogLevel.INFO, LogCategory.ONBOARDING, { requestId: id, newStatus });

    let url = '';
    let options: RequestInit = { method: 'POST', credentials: 'include' }; 

    if (request.type === 'Lead') {
      url = `${API_BASE_URL}/api/leads/${id}`;
      options = {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: newStatus.toUpperCase() }),
        credentials: 'include',
      };
    } else { // Join Request
      const action = newStatus === 'Approved' ? 'approve' : 'deny';
      url = `${API_BASE_URL}/api/join-requests/admin/${action}/${id}`;
    }

    try {
      const response = await fetch(url, options);
      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || `Failed to update status to ${newStatus}`);
      }

      setOnboardingRequests(currentRequests =>
        currentRequests.map(req =>
          req.id === id ? { ...req, status: newStatus === ApprovalStatus.APPROVED ? OnboardingStatus.APPROVED : OnboardingStatus.REJECTED } : req
        )
      );
      addLog(`Onboarding status updated successfully for request ${id}`, LogLevel.SUCCESS, LogCategory.ONBOARDING, { requestId: id, newStatus });
      notify(`Request ${id} has been ${newStatus.toLowerCase()}.`, 'success');
    } catch (error) {
        let message = 'An unknown error occurred.';
        if (error instanceof Error) {
            message = error.message;
        }
        addLog('Error updating onboarding status', LogLevel.ERROR, LogCategory.ONBOARDING, { requestId: id, error: message });
        notify(message, 'error');
        console.error(error);
    }
  };

  const handleOnboardingDelete = async (id: string, type: 'Lead' | 'Join Request') => {
    addLog(`Attempting to delete onboarding item ${id} of type ${type}`, LogLevel.INFO, LogCategory.ONBOARDING, { id, type });

    if (!currentUser || (currentUser.role !== UserRole.ADMIN && currentUser.role !== UserRole.SYSTEM_ADMIN_LIVE)) {
      addLog('Unauthorized attempt to delete onboarding item', LogLevel.WARN, LogCategory.SECURITY);
      notify('You are not authorized to perform this action.', 'error');
      return;
    }

    const url = type === 'Lead'
      ? `${API_BASE_URL}/api/leads/${id}`
      : `${API_BASE_URL}/api/join-requests/admin/${id}`;

    try {
      const response = await fetch(url, {
        method: 'DELETE',
        credentials: 'include',
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || `Failed to delete ${type}`);
      }

      setOnboardingRequests(currentRequests =>
        currentRequests.filter(req => req.id !== id)
      );
      addLog(`Successfully deleted onboarding item ${id}`, LogLevel.SUCCESS, LogCategory.ONBOARDING, { id, type });
      notify(`${type} with ID ${id} has been deleted.`, 'success');
    } catch (error) {
      let message = 'An unknown error occurred.';
      if (error instanceof Error) {
        message = error.message;
      }
      addLog(`Error deleting onboarding item ${id}`, LogLevel.ERROR, LogCategory.ONBOARDING, { id, type, error: message });
      notify(message, 'error');
      console.error(error);
    }
  };


  const handleBlockUser = () => {
    if (!currentUser) return;
    addLog('User blocked due to policy violation', LogLevel.CRITICAL, LogCategory.SECURITY, { userId: currentUser.id, userName: currentUser.name });
    setIsUserBlocked(true);
    setShowChat(false);
    const newCase: ModerationCase = {
      id: `MOD-${Date.now()}`,
      userId: currentUser.id,
      userName: currentUser.name || '',
      userRole: currentUser.role,
      violationType: 'Automated Flag (Zero Tolerance)',
      contentSnippet: 'User content triggered global moderation filter.',
      status: 'Blocked',
      timestamp: new Date().toLocaleString(),
    };
    setModerationCases((prev) => [newCase, ...prev]);
    notify('Account suspended due to policy violation.', 'error');
  };

  const handleAppeal = (reason: string) => {
    if (!currentUser) return;
    addLog('User appeal submitted', LogLevel.WARN, LogCategory.SECURITY, { userId: currentUser.id, reason });
    setModerationCases((prev) =>
      prev.map((c) =>
        c.userId === currentUser.id && c.status === 'Blocked'
          ? { ...c, status: 'Appeal Pending', appealReason: reason }
          : c
      )
    );
  };

  const handleAdminDecision = (
    caseId: string,
    decision: 'Unblock' | 'Reject'
  ) => {
    addLog('Admin moderation decision', LogLevel.WARN, LogCategory.SECURITY, { caseId, decision });
    setModerationCases((prev) =>
      prev.map((c) => {
        if (c.id === caseId) {
          const newStatus =
            decision === 'Unblock'
              ? 'Resolved - Unblocked'
              : 'Resolved - Ban Upheld';
          if (decision === 'Unblock' && c.userId === currentUser?.id) {
            setIsUserBlocked(false);
          }
          return { ...c, status: newStatus };
        }
        return c;
      })
    );
    notify(`Case ${caseId} updated: ${decision}`, 'success');
  };

  const handleSearch = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter' && searchQuery.trim()) {
      addLog('Performing search', LogLevel.INFO, LogCategory.GENERAL, { query: searchQuery });
      navigate('search_results');
    }
  };

  const handleOpenChat = () => {
    if ('name' in selectedProfile) {
        addLog('Opening chat', LogLevel.INFO, LogCategory.GENERAL, { recipientName: selectedProfile.name });
        setChatRecipient(selectedProfile as IArtistProfile);
        setShowChat(true);
    }
  };

  const handleLogout = () => {
    addLog('User logging out', LogLevel.INFO, LogCategory.AUTH, { userId: currentUser?.id });
    setCurrentUser(null);
    setSelectedProfile(MOCK_ARTIST_PROFILE);
    navigate('home');
    setIsUserBlocked(false);
    notify('Logged out successfully.', 'info');
  };

  const handleViewProfile = (id: string) => {
    const member = MOCK_ROSTER.find((m) => m.id === id);
    if (member) {
      addLog('Viewing user profile', LogLevel.INFO, LogCategory.NAVIGATION, { profileId: id });
      setSelectedProfile(transformRosterMemberToArtistProfile(member, MOCK_ARTIST_PROFILE));
      setProfileTab('overview');
      navigate('profile');
    }
  };

  const handleUpdateUserProfile = (updates: Partial<IArtistProfile>) => {
    if (!currentUser) return;
    
    addLog('Updating user profile', LogLevel.INFO, LogCategory.PROFILE, { userId: currentUser.id, updates });
    const updatedRosterMember: RosterMember = {
        ...currentUser,
        ...updates,
    };

    setCurrentUser(updatedRosterMember);
    updateUser(updatedRosterMember);
    
    if (selectedProfile.id === currentUser.id) {
      setSelectedProfile(transformRosterMemberToArtistProfile(updatedRosterMember, MOCK_ARTIST_PROFILE));
    }
  };

  const UserWidget = () => {
    if (!currentUser) return null;
    return (
      <div className="flex flex-col md:flex-row items-end md:items-center justify-between mb-8 gap-4">
        <div className="text-white">
          <h1 className="text-2xl font-bold">
            Welcome back, {currentUser.name}
          </h1>
          <p className="text-kala-400 text-sm">
            Role: {currentUser.role} &bull; {currentUser.location}
          </p>
        </div>
        <div className="flex items-center gap-4">
          <div className="relative hidden lg:block">
            <Search className="absolute left-3 top-2.5 w-4 h-4 text-kala-500" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              onKeyDown={handleSearch}
              placeholder="Search portal..."
              className="bg-kala-800 border border-kala-700 rounded-full pl-10 pr-4 py-2 text-sm text-white focus:ring-1 focus:ring-kala-secondary outline-none w-48 transition-all focus:w-64"
            />
          </div>
          {!isWalletConnected ? (
            <button
              onClick={open}
              disabled={isLoggingIn}
              className="text-xs bg-kala-secondary text-kala-900 px-3 py-1.5 rounded font-bold hover:bg-cyan-400 transition-colors flex items-center gap-2"
            >
              {isLoggingIn ? (
                <Loader2 className="w-3 h-3 animate-spin" />
              ) : (
                'Connect Wallet'
              )}
            </button>
          ) : null}
          <button className="relative p-2 text-kala-400 hover:text-white transition-colors">
            <Bell className="w-5 h-5" />
            <span className="absolute top-1.5 right-2 w-2 h-2 bg-red-500 rounded-full"></span>
          </button>
          <div className="flex items-center gap-3 pl-4 border-l border-kala-700">
            <div className="text-right hidden sm:block">
              {isWalletConnected ? (
                <div className="flex items-center gap-3">
                  <div>
                    <div className="text-sm font-bold text-white text-right font-mono tracking-tighter">
                      {walletAddress}
                    </div>
                  </div>
                  <button
                    onClick={() => setShowTokenExchange(true)}
                    className="p-2 bg-kala-800 hover:bg-kala-700 rounded-full border border-kala-600 text-kala-secondary transition-colors"
                    title="Swap Tokens"
                  >
                    <RefreshCw className="w-4 h-4" />
                  </button>
                </div>
              ) : (
                <></>
              )}
            </div>
            <div
              onClick={() => {
                setSelectedProfile(transformRosterMemberToArtistProfile(currentUser, MOCK_ARTIST_PROFILE));
                setProfileTab('overview');
                navigate('profile');
              }}
              className="w-10 h-10 rounded-full bg-gradient-to-br from-kala-secondary to-purple-600 p-0.5 cursor-pointer hover:scale-105 transition-transform ml-2"
              title="View My Profile"
            >
              <img
                src={currentUser.avatar}
                alt="Me"
                className="w-full h-full rounded-full border-2 border-kala-900 object-cover"
              />
            </div>
            <button
              onClick={handleLogout}
              className="text-kala-500 hover:text-red-400 transition-colors ml-2"
              title="Log Out"
            >
              <LogOut className="w-5 h-5" />
            </button>
          </div>
        </div>
      </div>
    );
  };

  const renderAppContent = () => {
    return (
      <div
        className={
          isPending
            ? 'opacity-70 transition-opacity pointer-events-none'
            : 'opacity-100 transition-opacity'
        }
      >
        {(() => {
            switch (currentView) {
              case 'search_results':
                return (
                  <SearchResults query={searchQuery} onNavigate={navigate} />
                );
              case 'sitemap':
                return <Sitemap onNavigate={navigate} />;
              case 'system_log':
                return <SystemLogPage currentUser={currentUser} />;
              case 'system_docs':
                return (currentUser?.role === UserRole.ADMIN || currentUser?.role === UserRole.SYSTEM_ADMIN_LIVE) ? (
                  <SystemDiagrams />
                ) : (
                  <div className="text-red-400 bg-kala-800 p-8 rounded-xl text-center">
                    Access Denied
                  </div>
                );
              case 'whitepaper':
                return <WhitePaper />;
              case 'booking':
                return (
                  <BookingHub
                    onBlockUser={handleBlockUser}
                    onOpenExchange={() => setShowTokenExchange(true)}
                    currentUserId={currentUser?.id}
                  />
                );
              case 'governance':
                return (
                  <DaoGovernance
                    currentUserRole={currentUser?.role || UserRole.GUEST}
                    onOpenExchange={() => setShowTokenExchange(true)}
                    currentUserId={currentUser?.id}
                  />
                );
              case 'marketplace':
                return (
                  <Marketplace
                    onBlockUser={handleBlockUser}
                    onChat={(seller) => {
                        if('name' in selectedProfile){
                            setChatRecipient({
                                ...MOCK_ARTIST_PROFILE,
                                name: seller.name,
                                avatar: seller.avatar,
                            });
                            setShowChat(true);
                        }
                    }}
                    currentUserRole={currentUser?.role || UserRole.GUEST}
                    currentUserId={currentUser.id}
                  />
                );
              case 'services':
                return (
                  <ServicesHub
                    userRole={currentUser?.role || UserRole.GUEST}
                    onNavigateToLeads={() => {
                      setSelectedProfile(transformRosterMemberToArtistProfile(currentUser, MOCK_ARTIST_PROFILE));
                      setProfileTab('leads');
                      navigate('profile');
                    }}
                    onBlockUser={handleBlockUser}
                  />
                );
                case 'roster':
                  return <Roster onNavigate={navigate} onViewProfile={handleViewProfile} currentUserId={currentUser?.id} />;
              case 'roster_analytics':
                return <RosterAnalyticsPage onNavigate={navigate} />;
              case 'forum':
                return <Forum onBlockUser={handleBlockUser} currentUserRole={currentUser?.role || UserRole.GUEST} currentUserId={currentUser.id} />;
              case 'studio':
                return <CreativeStudio onBack={() => {}} onBlockUser={handleBlockUser} />;
              case 'admin_email_templates':
                return (currentUser?.role === UserRole.ADMIN || currentUser?.role === UserRole.SYSTEM_ADMIN_LIVE) ? (
                  <AdminEmailTemplates isDemoMode={false} />
                ) : (
                  <div>Access Denied</div>
                );
              case 'admin_review':
                return (currentUser?.role === UserRole.ADMIN || currentUser?.role === UserRole.SYSTEM_ADMIN_LIVE) ? (
                  <AdminReview requests={onboardingRequests} onStatusChange={handleOnboardingStatusChange} />
                ) : (
                  <div>Access Denied</div>
                );
              case 'contracts':
                return <ErrorBoundary><ContractsDashboard /></ErrorBoundary>;
              case 'membership':
                return <MembershipPlans currentUser={currentUser} />;
              case 'my_network':
                return <MyNetwork currentUser={currentUser} />;
              case 'onboarding':
                return (currentUser.role === UserRole.ADMIN || currentUser.role === UserRole.SYSTEM_ADMIN_LIVE) ? (
                  <OnboardingPage 
                    requests={onboardingRequests} 
                    onStatusChange={handleOnboardingStatusChange}
                    onDelete={handleOnboardingDelete}
                    initialFilter={onboardingFilter}
                    currentUserRole={currentUser.role}
                  />
                ) : (
                  <div>Access Denied</div>
                );
              case 'leads_and_ai':
                return <LeadsAndAi leads={aiLeads} addLead={addLead} />;
              case 'admin_support':
              case 'support-requests':
                return (currentUser.role === UserRole.ADMIN || currentUser.role === UserRole.SYSTEM_ADMIN_LIVE) ? (
                  <SupportRequestsPage onNavigate={navigate} />
                ) : (
                  <MySupportTickets />
                );
              case 'my-support-tickets':
                return <MySupportTickets />;
              case 'treasury':
                return (currentUser.role === UserRole.ADMIN ||
                  currentUser.role === UserRole.DAO_GOVERNOR ||
                  currentUser.role === UserRole.SYSTEM_ADMIN_LIVE) ? (
                  <TreasuryPage />
                ) : (
                  <div>Access Denied</div>
                );
             case 'hrd':
                return (currentUser.role === UserRole.ADMIN ||
                  currentUser.role === UserRole.DAO_GOVERNOR ||
                  currentUser.role === UserRole.SYSTEM_ADMIN_LIVE) ? (
                  <HRDashboard onNavigate={navigate} />
                ) : (
                  <div>Access Denied</div>
                );
              case 'admin':
                return (currentUser.role === UserRole.ADMIN || currentUser.role === UserRole.SYSTEM_ADMIN_LIVE) ? (
                  <AdminPage onNavigate={navigate} />
                ) : (
                  <div>Access Denied</div>
                );
              case 'tables':
                 if (activeTableView === 'hrds') {
                    return (currentUser.role === UserRole.ADMIN || currentUser.role === UserRole.SYSTEM_ADMIN_LIVE) ? (
                      <HRDPage onNavigate={navigate} />
                    ) : (
                      <div>Access Denied</div>
                    );
                  }
                return <TablesPage activeView={activeTableView} onNavigate={navigate} currentUserRole={currentUser.role} currentUserId={currentUser.id} />;
              case 'urgent_bookings':
                return <UrgentBookingsPage onNavigate={navigate} />;
              case 'profile':
                return (
                  <ArtistProfile
                    artist={selectedProfile as IArtistProfile}
                    onChat={handleOpenChat}
                    onBook={() => navigate('booking')}
                    isOwnProfile={selectedProfile.id === currentUser.id}
                    isBlocked={isUserBlocked}
                    onUpdateProfile={handleUpdateUserProfile}
                    initialTab={profileTab}
                  />
                );
              case 'analytics':
                return (currentUser.role === UserRole.ADMIN || currentUser.role === UserRole.SYSTEM_ADMIN_LIVE) ? (
                  <AnalyticsDashboard />
                ) : (
                  <div>Access Denied</div>
                );
              case 'announcements_internal':
                return <Announcements onBack={() => navigate('dashboard')} />;
              case 'pending':
                return <PendingPage />;
              case 'dashboard':
              default:
                return <Dashboard user={transformRosterMemberToArtistProfile(currentUser, MOCK_ARTIST_PROFILE)} onNavigate={navigate} />;
            }
          })()}
      </div>
    );
  };

  if (authLoading) {
    return <PageLoader />;
  }

  if (isUserBlocked) {
    return <BlockedScreen onAppeal={handleAppeal} />;
  }
  
  if (showDualLogin) {
    return (
      <div className="fixed inset-0 bg-kala-900 bg-opacity-80 flex items-center justify-center z-50">
        <div className="bg-kala-800 p-8 rounded-lg text-center">
          <h2 className="text-xl font-bold text-white mb-4">Connecting Wallet...</h2>
          <p className="text-kala-400 mb-6">Please approve the connection in your wallet.</p>
          <Loader2 className="w-8 h-8 text-kala-secondary animate-spin mx-auto" />
          <button 
            onClick={() => {
                setShowDualLogin(false);
                setIsLoggingIn(false);
                setWalletLoginAttempted(false);
            }}
            className="mt-6 px-4 py-2 bg-kala-700 text-white rounded-lg hover:bg-kala-600"
           >
             Cancel
           </button>
        </div>
      </div>
    );
  }

  if (!currentUser) {
    if (joinRequestSubmitted) {
      return (
        <div className="min-h-screen bg-kala-900 flex flex-col items-center justify-center p-4 text-center">
          <div className="bg-green-900/20 p-8 rounded-full border-4 border-green-500 mb-8">
            <CheckCircle className="w-24 h-24 text-green-500" />
          </div>
          <h1 className="text-4xl font-bold text-white mb-4">Application Submitted!</h1>
          <p className="text-green-200 text-lg max-w-xl mx-auto">
            Thank you for your interest in joining KalaKrut. Your application is now under review by our admin team. You will be notified via email once a decision has been made.
          </p>
          <button
            onClick={() => {
              setJoinRequestSubmitted(false);
              setIsNewWeb3User(false);
              navigate('home');
            }}
            className="mt-8 px-8 py-3 bg-kala-700 hover:bg-kala-600 text-white font-bold rounded-xl border border-kala-500 transition-colors"
          >
            Back to Home
          </button>
        </div>
      );
    }
    if (currentView === 'announcements_public') {
      return (
          <Announcements onBack={() => navigate('home')} />
      );
    }
    if (currentView === 'join_request') {
      return (
        <div className="min-h-screen bg-kala-900 overflow-y-auto">
          <div className="max-w-4xl mx-auto px-6 py-8">
            <button
              onClick={() => {
                setIsNewWeb3User(false);
                navigate('home');
              }}
              className="flex items-center gap-2 text-kala-400 hover:text-white mb-6 transition-colors"
            >
              <ArrowLeft className="w-4 h-4" /> Back to Home
            </button>
              <JoinForm
                onComplete={() => {
                  setJoinRequestSubmitted(true);
                  notify('Your request has been submitted!', 'success');
                }}
                onBlockUser={handleBlockUser}
              />
          </div>
        </div>
      );
    }
    return (
      <Home
        onLogin={handleLogin}
        onViewNews={() => navigate('announcements_public')}
        onJoin={() => {
          setIsNewWeb3User(true);
          navigate('join_request');
        }}
      />
    );
  }

  return (
    <Layout
      currentView={currentView}
      userRole={currentUser?.role || UserRole.GUEST}
      onNavigate={navigate}
      onLogout={handleLogout}
    >
      {showChat && (
        <ChatOverlay
          recipientName={chatRecipient.name || ''}
          recipientAvatar={chatRecipient.avatar || ''}
          onClose={() => setShowChat(false)}
          onNavigateToBooking={() => {
            setShowChat(false);
            navigate('/booking');
          }}
          onBlockUser={handleBlockUser}
        />
      )}
      {showTokenExchange && (
        <TokenExchange onClose={() => setShowTokenExchange(false)} />
      )}
      {currentView !== 'dashboard' && <UserWidget />}
      {renderAppContent()}
    </Layout>
  );
};

const App: React.FC = () => {

  return (
    <Router>
      <ErrorBoundary>
        <ToastProvider>
          <DataProvider>
            <AuthProvider>
              <LogProvider>
                <SubscriptionProvider>
                  <Routes>
                    <Route path="/auth/reset-password" element={<ResetPasswordPage />} />
                    <Route path="*" element={<AppContent />} />
                  </Routes>
                </SubscriptionProvider>
              </LogProvider>
            </AuthProvider>
          </DataProvider>
        </ToastProvider>
      </ErrorBoundary>
    </Router>
  );
};

export default App;
