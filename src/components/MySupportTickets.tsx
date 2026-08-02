
import React, { useState, useEffect, useCallback } from 'react';
import { MOCK_SUPPORT_TICKETS } from '@/mockData';
import { useAuth } from '@/contexts/AuthContext';
import { SupportTicket, SupportTicketStatus, TicketPriority } from '@/types';
import { Button } from '@/components/ui/Button';
import { X, Send, AlertCircle, LifeBuoy } from 'lucide-react';
import { API_BASE_URL } from '@/config';

interface MySupportTicketsProps {
    onNavigate: (view: string) => void;
}

const CreateTicketModal = ({ onClose, onSubmitSuccess }) => {
    const { token } = useAuth();
    const [formData, setFormData] = useState({
        category: 'Transaction',
        priority: 'Medium',
        subject: '',
        description: '',
    });
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [isSubmitted, setIsSubmitted] = useState(false);
    const [error, setError] = useState<string | null>(null);

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!token) {
            setError("You must be logged in to create a ticket.");
            return;
        }

        setIsSubmitting(true);
        setError(null);

        try {
            const response = await fetch(`${API_BASE_URL}/api/support`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'Authorization': `Bearer ${token}`,
                },
                body: JSON.stringify(formData),
            });

            if (!response.ok) {
                const errorData = await response.json();
                throw new Error(errorData.error || 'Failed to create ticket.');
            }

            setIsSubmitted(true);
            setTimeout(() => {
                onSubmitSuccess();
            }, 2000);
        } catch (err: any) {
            setError(err.message);
        } finally {
            setIsSubmitting(false);
        }
    };

    return (
        <div className="fixed inset-0 bg-black/70 z-50 flex items-center justify-center animate-in fade-in">
            <div className="bg-kala-900 border border-kala-700 rounded-2xl shadow-2xl overflow-hidden w-[400px]">
                <div className="bg-kala-800 p-4 border-b border-kala-700 flex justify-between items-center">
                    <h3 className="font-bold text-white flex items-center gap-2">
                        <LifeBuoy className="w-5 h-5 text-kala-secondary" /> Create Support Ticket
                    </h3>
                    <button onClick={onClose} className="text-kala-400 hover:text-white">
                        <X size={20} />
                    </button>
                </div>

                {isSubmitted ? (
                    <div className="p-8 text-center space-y-4">
                        <div className="w-16 h-16 bg-green-500/20 text-green-400 rounded-full flex items-center justify-center mx-auto">
                            <Send className="w-8 h-8" />
                        </div>
                        <h4 className="text-xl font-bold text-white">Ticket Created!</h4>
                        <p className="text-sm text-kala-400">
                            Your ticket has been successfully submitted.
                        </p>
                    </div>
                ) : (
                    <form onSubmit={handleSubmit} className="p-4 space-y-4">
                        {error && (
                            <div className="bg-red-900/50 border border-red-500/50 text-red-300 text-xs p-3 rounded-lg">
                                {error}
                            </div>
                        )}
                        <div>
                            <label className="block text-xs text-kala-400 font-bold uppercase mb-1">Issue Category</label>
                            <select value={formData.category} onChange={(e) => setFormData({ ...formData, category: e.target.value })} className="w-full bg-kala-800 border border-kala-700 rounded-lg px-3 py-2 text-sm text-white focus:border-kala-secondary outline-none">
                                <option value="Transaction">Transaction / Escrow Issue</option>
                                <option value="Proposal">Proposal Dispute</option>
                                <option value="Payment">Payment Gateway Failure</option>
                                <option value="Technical">Platform Bug / Glitch</option>
                                <option value="Account">Account Verification</option>
                            </select>
                        </div>
                        <div>
                            <label className="block text-xs text-kala-400 font-bold uppercase mb-1">Priority</label>
                            <select value={formData.priority} onChange={(e) => setFormData({ ...formData, priority: e.target.value })} className="w-full bg-kala-800 border border-kala-700 rounded-lg px-3 py-2 text-sm text-white focus:border-kala-secondary outline-none">
                                <option value="Low">Low - General Question</option>
                                <option value="Medium">Medium - Feature Issue</option>
                                <option value="High">High - Transaction Stuck</option>
                                <option value="Critical">Critical - Fund Loss Risk</option>
                            </select>
                        </div>
                        <div>
                            <label className="block text-xs text-kala-400 font-bold uppercase mb-1">Subject</label>
                            <input required type="text" value={formData.subject} onChange={(e) => setFormData({ ...formData, subject: e.target.value })} placeholder="Brief summary..." className="w-full bg-kala-800 border border-kala-700 rounded-lg px-3 py-2 text-sm text-white focus:border-kala-secondary outline-none" />
                        </div>
                        <div>
                            <label className="block text-xs text-kala-400 font-bold uppercase mb-1">Description</label>
                            <textarea required rows={3} value={formData.description} onChange={(e) => setFormData({ ...formData, description: e.target.value })} placeholder="Describe the issue in detail..." className="w-full bg-kala-800 border border-kala-700 rounded-lg px-3 py-2 text-sm text-white focus:border-kala-secondary outline-none resize-none"></textarea>
                        </div>
                        <div className="bg-kala-800/50 p-3 rounded text-xs text-kala-400 flex gap-2">
                            <AlertCircle className="w-4 h-4 shrink-0" />
                            <p>For transaction disputes, please include the TX Hash if available.</p>
                        </div>
                        <button type="submit" disabled={isSubmitting} className="w-full bg-kala-secondary hover:bg-cyan-400 text-kala-900 font-bold py-3 rounded-xl transition-colors disabled:opacity-50">
                            {isSubmitting ? 'Submitting...' : 'Submit Ticket'}
                        </button>
                    </form>
                )}
            </div>
        </div>
    );
};


