import React, {
  createContext,
  useContext,
  useState,
  useEffect,
  ReactNode,
} from 'react';
import {
  RosterMember,
  MarketplaceItem,
  Proposal,
  ArtistProfile,
  UserRole,
  Artist,
  Notification,
  ApprovalStatus,
  ProposalStatus,
  SupportTicket,
} from '../types';
import {
  MOCK_ROSTER,
  MOCK_MARKETPLACE_ITEMS,
  MOCK_PROPOSALS,
  MOCK_SUPPORT_TICKETS,
} from '../mockData';
import { useLogger } from './LogContext';
import { LogLevel, LogCategory } from '@/types/logs';
import { API_BASE_URL } from '@/config';

export interface DataContextType {
  users: RosterMember[];
  marketItems: MarketplaceItem[];
  proposals: Proposal[];
  leads: ArtistProfile[];
  notifications: Notification[];
  supportTickets: SupportTicket[];
  addUser: (user: ArtistProfile) => void;
  updateUser: (user: Partial<RosterMember>) => Promise<void>;
  addMarketItem: (item: MarketplaceItem) => void;
  addProposal: (proposal: Proposal) => void;
  addLead: (artist: Artist) => boolean;
  updateLeadStatus: (leadId: string, status: ArtistProfile['leadStatus']) => void;
  removeLead: (leadId: string) => void;
  addNotification: (notification: Omit<Notification, 'id' | 'timestamp' | 'read'>) => void;
  markNotificationsAsRead: (userId: string) => void;
  purgeMockData: () => void;
  isDemoMode: boolean;
  setDemoMode: (isDemo: boolean) => void;
  demoModeAvailable: boolean;
  setDemoModeAvailable: (available: boolean) => void;
  stats: {
    totalMembers: number;
    activeGigs: number;
    totalTransactions: string;
  };
  // Auth & User Lookup
  findUserByEmail: (email: string) => RosterMember | undefined;
  findUserByWallet: (address: string) => RosterMember | undefined;
  getUserById: (id: string) => RosterMember | undefined;
}

export const DataContext = createContext<DataContextType | undefined>(
  undefined
);

export const useData = () => {
  const context = useContext(DataContext);
  if (context === undefined) {
    throw new Error('useData must be used within a DataProvider');
  }
  return context;
};

export const transformRosterMemberToArtistProfile = (
  rosterMember: RosterMember,
  fallbackProfile: ArtistProfile
): ArtistProfile => {
  if (!rosterMember) {
      return fallbackProfile; 
  }
  return {
    ...fallbackProfile,
    id: rosterMember.id,
    name: rosterMember.name,
    role: rosterMember.role,
    avatar: rosterMember.avatar,
    location: rosterMember.location,
    verified: rosterMember.verified,
    walletAddress: rosterMember.walletAddress,
    email: rosterMember.email || rosterMember.subscriberOnly?.email || '',
    paypalEmail: rosterMember.paypalEmail || '',
    bio: `A member of the KalaKrut community since ${new Date().getFullYear()}`,
    description: `A member of the KalaKrut community since ${new Date().getFullYear()}`,
    coverImage: `https://picsum.photos/seed/${rosterMember.id}/1200/400`,
    genres: fallbackProfile.genres,
    pressKit: fallbackProfile.pressKit,
    stats: fallbackProfile.stats,
    xp: fallbackProfile.xp,
    level: fallbackProfile.level,
    leadStatus: 'Converted',
    status: ApprovalStatus.APPROVED
  };
};

const tagMocks = <T extends object>(data: T[]): (T & { isMock: boolean })[] =>
  data.map((item) => ({ ...item, isMock: true }));

const SYSTEM_ADMIN: RosterMember = {
  id: 'sys_admin_live',
  name: 'System Admin (Live)',
  role: UserRole.SYSTEM_ADMIN_LIVE,
  avatar:
    'https://ui-avatars.com/api/?name=System+Admin&background=0D8ABC&color=fff',
  location: 'Server Room',
  verified: true,
  rating: 5.0,
  assets: { ips: [], contents: [], events: [], products: [], services: [], equipment: [], instruments: [], tickets: [] },
  subscriberOnly: { email: 'admin@kalakrut.io', phone: 'N/A', agentContact: 'System' },
  isMock: false,
  status: ApprovalStatus.APPROVED,
};

