import { useState, useEffect, useCallback } from 'react';
import { UrgentBooking, UrgentBookingStatus } from '../../types';
import { useToast } from '../../contexts/ToastContext';
import { API_BASE_URL } from '../../config';
import { useLogger } from '../../contexts/LogContext';
import { LogLevel, LogCategory } from '../../types/logs';
import { useAuth } from '../../contexts/AuthContext';
import mockUrgentBookings from './urgent-bookings.json';

export const useUrgentBookings = (isAdmin: boolean, currentUserId: string, useMockData: boolean) => {
  const [bookings, setBookings] = useState<UrgentBooking[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const { notify } = useToast();
  const { addLog } = useLogger();
  const { token } = useAuth();

  const getAuthHeaders = useCallback(() => {
    const headers: { 'Content-Type': string, Authorization?: string } = {
      'Content-Type': 'application/json',
    };
    if (token) {
      headers['Authorization'] = `Bearer ${token}`;
    }
    return headers;
  }, [token]);

  const fetchBookings = useCallback(async () => {
    setIsLoading(true);
    setError(null);

    if (useMockData) {
      setBookings(mockUrgentBookings as UrgentBooking[]);
      setIsLoading(false);
      return;
    }

    let endpoint = `${API_BASE_URL}/api/urgent-bookings`;
    if (!isAdmin && currentUserId) {
      endpoint += `?userId=${currentUserId}`;
    }

    try {
      const response = await fetch(endpoint, { 
        headers: getAuthHeaders(),
        credentials: 'include' 
      });
      if (!response.ok) throw new Error(`API failed. Status: ${response.status}`);
      const data = await response.json();
      setBookings(data as UrgentBooking[]);
    } catch (err: unknown) {
      const errorMessage = `Failed to load urgent bookings: ${(err as Error).message}`;
      setError(errorMessage);
      addLog(errorMessage, LogLevel.ERROR, LogCategory.API);
      notify(errorMessage, 'warn');
    }
    setIsLoading(false);
  }, [isAdmin, currentUserId, useMockData, notify, addLog, getAuthHeaders]);

  useEffect(() => {
    fetchBookings();
  }, [fetchBookings]);

  // The core problem was that update functions did not properly return the refetch promise.
  const updateBooking = async (bookingId: string, updates: Partial<UrgentBooking>): Promise<boolean> => {
    addLog(`Updating booking ${bookingId}`, LogLevel.INFO, LogCategory.API);
    try {
      const response = await fetch(`${API_BASE_URL}/api/urgent-bookings/${bookingId}`, {
        method: 'PUT',
        headers: getAuthHeaders(),
        body: JSON.stringify(updates),
        credentials: 'include',
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.message || 'Failed to update booking');
      }

      notify('Booking updated successfully!', 'success');
      addLog(`Booking ${bookingId} updated`, LogLevel.SUCCESS, LogCategory.API);
      
      await fetchBookings(); // Refetch the data
      return true;
    } catch (error: any) {
      notify(`Error updating booking: ${error.message}`, 'error');
      addLog(`Error updating booking ${bookingId}: ${error.message}`, LogLevel.ERROR, LogCategory.API);
      await fetchBookings(); // Also refetch on error to sync state
      return false;
    }
  };
  
  const sendChatMessage = async (bookingId: string, message: string) => {
    try {
        const response = await fetch(`${API_BASE_URL}/api/urgent-bookings/${bookingId}/chat`, {
            method: 'POST',
            headers: getAuthHeaders(),
            body: JSON.stringify({ message }),
            credentials: 'include',
        });

        if (!response.ok) {
            const errorData = await response.json().catch(() => ({ message: 'Failed to send message' }));
            throw new Error(errorData.message);
        }
        
        addLog(`Message sent for booking ${bookingId}`, LogLevel.SUCCESS, LogCategory.API);
        await fetchBookings(); // Refetch to update chat history

    } catch (err) {
        const errorMessage = `Failed to send message for booking ${bookingId}: ${(err as Error).message}`;
        addLog(errorMessage, LogLevel.ERROR, LogCategory.API);
        notify(errorMessage, 'error');
        throw err;
    }
  };
  
  const updateBookingStatus = async (id: string, status: UrgentBookingStatus, endpointPath: string) => {
    try {
      const response = await fetch(`${API_BASE_URL}/api/urgent-bookings/${id}/${endpointPath}`.toLowerCase(), {
        method: 'POST',
        headers: getAuthHeaders(),
        body: JSON.stringify({ status }), 
        credentials: 'include'
      });

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({ message: `API error: ${response.statusText}`}));
        throw new Error(errorData.message);
      }
      
      notify(`Booking status updated successfully`,'success');
      await fetchBookings(); // Refetch to get the latest status

    } catch (err: unknown) {
      const errorMessage = `Failed to update booking ${id}: ${(err as Error).message}`;
      notify(errorMessage, 'error');
      await fetchBookings(); // Refetch on error
      throw err; 
    }
  };

  const respondToBooking = (id: string, response: 'ACCEPTED' | 'REJECTED') => {
    const newStatus = response === 'ACCEPTED' ? UrgentBookingStatus.CONFIRMED : UrgentBookingStatus.REJECTED;
    return updateBookingStatus(id, newStatus, 'respond');
  };

  const cancelBooking = (id: string) => {
    return updateBookingStatus(id, UrgentBookingStatus.CANCELLED, 'cancel');
  };

  const submitWorkForBooking = (id: string) => {
    return updateBookingStatus(id, UrgentBookingStatus.WORK_SUBMITTED, 'submit');
  };

  const completeBooking = (id: string) => {
    return updateBookingStatus(id, UrgentBookingStatus.COMPLETED, 'complete');
  };

  const submitForReview = (id: string) => {
    return updateBookingStatus(id, UrgentBookingStatus.PENDING_ACCEPTANCE, 'review');
  };

  const deleteBooking = async (id: string) => {
    if (useMockData) {
        setBookings(prevBookings => prevBookings.filter(b => b.id !== id));
        notify('Deleted booking from mock data.', 'info');
        return;
    }
    
    const originalBookings = [...bookings];
    setBookings(bookings.filter((booking) => booking.id !== id));

    try {
      const response = await fetch(`${API_BASE_URL}/api/urgent-bookings/${id}`, {
        method: 'DELETE',
        headers: getAuthHeaders(),
        credentials: 'include'
      });
      if (!response.ok) {
        setBookings(originalBookings);
        throw new Error('Failed to delete booking from API');
      }
      addLog(`Booking ${id} deleted successfully.`, LogLevel.INFO, LogCategory.DATA);
      notify('Booking deleted successfully', 'success');
    } catch (err: unknown) {
      const errorMessage = `Failed to delete booking: ${(err as Error).message}`;
      setError(errorMessage);
      addLog(errorMessage, LogLevel.ERROR, LogCategory.DATA);
      notify(errorMessage, 'error');
      setBookings(originalBookings);
    }
  };

  return { 
    bookings, 
    isLoading, 
    error, 
    refetch: fetchBookings, 
    deleteBooking, 
    respondToBooking,
    cancelBooking,
    submitWorkForBooking,
    completeBooking,
    sendChatMessage,
    submitForReview,
    updateBooking
  };
};
