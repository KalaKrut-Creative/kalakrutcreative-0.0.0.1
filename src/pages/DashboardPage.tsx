import React, { useState } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { useData } from '@/hooks/useData';
import ArtistRealDataTable from '@/components/tables/ArtistRealDataTable';
import VenueRealDataTable from '@/components/tables/VenueRealDataTable';
import ServiceProviderRealDataTable from '@/components/tables/ServiceProviderRealDataTable';
import OrganizerRealDataTable from '@/components/tables/OrganizerRealDataTable';
import SponsorRealDataTable from '@/components/tables/SponsorRealDataTable';
import RevellerRealDataTable from '@/components/tables/RevellerRealDataTable';
import DaoGovernorRealDataTable from '@/components/tables/DaoGovernorRealDataTable';
import DAOMemberRealDataTable from '@/components/tables/DAOMemberRealDataTable';
import EventTicketRealDataTable from '@/components/tables/EventTicketRealDataTable';
import TransactionRealDataTable from '@/components/tables/TransactionRealDataTable';
import SystemLogRealDataTable from '@/components/tables/SystemLogRealDataTable';
import SupportRequestsRealDataTable from '@/components/tables/SupportRequestsRealDataTable';
import CollabNegotiationModal from '@/components/CollabNegotiationModal'; 
import { UserRole, CollabProposal } from '@/types';
import { api } from '@/utils/api';

const DashboardPage: React.FC<{ onNavigate: (view: string) => void }> = ({ onNavigate }) => {
  const { currentUser } = useAuth();
  useData();
  
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [selectedProposal, setSelectedProposal] = useState<CollabProposal | null>(null);

  // This is a placeholder for where you would fetch your proposals
  const { data: proposals, refetch } = useQuery(['proposals'], async () => {
      const response = await api.get('/proposals/collab');
      return response.data;
  });

  const onViewContract = (proposal: CollabProposal) => {
    setSelectedProposal(proposal);
    setIsModalOpen(true);
  };

  const handleUpdateProposal = async (proposalId: string, updates: Partial<CollabProposal>) => {
    try {
      await api.put(`/proposals/collab/${proposalId}`, updates);
      await refetch(); // Refetch proposals to show updated data
      console.log('Proposal updated successfully');
      setIsModalOpen(false);
    } catch (error) {
      console.error('Failed to update proposal:', error);
    }
  };

  const handleSendMessage = async (proposalId: string, message: string) => {
    try {
      await api.post(`/proposals/collab/${proposalId}/chat`, { message });
      console.log('Message sent successfully');
      // Optionally refetch proposal data to include new messages
    } catch (error) {
      console.error('Failed to send message:', error);
    }
  };

  return (
    <div className="container mx-auto px-4 py-8">
      <div className="flex justify-between items-center mb-8">
        <h1 className="text-2xl font-bold">Dashboard</h1>
        <div className="flex items-center space-x-4">
            <button
                onClick={() => onNavigate('tickets')}
                className="bg-green-500 hover:bg-green-700 text-white font-bold py-2 px-4 rounded"
            >
                Tickets
            </button>
            <button
                onClick={() => onNavigate('services')}
                className="bg-purple-500 hover:bg-purple-700 text-white font-bold py-2 px-4 rounded"
            >
                Services
            </button>
            {currentUser?.role === UserRole.ADMIN && (
              <button
                onClick={() => onNavigate('admin')}
                className="bg-blue-500 hover:bg-blue-700 text-white font-bold py-2 px-4 rounded"
              >
                Admin Page
              </button>
            )}
        </div>
      </div>
      {currentUser && <p className="mb-8">Welcome, {currentUser.subscriberOnly.email}!</p>}

      {/* ADDITIVE: Proposals Section */}
      <div className="my-8">
            <h2 className="text-xl font-bold text-white mb-4">My Collaboration Proposals</h2>
            <div className="bg-gray-800 p-4 rounded-lg">
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                    {proposals && proposals.length > 0 ? (
                        proposals.map((p: CollabProposal) => (
                            <div key={p.id} className="bg-gray-700 p-4 rounded-lg flex flex-col justify-between">
                                <div>
                                    <p className="font-bold text-lg">{p.eventName}</p>
                                    <p className="text-sm text-gray-400">Status: {p.status}</p>
                                </div>
                                <button onClick={() => onViewContract(p)} className="mt-4 btn-secondary w-full">Draft & Negotiate</button>
                            </div>
                        ))
                    ) : <p className="text-gray-400 col-span-full">No proposals found.</p>}
                </div>
            </div>
      </div>

      {currentUser && (
        <>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
            <ArtistRealDataTable currentUserRole={currentUser.role} currentUserId={currentUser.id} />
            <VenueRealDataTable currentUserRole={currentUser.role} currentUserId={currentUser.id} />
            <ServiceProviderRealDataTable currentUserRole={currentUser.role} currentUserId={currentUser.id} />
            <OrganizerRealDataTable currentUserRole={currentUser.role} currentUserId={currentUser.id} />
            <SponsorRealDataTable currentUserRole={currentUser.role} currentUserId={currentUser.id} />
            <RevellerRealDataTable currentUserRole={currentUser.role} currentUserId={currentUser.id} />
            <DaoGovernorRealDataTable currentUserRole={currentUser.role} currentUserId={currentUser.id} />
            <EventTicketRealDataTable currentUserRole={currentUser.role} currentUserId={currentUser.id} />
            {(currentUser.role === UserRole.DAO_MEMBER || currentUser.role === UserRole.DAO_GOVERNOR) && (
              <DAOMemberRealDataTable currentUserRole={currentUser.role} currentUserId={currentUser.id} />
            )}
          </div>
          <div className="mt-8">
            <h2 className="text-xl font-bold text-white mb-4">
              {currentUser.role === UserRole.ADMIN || currentUser.role === UserRole.SYSTEM_ADMIN_LIVE
                ? 'All Support Requests'
                : 'My Support Tickets'}
            </h2>
            <SupportRequestsRealDataTable currentUserRole={currentUser.role} currentUserId={currentUser.id} />
          </div>
          <div className="mt-8">
            <h2 className="text-xl font-bold text-white mb-4">Transaction History</h2>
            <TransactionRealDataTable currentUserRole={currentUser.role} currentUserId={currentUser.id} />
          </div>
          {currentUser.role !== UserRole.ADMIN && currentUser.role !== UserRole.SYSTEM_ADMIN_LIVE && (
            <div className="mt-8">
              <h2 className="text-xl font-bold text-white mb-4">My Activity Logs</h2>
              <SystemLogRealDataTable currentUser={currentUser} />
            </div>
          )}
        </>
      )}

      <CollabNegotiationModal
        proposal={selectedProposal}
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        onUpdate={handleUpdateProposal}
        onSendMessage={handleSendMessage}
        currentUser={currentUser}
      />
    </div>
  );
};

export default DashboardPage;