const SUPER_ADMIN: RosterMember = {
  id: 'super_admin_bhoomin',
  name: 'Super Admin',
  role: UserRole.ADMIN,
  avatar:
    'https://ui-avatars.com/api/?name=Super+Admin&background=8b5cf6&color=fff',
  location: 'Global HQ',
  verified: true,
  rating: 5.0,
  assets: { ips: [], contents: [], events: [], products: [], services: [], equipment: [], instruments: [], tickets: [] },
  subscriberOnly: { email: 'bhoominpandya@gmail.com', phone: '+1 (555) 000-SUPER', agentContact: 'Direct' },
  isMock: false,
  password: 'Creatkala!2',
  walletAddress: '0x82255198336C1c9c82f7Fbe89bb9706A78A71783',
  status: ApprovalStatus.APPROVED,
};

export const DataProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const { addLog } = useLogger();
  const [allUsers, setAllUsers] = useState<RosterMember[]>([]);
  const [allLeads, setAllLeads] = useState<ArtistProfile[]>([]);
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [allMarketItems, setAllMarketItems] = useState<MarketplaceItem[]>([]);
  const [allProposals, setAllProposals] = useState<Proposal[]>([]);
  const [supportTickets, setSupportTickets] = useState<SupportTicket[]>([]);
  const [isDemoMode, setIsDemoMode] = useState(true);
  const [demoModeAvailable, setDemoModeAvailable] = useState(() => {
    const saved = localStorage.getItem('kk_demo_available');
    return saved !== null ? JSON.parse(saved) : true;
  });

  useEffect(() => {
    // HYBRID MODE: Always start with mock data, then fetch and merge live data.
    // This ensures the app is populated, and then real users are added/updated.
    addLog('DataProvider: Initializing in hybrid mode.', LogLevel.INFO, LogCategory.SYSTEM);

    // 1. Initialize ALL data from mocks or localStorage (the original logic)
    setAllUsers([...tagMocks(MOCK_ROSTER), SYSTEM_ADMIN, SUPER_ADMIN]);
    setAllMarketItems(tagMocks(MOCK_MARKETPLACE_ITEMS));
    setAllProposals(tagMocks(MOCK_PROPOSALS));
    setSupportTickets(MOCK_SUPPORT_TICKETS);

    const savedLeads = localStorage.getItem('kk_leads');
    if (savedLeads) setAllLeads(JSON.parse(savedLeads));
    const savedNotifications = localStorage.getItem('kk_notifications');
    if (savedNotifications) setNotifications(JSON.parse(savedNotifications));
    const savedUsers = localStorage.getItem('kk_users');
    if (savedUsers) setAllUsers(JSON.parse(savedUsers));
    const savedMarketItems = localStorage.getItem('kk_market');
    if (savedMarketItems) setAllMarketItems(JSON.parse(savedMarketItems));
    const savedProposals = localStorage.getItem('kk_proposals');
    if (savedProposals) setAllProposals(JSON.parse(savedProposals));
    const savedSupportTickets = localStorage.getItem('kk_support_tickets');
    if (savedSupportTickets) setSupportTickets(JSON.parse(savedSupportTickets));

    // 2. Fetch and merge REAL users into the state.
    const fetchAndMergeRealUsers = async () => {
      try {
        addLog('Fetching live users to merge with mocks...', LogLevel.INFO, LogCategory.DATA);
        const usersResponse = await fetch('/api/users');
        if (!usersResponse.ok) throw new Error(`Server responded with ${usersResponse.status}`);
        const realUsers: RosterMember[] = await usersResponse.json();
        
        setAllUsers(prevUsers => {
          const userMap = new Map(prevUsers.map(u => [u.id, u]));
          realUsers.forEach(realUser => {
            userMap.set(realUser.id, { ...userMap.get(realUser.id), ...realUser, isMock: false });
          });
          const mergedUsers = Array.from(userMap.values());
          addLog(`Merged ${realUsers.length} live users. Total users: ${mergedUsers.length}`, LogLevel.INFO, LogCategory.DATA);
          return mergedUsers;
        });
      } catch (error) {
        addLog('Could not fetch/merge live users. Roster will only show initial data.', LogLevel.WARN, LogCategory.DATA, { error: error instanceof Error ? error.message : String(error) });
      }
    };
    fetchAndMergeRealUsers();

    // 3. If in full Live Mode, fetch all other data types (original logic)
    if (!isDemoMode) {
      addLog('Operating in Live Mode: Fetching all other live data types...', LogLevel.INFO, LogCategory.SYSTEM);
      const fetchOtherLiveData = async () => {
        // NOTE: User fetching is already handled. This is for other data.
        // Fetch Leads
        try {
          addLog('Fetching leads...', LogLevel.INFO, LogCategory.DATA);
          const leadsResponse = await fetch('/api/leads');
          if (!leadsResponse.ok) throw new Error(`Server responded with ${leadsResponse.status}`);
          const leadsData = await leadsResponse.json();
          setAllLeads(leadsData);
          addLog('Leads fetched successfully', LogLevel.INFO, LogCategory.DATA, { leadCount: leadsData.length });
        } catch (error) {
          addLog('Error fetching leads from server', LogLevel.ERROR, LogCategory.DATA, { error: error instanceof Error ? error.message : String(error) });
        }

        // Fetch Market Items
        try {
          addLog('Fetching market items...', LogLevel.INFO, LogCategory.DATA);
          const marketResponse = await fetch('/api/market');
          if (!marketResponse.ok) throw new Error(`Server responded with ${marketResponse.status}`);
          const marketData = await marketResponse.json();
          setAllMarketItems(marketData);
          addLog('Market items fetched successfully', LogLevel.INFO, LogCategory.DATA, { itemCount: marketData.length });
        } catch (error) {
          addLog('Error fetching market items. Falling back to mock data.', LogLevel.WARN, LogCategory.DATA, { error: error instanceof Error ? error.message : String(error) });
        }

        // Fetch Proposals
        try {
          addLog('Fetching proposals...', LogLevel.INFO, LogCategory.DATA);
          const proposalsResponse = await fetch('/api/proposals');
          if (!proposalsResponse.ok) throw new Error(`Server responded with ${proposalsResponse.status}`);
          const proposalsData = await proposalsResponse.json();
          setAllProposals(proposalsData);
          addLog('Proposals fetched successfully', LogLevel.INFO, LogCategory.DATA, { proposalCount: proposalsData.length });
        } catch (error) {
          addLog('Error fetching proposals. Falling back to mock data.', LogLevel.WARN, LogCategory.DATA, { error: error instanceof Error ? error.message : String(error) });
        }

        // Fetch Support Tickets
        try {
          addLog('Fetching support tickets...', LogLevel.INFO, LogCategory.DATA);
          const supportResponse = await fetch('/api/support');
          if (!supportResponse.ok) throw new Error(`Server responded with ${supportResponse.status}`);
          const supportData = await supportResponse.json();
          setSupportTickets(supportData);
          addLog('Support tickets fetched successfully', LogLevel.INFO, LogCategory.DATA, { ticketCount: supportData.length });
        } catch (error) {
          addLog('Error fetching support tickets. Falling back to mock data.', LogLevel.WARN, LogCategory.DATA, { error: error instanceof Error ? error.message : String(error) });
        }
      };
      fetchOtherLiveData();
    }
  }, [isDemoMode, addLog]);

  // ALL LOCALSTORAGE PERSISTENCE LOGIC IS PRESERVED
  useEffect(() => { 
    if(isDemoMode) {
      localStorage.setItem('kk_users', JSON.stringify(allUsers)); 
    }
  }, [allUsers, isDemoMode]);
  
  useEffect(() => { 
    if(isDemoMode) {
      localStorage.setItem('kk_leads', JSON.stringify(allLeads)); 
    }
  }, [allLeads, isDemoMode]);

  useEffect(() => { 
    if(isDemoMode) {
      localStorage.setItem('kk_notifications', JSON.stringify(notifications)); 
    }
  }, [notifications, isDemoMode]);

  useEffect(() => { 
    if(isDemoMode) {
      localStorage.setItem('kk_market', JSON.stringify(allMarketItems)); 
    }
  }, [allMarketItems, isDemoMode]);

  useEffect(() => { 
    if(isDemoMode) {
      localStorage.setItem('kk_proposals', JSON.stringify(allProposals)); 
    }
  }, [allProposals, isDemoMode]);

  useEffect(() => { 
    if(isDemoMode) {
      localStorage.setItem('kk_support_tickets', JSON.stringify(supportTickets)); 
    }
  }, [supportTickets, isDemoMode]);

  useEffect(() => {
    localStorage.setItem('kk_demo_available', JSON.stringify(demoModeAvailable));
    if (!demoModeAvailable) setIsDemoMode(false);
  }, [demoModeAvailable]);

  const addUser = (profile: ArtistProfile) => {
    const newRosterMember: RosterMember = {
      id: profile.id,
      name: profile.name,
      role: profile.role,
      avatar: profile.avatar || 'https://picsum.photos/seed/new_user/200',
      location: profile.location,
      verified: false,
      rating: 0,
      walletAddress: profile.walletAddress,
      assets: { ips: [], contents: [], events: [], products: [], services: [], equipment: [], instruments: [], tickets: [] },
      subscriberOnly: { email: profile.email || 'hidden', phone: 'Hidden', agentContact: 'Direct' },
      isMock: false,
      password: profile.password,
      status: ApprovalStatus.APPROVED, // Changed from PENDING to APPROVED
    };
    setAllUsers((prev) => [newRosterMember, ...prev.filter((p) => p.id !== newRosterMember.id)]);
  };

  const updateUser = async (updates: Partial<RosterMember>) => {
    if (!updates.id) {
      addLog('updateUser call failed: update data must include a user ID.', LogLevel.ERROR, LogCategory.DATA);
      return;
    }
    // Optimistically update the UI state first
    setAllUsers((prev) => prev.map((user) => (user.id === updates.id ? { ...user, ...updates } : user)));

    // Then, send the update to the backend API
    try {
      addLog(`Sending profile update for user ${updates.id} to backend.`, LogLevel.INFO, LogCategory.API, { updates });
      const response = await fetch(`${API_BASE_URL}/api/users/${updates.id}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(updates),
        credentials: 'include',
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.message || 'Failed to save profile to the server.');
      }

      const updatedUserFromServer = await response.json();
      
      // Sync the state with the final, confirmed data from the server
      setAllUsers((prev) => prev.map((user) => (user.id === updatedUserFromServer.id ? { ...user, ...updatedUserFromServer } : user)));
      addLog(`Successfully saved and synced profile for user ${updates.id}.`, LogLevel.SUCCESS, LogCategory.API);

    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'An unknown network error occurred.';
      addLog(`Failed to update user ${updates.id} on the backend.`, LogLevel.ERROR, LogCategory.API, { error: errorMessage });
      // NOTE: Here you might want to add logic to revert the optimistic update or notify the user.
      // For now, we just log the error.
    }
  };
  
  const addNotification = (notification: Omit<Notification, 'id' | 'timestamp' | 'read'>) => {
    const newNotification: Notification = {
      ...notification,
      id: `notif-${Date.now()}`,
      timestamp: new Date().toISOString(),
      read: false,
    };
    setNotifications(prev => [newNotification, ...prev]);
  };

  const markNotificationsAsRead = (userId: string) => {
    setNotifications(prev => prev.map(n => (n.userId === userId ? { ...n, read: true } : n)));
  };

  const addMarketItem = (item: MarketplaceItem) => {
    setAllMarketItems((prev) => [{ ...item, isMock: false }, ...prev]);
  };

  const addProposal = (proposal: Proposal) => {
    setAllProposals((prev) => [proposal, ...prev]);
  };

  const addLead = (artist: Artist): boolean => {
    let wasAdded = false;
    setAllLeads((prev) => {
      if (prev.some((l) => l.id === artist.id)) {
        wasAdded = false;
        return prev;
      }
      const newLead: ArtistProfile = {
        id: artist.id,
        name: artist.name,
        bio: artist.bio,
        description: artist.bio,
        email: '',
        location: '',
        status: ApprovalStatus.PENDING,
        leadStatus: 'New',
        role: UserRole.ARTIST,
        avatar: 'https://ui-avatars.com/api/?name=' + artist.name.replace(/ /g, '+'),
        coverImage: '',
        genres: [],
        verified: false,
        pressKit: { photos: [], topTracks: [], techRiderUrl: '', socials: [] },
        stats: { gigsCompleted: 0, activeGigs: 0, rating: 0, responseTime: 'N/A' },
        xp: 0,
        level: 1,
      };
      wasAdded = true;
      return [newLead, ...prev];
    });
    return wasAdded;
  };
  
  const updateLeadStatus = (leadId: string, status: ArtistProfile['leadStatus']) => {
    setAllLeads(prev => prev.map(lead => lead.id === leadId ? { ...lead, leadStatus: status } : lead));
  };

  const removeLead = (leadId: string) => {
    setAllLeads(prev => prev.filter(lead => lead.id !== leadId));
  };

  const purgeMockData = () => {
    if (window.confirm("WARNING: This will delete all 'Working Example' data. This action cannot be undone. Are you sure?")) {
      addLog('Purging mock data', LogLevel.WARN, LogCategory.SYSTEM);
      setAllUsers((prev) => prev.filter((u) => !u.isMock));
      setAllMarketItems((prev) => prev.filter((i) => !i.isMock));
      setAllProposals((prev) => prev.filter((p) => !p.isMock));
    }
  };

  const findUserByEmail = (email: string) => allUsers.find((u) => u.email?.toLowerCase() === email.toLowerCase() || u.subscriberOnly?.email?.toLowerCase() === email.toLowerCase());
  const findUserByWallet = (address: string) => allUsers.find((u) => u.walletAddress?.toLowerCase() === address.toLowerCase());
  const getUserById = (id: string) => allUsers.find((u) => u.id === id);

  // This now correctly shows all APPROVED users, both real and mock.
  const visibleUsers = allUsers.filter(u => u.status === ApprovalStatus.APPROVED);
  
  const visibleProposals = isDemoMode ? allProposals : allProposals.filter((p) => !p.isMock);
  
  const visibleMarket = allMarketItems.map(item => {
    const seller = getUserById(item.sellerId);
    return {
      ...item,
      title: item.title, // Keep original title
      seller: seller ? {
        name: seller.name,
        avatar: seller.avatar,
        verified: seller.verified,
      } : {
        name: "Unknown Seller",
        avatar: "",
        verified: false,
      }
    };
  });

  const stats = {
    totalMembers: visibleUsers.length,
    activeGigs: visibleProposals.filter((p) => p.status === ProposalStatus.ACTIVE).length,
    totalTransactions: isDemoMode ? (12 + visibleUsers.filter((u) => !u.isMock).length).toString() : '0',
  };

  return (
    <DataContext.Provider
      value={{
        users: visibleUsers,
        marketItems: visibleMarket,
        proposals: visibleProposals,
        leads: allLeads,
        notifications,
        supportTickets,
        addUser,
        updateUser,
        addMarketItem,
        addProposal,
        addLead,
        updateLeadStatus,
        removeLead,
        addNotification,
        markNotificationsAsRead,
        purgeMockData,
        isDemoMode,
        setDemoMode: setIsDemoMode,
        demoModeAvailable,
        setDemoModeAvailable,
        stats,
        findUserByEmail,
        findUserByWallet,
        getUserById,
      }}
    >
      {children}
    </DataContext.Provider>
  );
};