const MySupportTickets: React.FC<MySupportTicketsProps> = ({ onNavigate }) => {
  const { currentUser, token } = useAuth(); // DEFINITIVE FIX: Also get currentUser
  const [myTickets, setMyTickets] = useState<SupportTicket[]>([]);
  const [isCreateModalOpen, setCreateModalOpen] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchTickets = useCallback(async () => {
    setIsLoading(true);
    setError(null);

    // For logged-out users, immediately show the mock data for the demo mode.
    if (!currentUser || !token) {
      setMyTickets(MOCK_SUPPORT_TICKETS);
      setIsLoading(false);
      return;
    }

    try {
      const response = await fetch(`${API_BASE_URL}/api/support`, {
        headers: {
          'Authorization': `Bearer ${token}`,
        },
      });

      if (!response.ok) {
        // For a logged-in user, any non-OK response is a genuine error.
        const errorData = await response.json();
        throw new Error(errorData.error || 'Failed to fetch support tickets.');
      }

      const allTickets = await response.json();

      // DEFENSIVE FILTERING: Even if the backend sends all tickets due to the fallback,
      // we filter them on the frontend to ensure a regular user only sees their own.
      const userTickets = allTickets.filter(ticket => ticket.submittedById === currentUser.id);
      
      setMyTickets(userTickets);

    } catch (err: any) {
      setError(err.message);
      setMyTickets([]); 
    } finally {
      setIsLoading(false);
    }
  }, [currentUser, token]);

  useEffect(() => {
    fetchTickets();
  }, [fetchTickets]);

  const handleCreateTicket = () => {
    setCreateModalOpen(true);
  };

  const handleCloseModalAndRefresh = () => {
      setCreateModalOpen(false);
      fetchTickets();
  }

  const getStatusClass = (status: SupportTicketStatus) => {
    switch (status) {
      case SupportTicketStatus.OPEN: return 'bg-green-500/20 text-green-300';
      case SupportTicketStatus.IN_PROGRESS: return 'bg-blue-500/20 text-blue-300';
      case SupportTicketStatus.RESOLVED: return 'bg-purple-500/20 text-purple-300';
      case SupportTicketStatus.CLOSED: return 'bg-gray-500/20 text-gray-300';
      default: return 'bg-gray-500/20 text-gray-300';
    }
  };

  const getPriorityClass = (priority: TicketPriority) => {
    switch (priority) {
      case TicketPriority.CRITICAL: return 'text-red-500';
      case TicketPriority.HIGH: return 'text-red-400';
      case TicketPriority.MEDIUM: return 'text-yellow-400';
      case TicketPriority.LOW: return 'text-blue-400';
      default: return 'text-gray-400';
    }
  };

  return (
    <>
        {isCreateModalOpen && <CreateTicketModal onClose={() => setCreateModalOpen(false)} onSubmitSuccess={handleCloseModalAndRefresh} />}
        
        <div className="bg-kala-900 text-white p-8 rounded-lg shadow-lg animate-in fade-in">
        <div className="flex justify-between items-center mb-6">
            <h1 className="text-3xl font-bold tracking-tight">My Support Tickets</h1>
            <div className="flex items-center space-x-4">
                <Button onClick={handleCreateTicket}>Create New Ticket</Button>
                <button 
                    onClick={() => onNavigate('/dashboard')}
                    className="bg-kala-secondary hover:bg-cyan-400 text-kala-900 font-bold py-2 px-4 rounded"
                >
                    Back to Dashboard
                </button>
            </div>
        </div>
        
        {isLoading ? (
            <div className="text-center py-12 text-kala-400">Loading tickets...</div>
        ) : error ? (
            <div className="text-center py-12 border-2 border-dashed border-red-500/50 rounded-lg bg-red-900/20">
                <p className="text-red-300 font-bold">An error occurred while fetching your tickets.</p>
                <p className="text-red-400 text-sm mt-2">{error}</p>
            </div>
        ) : myTickets.length > 0 ? (
            <div className="space-y-4">
            {myTickets.map((ticket) => (
                <div key={ticket.id} className="bg-kala-800 border border-kala-700 p-5 rounded-xl transition-all hover:border-kala-secondary">
                <div className="flex justify-between items-start">
                    <div>
                    <p className="text-lg font-semibold text-white">{ticket.subject}</p>
                    <p className="text-sm text-kala-400 mt-1">Last updated: {new Date(ticket.lastUpdate || ticket.updatedAt).toLocaleDateString()}</p>
                    </div>
                    <div className="text-right">
                        <span className={`px-3 py-1 text-xs font-bold rounded-full ${getStatusClass(ticket.status)}`}>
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
    </>
  );
};

export default MySupportTickets;
