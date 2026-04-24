import React, { useState, useEffect } from 'react';
import UrgentBookingsRealDataTable from '@/components/tables/UrgentBookingsRealDataTable';
import { MOCK_URGENT_BOOKINGS } from '@/mockData';
import { CollabProposal } from '@/types';
import { useAuth } from '@/contexts/AuthContext';
import { API_BASE_URL } from '@/config';

const UrgentBookingsPage = ({ onNavigate }) => {
  const { currentUser } = useAuth();
  const [bookings, setBookings] = useState<CollabProposal[]>([]);

  useEffect(() => {
    const fetchBookings = async () => {
      try {
        const response = await fetch(`${API_BASE_URL}/api/urgent-bookings`);
        if (!response.ok) {
          throw new Error('Failed to fetch urgent bookings');
        }
        const data = await response.json();
        setBookings(data);
      } catch (error) {
        console.error(error);
        setBookings(MOCK_URGENT_BOOKINGS);
      }
    };

    fetchBookings();
  }, []);

  return (
    <div className="space-y-8 animate-in fade-in">
      <div className="flex justify-between items-center">
        <h1 className="text-3xl font-bold text-white mb-1">Urgent Bookings Management</h1>
        <button
          onClick={() => onNavigate('dashboard')}
          className="bg-kala-secondary hover:bg-cyan-400 text-kala-900 font-bold py-2 px-4 rounded"
        >
          Back to Dashboard
        </button>
      </div>
      <div id="urgent-booking-tables" className="grid grid-cols-1 gap-8 mt-8">
        <UrgentBookingsRealDataTable data={bookings} />
      </div>
    </div>
  );
};

export default UrgentBookingsPage;
