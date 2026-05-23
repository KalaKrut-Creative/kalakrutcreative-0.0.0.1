import React, { useState, useEffect } from 'react';
import { MOCK_SUPPORT_TICKETS } from '@/mockData';
import { useAuth } from '@/contexts/AuthContext';
import { SupportTicket, SupportTicketStatus, TicketPriority } from '@/types';
import { Button } from '@/components/ui/Button';

const MySupportTickets = () => {
  const { currentUser } = useAuth();
  const [myTickets, setMyTickets] = useState<SupportTicket[]>([]);

  useEffect(() => {
    if (currentUser) {
      // In a real app, you'd fetch this from an API endpoint like /api/support/my-tickets
      const userTickets = MOCK_SUPPORT_TICKETS.filter(ticket => ticket.userId === currentUser.id);
      setMyTickets(userTickets);
    }
  }, [currentUser]);

  const handleCreateTicket = () => {
    // Placeholder for ticket creation logic
    alert('Redirecting to new ticket creation form...');
  };

  const getStatusClass = (status: SupportTicketStatus) => {
    switch (status) {
      case SupportTicketStatus.OPEN:
        return 'bg-green-500/20 text-green-300';
      case SupportTicketStatus.IN_PROGRESS:
        return 'bg-blue-500/20 text-blue-300';
      case SupportTicketStatus.RESOLVED:
        return 'bg-purple-500/20 text-purple-300';
      case SupportTicketStatus.CLOSED:
        return 'bg-gray-500/20 text-gray-300';
      default:
        return 'bg-gray-500/20 text-gray-300';
    }
  };

  const getPriorityClass = (priority: TicketPriority) => {
    switch (priority) {
      case TicketPriority.CRITICAL:
        return 'text-red-500';
      case TicketPriority.HIGH:
        return 'text-red-400';
      case TicketPriority.MEDIUM:
        return 'text-yellow-400';
      case TicketPriority.LOW:
        return 'text-blue-400';
      default:
        return 'text-gray-400';
    }
  };


  return (
    <div className="bg-kala-900 text-white p-8 rounded-lg shadow-lg animate-in fade-in">
      <div className="flex justify-between items-center mb-6">
        <h1 className="text-3xl font-bold tracking-tight">My Support Tickets</h1>
        <Button onClick={handleCreateTicket}>Create New Ticket</Button>
      </div>
      
      {myTickets.length > 0 ? (
        <div className="space-y-4">
          {myTickets.map((ticket) => (
            <div key={ticket.id} className="bg-kala-800 border border-kala-700 p-5 rounded-xl transition-all hover:border-kala-secondary">
              <div className="flex justify-between items-start">
                <div>
                  <p className="text-lg font-semibold text-white">{ticket.subject}</p>
                  <p className="text-sm text-kala-400 mt-1">Last updated: {new Date(ticket.lastUpdate).toLocaleDateString()}</p>
                </div>
                <div className="text-right">
                    <span
                        className={`px-3 py-1 text-xs font-bold rounded-full ${getStatusClass(ticket.status)}`}>
                        {ticket.status}
                    </span>
                    <p className={`text-sm font-bold mt-2 ${getPriorityClass(ticket.priority)}`}>
                        {ticket.priority} Priority
                    </p>
                </div>
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="text-center py-12 border-2 border-dashed border-kala-700 rounded-lg">
            <p className="text-kala-400">You haven&apos;t submitted any support tickets yet.</p>
            <Button onClick={handleCreateTicket} className="mt-4">Create Your First Ticket</Button>
        </div>
      )}
    </div>
  );
};

export default MySupportTickets;
