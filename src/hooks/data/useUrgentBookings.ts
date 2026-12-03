import { useState, useEffect, useCallback } from 'react';
import { UrgentBooking, UrgentBookingStatus, UrgentBookingChatMessage } from '../../types';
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

    try {
      const response = await fetch(`${API_BASE_URL}/api/urgent-bookings`, { 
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
    } finally {
      setIsLoading(false);
    }
  }, [isAdmin, currentUserId, useMockData, addLog, getAuthHeaders]);

  useEffect(() => {
    fetchBookings();
  }, [fetchBookings]);

  const updateBookingInState = (updatedBooking: UrgentBooking) => {
    setBookings(currentBookings =>
      currentBookings.map(b => (b.id === updatedBooking.id ? updatedBooking : b))
    );
  };

  const updateBooking = async (bookingId: string, updates: Partial<UrgentBooking>): Promise<boolean> => {
    addLog(`Updating booking ${bookingId}`, LogLevel.INFO, LogCategory.API);
    try {
      const response = await fetch(`${API_BASE_URL}/api/urgent-bookings/${bookingId}`,
        {
          method: 'PUT',
          headers: getAuthHeaders(),
          body: JSON.stringify(updates),
          credentials: 'include',
        }
      );

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        throw new Error(errorData.message || 'Failed to update booking');
      }
      
      const updatedBooking: UrgentBooking = await response.json();
      updateBookingInState(updatedBooking);
      
      notify('Booking updated successfully!', 'success');
      addLog(`Booking ${bookingId} updated`, LogLevel.SUCCESS, LogCategory.API);
      return true;
    } catch (error: any) {
      notify(`Error updating booking: ${error.message}`, 'error');
      addLog(`Error updating booking ${bookingId}: ${error.message}`, LogLevel.ERROR, LogCategory.API);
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
        const errorData = await response.json().catch(() => ({}));
        throw new Error(errorData.message || 'Failed to send message');
      }

      const newChatMessage: UrgentBookingChatMessage = await response.json();

      setBookings(currentBookings =>
        currentBookings.map(b => {
          if (b.id === bookingId) {
            const updatedChatHistory = [...(b.chatHistory || []), newChatMessage];
            return { ...b, chatHistory: updatedChatHistory };
          }
          return b;
        })
      );
      addLog(`Message sent for booking ${bookingId}`, LogLevel.SUCCESS, LogCategory.API);
    } catch (err) {
      const errorMessage = `Failed to send message for booking ${bookingId}: ${(err as Error).message}`;
      addLog(errorMessage, LogLevel.ERROR, LogCategory.API);
      notify(errorMessage, 'error');
      throw err;
    }
  };
  
  const respondToBooking = async (id: string, response: 'ACCEPTED' | 'REJECTED') => {
    try {
        const res = await fetch(
            `${API_BASE_URL}/api/urgent-bookings/${id}/respond`,
            {
                method: 'POST',
                headers: getAuthHeaders(),
                body: JSON.stringify({ response }),
            }
        );
        if (!res.ok) {
            const errorData = await res.json().catch(() => ({}));
            throw new Error(errorData.message || 'Failed to respond');
        }
        const updatedBooking: UrgentBooking = await res.json();
        updateBookingInState(updatedBooking);
        notify(`Booking status updated to ${response}`,'success');
    } catch (error: any) {
        notify(`Error responding to booking: ${error.message}`, 'error');
        addLog(`Error responding to booking ${id}: ${error.message}`, LogLevel.ERROR, LogCategory.API);
        throw error;
    }
  };

    const mutateBookings = async () => {
        await fetchBookings();
    };


  const updateBookingStatus = async (id: string, endpointPath: string, body: any = null) => {
    try {
      const response = await fetch(`${API_BASE_URL}/api/urgent-bookings/${id}/${endpointPath}`.toLowerCase(), {
        method: 'POST',
        headers: getAuthHeaders(),
        body: body ? JSON.stringify(body) : null,
        credentials: 'include'
      });

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        throw new Error(errorData.message || `API error: ${response.statusText}`);
      }
      
      const updatedBooking: UrgentBooking = await response.json();
      updateBookingInState(updatedBooking);
      notify(`Booking status updated successfully`, 'success');

    } catch (err: unknown) {
      const errorMessage = `Failed to update booking ${id}: ${(err as Error).message}`;
      notify(errorMessage, 'error');
      addLog(errorMessage, LogLevel.ERROR, LogCategory.API);
      throw err;
    }
  };

  const cancelBooking = (id: string) => {
    return updateBookingStatus(id, 'cancel');
  };

  const submitWorkForBooking = (id: string, workSubmissionUrls: string[]) => {
    return updateBookingStatus(id, 'submit-work', { workSubmissionPaths: workSubmissionUrls });
  };

  const completeBooking = async (id: string): Promise<{ message: string; booking: UrgentBooking }> => {
    try {
        const response = await fetch(`${API_BASE_URL}/api/urgent-bookings/${id}/complete`.toLowerCase(), {
            method: 'POST',
            headers: getAuthHeaders(),
            credentials: 'include'
        });

        const result = await response.json();

        if (!response.ok) {
            throw new Error(result.message || result.error || `API error: ${response.statusText}`);
        }

        // The API returns { message, booking }, so we extract the booking from it
        // const updatedBooking = result.booking as UrgentBooking;

        // This immediate state update is disabled to prevent a race condition.
        // The UI will be updated by the `mutateBookings()` call in the component.
        // updateBookingInState(updatedBooking);
        
        notify(result.message || 'Booking completed successfully', 'success');

        return result;

    } catch (err: unknown) {
        const errorMessage = `Failed to complete booking ${id}: ${(err as Error).message}`;
        notify(errorMessage, 'error');
        addLog(errorMessage, LogLevel.ERROR, LogCategory.API);
        throw err;
    }
};

  const submitForReview = (id: string) => {
    return updateBookingStatus(id, 'submit');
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
        const errorData = await response.json().catch(() => ({}));
        throw new Error(errorData.message || 'Failed to delete booking from API');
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
    mutateBookings, 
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
