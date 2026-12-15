import React, { useState, useEffect } from 'react';
import { DAOProposal, UserRole, ProposalStatus, Artist } from '@/types';
import {
  ThumbsUp,
  ThumbsDown,
  Clock,
  ShieldAlert,
  Plus,
  X,
  BrainCircuit,
  Search,
} from 'lucide-react';
import { useWallet } from '@/contexts/WalletContext';
import { useToast } from '@/contexts/ToastContext';
import { 
  checkContentForViolation,
  MODERATION_WARNING_TEXT
} from '../services/moderationService';
import { knowledgeGraph } from '@/services/knowledgeGraphService';
import { API_BASE_URL } from '@/config'; // Import API_BASE_URL
import { useData } from '@/contexts/DataContext';

interface DaoGovernanceProps {
  currentUserRole?: UserRole;
  currentUserId?: string;
  onBlockUser: () => void;
}

const DaoGovernance: React.FC<DaoGovernanceProps> = ({ 
    currentUserRole, 
    currentUserId, 
    onBlockUser 
}) => {
  const { isConnected, connect } = useWallet();
  const { isDemoMode } = useData();
  const { notify } = useToast();
  const [proposals, setProposals] = useState<DAOProposal[]>([]);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingProposal, setEditingProposal] = useState<DAOProposal | null>(null);

  const isAdmin = currentUserRole === UserRole.ADMIN || currentUserRole === UserRole.SYSTEM_ADMIN_LIVE;
  const isGovernor = currentUserRole === UserRole.DAO_GOVERNOR;
  const isMember = currentUserRole === UserRole.DAO_MEMBER;

  const canCreate = isAdmin || isGovernor || isMember;
  const canVote = isAdmin || isGovernor || isMember;
  const canVeto = isAdmin;
  const canForcePass = isAdmin;

  // Form State
  const [newTitle, setNewTitle] = useState('');
  const [newDesc, setNewDesc] = useState('');
  const [fundingAmount, setFundingAmount] = useState('');
  const [fundingCurrency, setFundingCurrency] = useState('KALA');
  const [artistSearch, setArtistSearch] = useState('');
  const [searchedArtists, setSearchedArtists] = useState<Artist[]>([]);

  // Function to fetch proposals from the backend
  const fetchProposals = async () => {
    try {
      const response = await fetch(`${API_BASE_URL}/api/proposals?kind=dao`);
      if (!response.ok) {
        throw new Error('Could not fetch proposals from server.');
      }
      const data = await response.json();
      if (data && data.length > 0) {
        const normalized = data.map((proposal: DAOProposal) => ({
          ...proposal,
          creator: proposal.proposer?.name || 'System',
          votesFor: proposal.votesFor ?? 0,
          votesAgainst: proposal.votesAgainst ?? 0,
          currentParticipation: proposal.currentParticipation ?? 0,
          deadline: proposal.deadline
            ? new Date(proposal.deadline).toLocaleDateString()
            : 'TBD',
          isCritical: proposal.isCritical ?? false,
        }));
        setProposals(normalized);
      } else {
        const mockResponse = await fetch('/dao-proposals.json');
        const mockData = await mockResponse.json();
        setProposals(mockData);
      }
    } catch (error) {
      console.warn((error as Error).message, 'Falling back to mock data.');
      const mockResponse = await fetch('/dao-proposals.json');
      const mockData = await mockResponse.json();
      setProposals(mockData); // Fallback to mock data if API fails
    }
  };

  // Fetch proposals on initial component load
  useEffect(() => {
    fetchProposals();
  }, []);

  const handleArtistSearch = () => {
    const artistNodes = knowledgeGraph
      .getAllNodes()
      .filter(
        (node) =>
          node.type === 'Artist' &&
          node.label.toLowerCase().includes(artistSearch.toLowerCase())
      );

    const artists: Artist[] = artistNodes.map((node) => ({
      id: node.id,
      name: node.label,
      bio: 'Bio not available for this artist in the knowledge graph.',
    }));

    setSearchedArtists(artists);
  };

  const handleAttachArtist = (artist: Artist) => {
    const artistData = `\n--- [Verified Artist Attachment] ---\nArtist: ${artist.name}\nBio: ${artist.bio}\n--- [End of Attachment] ---\n`;
    setNewDesc(newDesc + artistData);
    setArtistSearch('');
    setSearchedArtists([]);
    notify(`${artist.name} attached to proposal.`, 'info');
  };

  const handleOpenModal = (proposal: DAOProposal | null = null) => {
    if (proposal) {
      if (proposal.creator !== 'You' && !isAdmin) {
        notify('You can only edit your own proposals.', 'warn');
        return;
      }
      setEditingProposal(proposal);
      setNewTitle(proposal.title);
      setNewDesc(proposal.description);
    } else {
      setEditingProposal(null);
      setNewTitle('');
      setNewDesc('');
      setFundingAmount('');
    }
    setIsModalOpen(true);
  };

  const handleSubmitProposal = async () => {
    if (!newTitle || !newDesc) return;

    if (checkContentForViolation(`${newTitle} ${newDesc}`)) {
      notify('Proposal blocked: Content violates platform policy.', 'error');
      onBlockUser();
      setIsModalOpen(false);
      return;
    }

    const proposerId = currentUserId;
    if (!proposerId) {
      notify('You must be logged in to create proposals.', 'error');
      return;
    }

    if (editingProposal) {
        // Logic to update an existing proposal would go here.
        // This might involve a PUT request to /api/proposal/:id
        notify('Update functionality not yet implemented.', 'info');
    } else {
        const newProposalPayload = {
            title: newTitle,
            description: `${newDesc} (Funding Request: ${fundingAmount || 0} ${fundingCurrency})`,
            status: 'PENDING',
            proposerId: proposerId, 
        };

        try {
            const response = await fetch(`${API_BASE_URL}/api/proposals`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify(newProposalPayload),
            });

            if (!response.ok) {
                const errorData = await response.json();
                throw new Error(errorData.error || 'Failed to create proposal.');
            }

            notify('Proposal Created!', 'success');
            fetchProposals(); // Refresh list
        } catch (error) {
            console.error("Error creating proposal:", error);
            notify((error as Error).message, 'error');
        }
    }

    setIsModalOpen(false);
};

  const handleVote = (id: string, vote: 'for' | 'against') => {
    if (!isDemoMode) {
      notify('Live on-chain governance is not enabled. This view is currently database/demo governance only.', 'warn');
      return;
    }
    if (!canVote) {
      notify('You do not have permission to vote.', 'error');
      return;
    }
    if (!isConnected) {
      notify('Please connect your wallet to vote.', 'warn');
      connect();
      return;
    }
    // This part remains untouched as requested
    notify(`Voted ${vote} proposal ${id}.`, 'success');
  };

  const handleAdminAction = async (id: string, action: 'pass' | 'veto' | 'ratify' | 'reject') => {
    // This part remains untouched as requested
    let newStatus: ProposalStatus = ProposalStatus.ACTIVE;
    let persistenceStatus: ProposalStatus = ProposalStatus.ACTIVE;
    let notification = '';
    switch (action) {
        case 'pass':
            if (!canForcePass) {
                notify('You do not have permission to force pass proposals.', 'error');
                return;
            }
            newStatus = ProposalStatus.Admin_Passed;
            persistenceStatus = ProposalStatus.PASSED;
            notification = `Proposal ${id} has been force-passed.`;
            break;
        case 'veto':
            if (!canVeto) {
                notify('You do not have permission to veto proposals.', 'error');
                return;
            }
            newStatus = ProposalStatus.Vetoed;
            persistenceStatus = ProposalStatus.FAILED;
            notification = `Proposal ${id} has been vetoed.`;
            break;
        case 'ratify':
            newStatus = ProposalStatus.PASSED;
            persistenceStatus = ProposalStatus.PASSED;
            notification = `Proposal ${id} has been ratified.`;
            break;
        case 'reject':
            newStatus = ProposalStatus.FAILED;
            persistenceStatus = ProposalStatus.FAILED;
            notification = `Proposal ${id} has been rejected.`;
            break;
    }

    const targetProposal = proposals.find((p) => p.id === id);
    if (!targetProposal) {
      notify('Proposal not found.', 'error');
      return;
    }

    try {
      const response = await fetch(`${API_BASE_URL}/api/proposals/${id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: targetProposal.title,
          description: targetProposal.description,
          status: persistenceStatus,
        }),
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || 'Failed to update proposal status.');
      }

      setProposals(proposals.map(p => p.id === id ? { ...p, status: newStatus } : p));
      notify(notification, 'info');
    } catch (error) {
      notify((error as Error).message, 'error');
    }
  };

  return (
    <div className="space-y-6 p-4 md:p-6 bg-kala-950 text-white min-h-screen">
      <div className="flex justify-between items-center mb-6">
        <h2 className="text-3xl font-bold flex items-center gap-3">
          <BrainCircuit className="text-purple-400 w-8 h-8" />
          DAO Governance
        </h2>
        {canCreate && (
          <div className="flex items-center gap-3">
            <button
              onClick={() => handleOpenModal()}
              className="bg-kala-secondary text-kala-900 font-bold px-4 py-2 rounded-lg flex items-center gap-2 hover:bg-cyan-400 transition-colors"
            >
              <Plus className="w-5 h-5" />
              Create Proposal
            </button>
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {proposals.map((p) => {
          const showSpecialActions =
            p.status === ProposalStatus.ACTIVE && (isAdmin || isGovernor);

          return (
            <div
              key={p.id}
              className={`bg-kala-900 border ${p.isCritical ? 'border-red-500/50' : 'border-kala-800'} rounded-2xl shadow-lg flex flex-col`}
            >
              <div className="p-5 flex-grow">
                <div className="flex justify-between items-start mb-2">
                  <span
                    className={`text-xs font-bold px-3 py-1 rounded-full ${
                      {
                        [ProposalStatus.ACTIVE]: 'bg-blue-500/10 text-blue-400',
                        [ProposalStatus.PASSED]: 'bg-green-500/10 text-green-400',
                        [ProposalStatus.FAILED]: 'bg-red-500/10 text-red-400',
                        [ProposalStatus.Vetoed]: 'bg-yellow-500/10 text-yellow-400',
                        [ProposalStatus.Admin_Passed]: 'bg-purple-500/10 text-purple-400',
                      }[p.status]
                    }`}
                  >
                    {p.status.replace('_', ' ')}
                  </span>
                  {p.isCritical && (
                    <span className="flex items-center gap-1 text-red-400 text-xs font-bold">
                      <ShieldAlert className="w-3 h-3" />
                      Critical
                    </span>
                  )}
                </div>
                <h3 className="text-lg font-bold text-white mb-2">{p.title}</h3>
                <p className="text-sm text-kala-400 leading-relaxed line-clamp-3 mb-4">
                  {p.description}
                </p>
                <div className="text-xs text-kala-500">
                  Proposed by:{' '}
                  <span className="font-semibold text-kala-300">
                    {p.proposer?.name || 'System'} 
                  </span>
                </div>
              </div>

              <div className="p-5 border-t border-kala-800 space-y-4">
                <div className="flex justify-between items-center text-sm">
                  <span className="text-kala-400 font-medium">Quorum</span>
                  <div className="w-full bg-kala-800 rounded-full h-2.5 mx-4">
                    <div
                      className="bg-kala-secondary h-2.5 rounded-full"
                      style={{ width: `${p.currentParticipation}%` }}
                    ></div>
                  </div>
                  <span className="font-bold text-white">
                    {p.currentParticipation}%
                  </span>
                </div>

                <div className="flex justify-between text-sm">
                  <div className="flex items-center gap-2 text-green-400">
                    <ThumbsUp className="w-4 h-4" />
                    <span>{p.votesFor} For</span>
                  </div>
                  <div className="flex items-center gap-2 text-red-400">
                    <ThumbsDown className="w-4 h-4" />
                    <span>{p.votesAgainst} Against</span>
                  </div>
                </div>
              </div>

              <div className="p-4 bg-kala-900/50 border-t border-kala-800 flex flex-col sm:flex-row items-center justify-between gap-3">
                <div className="flex items-center gap-2 text-xs text-kala-500">
                  <Clock className="w-4 h-4" />
                  <span>Deadline: {p.deadline}</span>
                </div>
                {p.status === ProposalStatus.ACTIVE && canVote && (
                  <div className="flex gap-2 w-full sm:w-auto">
                    <button
                      onClick={() => handleVote(p.id, 'for')}
                      className="flex-1 bg-green-500/10 text-green-400 hover:bg-green-500/20 font-bold py-2 px-4 rounded-lg text-xs transition-colors"
                    >
                      Vote For
                    </button>
                    <button
                      onClick={() => handleVote(p.id, 'against')}
                      className="flex-1 bg-red-500/10 text-red-400 hover:bg-red-500/20 font-bold py-2 px-4 rounded-lg text-xs transition-colors"
                    >
                      Vote Against
                    </button>
                  </div>
                )}
              </div>

              {showSpecialActions && (
                <div className="p-3 bg-yellow-500/5 border-t border-yellow-500/20 flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-yellow-400">
                    Special Action:
                  </span>
                  <div className="flex gap-2">
                    {canForcePass && (
                      <button
                        onClick={() => handleAdminAction(p.id, 'pass')}
                        className="text-xs bg-green-500/20 text-white px-2 py-1 rounded hover:bg-green-500/30"
                      >
                        Force Pass
                      </button>
                    )}
                    {canVeto && (
                        <button
                        onClick={() => handleAdminAction(p.id, 'veto')}
                        className="text-xs bg-red-500/20 text-white px-2 py-1 rounded hover:bg-red-500/30 transition-colors"
                        >
                        Veto
                        </button>
                    )}
                    {!isAdmin && (
                        <>
                        <button
                            onClick={() => handleAdminAction(p.id, 'ratify')}
                            className="text-xs bg-blue-500/20 text-white px-2 py-1 rounded hover:bg-blue-500/30"
                        >
                            Ratify
                        </button>
                        <button
                            onClick={() => handleAdminAction(p.id, 'reject')}
                            className="text-xs bg-gray-500/20 text-white px-2 py-1 rounded hover:bg-gray-500/30"
                        >
                            Reject
                        </button>
                        </>
                    )}
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>

      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-in fade-in">
          <div className="bg-kala-900 border border-kala-700 rounded-2xl w-full max-w-lg shadow-2xl overflow-hidden">
            <div className="p-4 border-b border-kala-800 flex justify-between items-center">
              <h3 className="text-white font-bold">
                {editingProposal ? 'Edit Proposal' : 'Draft New Proposal'}
              </h3>
              <button
                onClick={() => setIsModalOpen(false)}
                className="text-kala-500 hover:text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-6 space-y-4">
             <div className="bg-red-900/20 border border-red-500/30 rounded-lg p-3 flex items-start gap-3">
                <ShieldAlert className="w-5 h-5 text-red-400 shrink-0 mt-0.5" />
                <p className="text-xs text-red-200">
                  {MODERATION_WARNING_TEXT}
                </p>
              </div>
              <div>
                <label className="block text-xs text-kala-400 font-bold uppercase mb-1">
                  Title
                </label>
                <input
                  type="text"
                  value={newTitle}
                  onChange={(e) => setNewTitle(e.target.value)}
                  placeholder="E.g., Fund community hackathon"
                  className="w-full bg-kala-800 border border-kala-700 rounded-lg px-4 py-2 text-white outline-none focus:border-kala-secondary"
                />
              </div>

              {!editingProposal && (
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs text-kala-400 font-bold uppercase mb-1">
                      Funding Amount (Optional)
                    </label>
                    <input
                      type="number"
                      value={fundingAmount}
                      onChange={(e) => setFundingAmount(e.target.value)}
                      placeholder="1000"
                      className="w-full bg-kala-800 border border-kala-700 rounded-lg px-4 py-2 text-white outline-none focus:border-kala-secondary"
                    />
                  </div>
                  <div>
                    <label className="block text-xs text-kala-400 font-bold uppercase mb-1">
                      Currency
                    </label>
                    <select
                      value={fundingCurrency}
                      onChange={(e) => setFundingCurrency(e.target.value)}
                      className="w-full bg-kala-800 border border-kala-700 rounded-lg px-4 py-2 text-white outline-none focus:border-kala-secondary h-[42px]"
                    >
                      <option>KALA</option>
                      <option>ETH</option>
                      <option>USDC</option>
                    </select>
                  </div>
                </div>
              )}

              <div>
                <label className="block text-xs text-kala-400 font-bold uppercase mb-1">
                  Description
                </label>
                <textarea
                  rows={4}
                  value={newDesc}
                  onChange={(e) => setNewDesc(e.target.value)}
                  placeholder="Detail your proposal..."
                  className="w-full bg-kala-800 border border-kala-700 rounded-lg px-4 py-2 text-white outline-none focus:border-kala-secondary resize-none"
                />
              </div>

              {!editingProposal && (
                <div className="border-t border-kala-800 pt-4">
                  <label className="block text-xs text-kala-400 font-bold uppercase mb-2 flex items-center gap-2">
                    <BrainCircuit className="w-4 h-4 text-purple-400" /> Attach
                    Verified Data
                  </label>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={artistSearch}
                      onChange={(e) => setArtistSearch(e.target.value)}
                      placeholder="Search for an artist in the KG..."
                      className="w-full bg-kala-800 border border-kala-700 rounded-lg px-4 py-2 text-white outline-none focus:border-purple-500"
                    />
                    <button
                      onClick={handleArtistSearch}
                      className="px-4 bg-purple-600 rounded-lg hover:bg-purple-500"
                    >
                      <Search className="w-4 h-4" />
                    </button>
                  </div>
                  {searchedArtists.length > 0 && (
                    <div className="mt-2 bg-kala-800/50 border border-kala-700 rounded-lg p-2 max-h-40 overflow-y-auto">
                      {searchedArtists.map((artist) => (
                        <button
                          key={artist.id}
                          onClick={() => handleAttachArtist(artist as Artist)}
                          className="w-full text-left p-2 hover:bg-kala-700 rounded-md text-sm"
                        >
                          <p className="font-bold">{artist.name}</p>
                          <p className="text-kala-400 text-xs">{artist.bio}</p>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )}

              <button
                onClick={handleSubmitProposal}
                className="w-full py-3 bg-kala-secondary text-kala-900 font-bold rounded-xl hover:bg-cyan-400 transition-colors"
              >
                {editingProposal ? 'Update Proposal' : 'Submit Proposal'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default DaoGovernance;
