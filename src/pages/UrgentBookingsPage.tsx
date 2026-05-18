import React from 'react';
import UrgentBookingsRealDataTable from '@/components/tables/UrgentBookingsRealDataTable';
import { useAuth } from '@/contexts/AuthContext';

const UrgentBookingsPage = ({ onNavigate }) => {
  const { currentUser } = useAuth();
  
  // The UrgentBookingsRealDataTable is self-contained and fetches its own data.
  // We just need to provide it with the current user's information for permission handling.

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
        {currentUser ? (
          <UrgentBookingsRealDataTable currentUserRole={currentUser.role} currentUserId={currentUser.id} />
        ) : (
          // Handle the case where currentUser is not yet available
          <p>Loading user information...</p>
        )}
      </div>
    </div>
  );
};

export default UrgentBookingsPage;
