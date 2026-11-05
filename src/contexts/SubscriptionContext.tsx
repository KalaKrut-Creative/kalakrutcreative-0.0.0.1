import React, { createContext, useState, useContext, ReactNode, useEffect, useCallback } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { API_BASE_URL } from '@/config';
import { useLogger } from '@/contexts/LogContext';
import { LogLevel, LogCategory } from '@/types/logs';

interface SubscriptionContextType {
  isSubscribed: boolean;
  isLoading: boolean;
  activateSubscription: () => Promise<void>;
  fetchSubscriptionStatus: () => Promise<void>;
}

const SubscriptionContext = createContext<SubscriptionContextType | undefined>(undefined);

export const SubscriptionProvider: React.FC<{children: ReactNode}> = ({ children }) => {
  const [isSubscribed, setIsSubscribed] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const { currentUser, token } = useAuth();
  const { addLog } = useLogger();

  const fetchSubscriptionStatus = useCallback(async () => {
    if (!currentUser || !token) {
      addLog('Skipping subscription fetch: User or token not ready.', LogLevel.DEBUG, LogCategory.SUBSCRIPTION);
      setIsSubscribed(false);
      setIsLoading(false);
      return;
    }

    setIsLoading(true);
    try {
      const response = await fetch(`${API_BASE_URL}/api/roster-subscription/status`, {
        headers: {
          'Authorization': `Bearer ${token}`,
        },
        credentials: 'include',
      });

      if (response.ok) {
        const { isSubscribed: subscribedStatus } = await response.json();
        setIsSubscribed(subscribedStatus);
        addLog(`Subscription status for user ${currentUser.id}: ${subscribedStatus}`, LogLevel.INFO, LogCategory.SUBSCRIPTION);
      } else {
        const errorData = await response.json().catch(() => ({})); // Catch if response is not JSON
        addLog(`Failed to fetch subscription status. Status: ${response.status}`, LogLevel.WARN, LogCategory.SUBSCRIPTION, { error: errorData });
        setIsSubscribed(false);
      }
    } catch (error) {
      addLog('An exception occurred while fetching subscription status', LogLevel.ERROR, LogCategory.SUBSCRIPTION, { error });
      setIsSubscribed(false);
    } finally {
      setIsLoading(false);
    }
  }, [currentUser, token, addLog]);

  useEffect(() => {
    // DEFINITIVE FIX: Do not attempt to fetch status until the auth context is fully loaded.
    // This prevents the race condition where the token is not yet available.
    if (currentUser && token) {
      fetchSubscriptionStatus();
    }
  }, [currentUser, token, fetchSubscriptionStatus]);

  const activateSubscription = async () => {
    if (!currentUser) {
        addLog('Cannot activate subscription: no user.', LogLevel.WARN, LogCategory.SUBSCRIPTION);
        throw new Error('You must be logged in to subscribe.');
    }
    
    setIsSubscribed(true);
    addLog(`Subscription activated for user ${currentUser.id}. UI state updated, now re-fetching from server to confirm.`, LogLevel.INFO, LogCategory.SUBSCRIPTION);

    await fetchSubscriptionStatus();
  };

  return (
    <SubscriptionContext.Provider value={{ isSubscribed, isLoading, activateSubscription, fetchSubscriptionStatus }}>
      {children}
    </SubscriptionContext.Provider>
  );
};

export const useSubscription = () => {
  const context = useContext(SubscriptionContext);
  if (context === undefined) {
    throw new Error('useSubscription must be used within a SubscriptionProvider');
  }
  return context;
};
