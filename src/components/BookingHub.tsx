import React, { useState, useEffect } from 'react';
import {
  DollarSign,
  Sparkles,
  CheckCircle,
  Loader2,
  Briefcase,
  Send,
  FileText,
  AlertCircle,
  Plus,
  Trash2,
  ShieldAlert,
  Coins,
  RefreshCw,
  FileCode,
  Zap,
  MessageSquare,
  Users,
  Calendar, 
  MapPin
} from 'lucide-react';
import { runAIGeneration } from '../services/geminiService';
import PaymentGateway from './PaymentGateway';
import UserSearch from './UserSearch';
import DualPaymentModal from './DualPaymentModal';
import {
  UserRole,
  CollabProposal,
  Milestone,
  SmartContractDraft,
  User,
  Transaction,
} from '../types';
import {
  checkContentForViolation,
  MODERATION_WARNING_TEXT,
} from '../services/moderationService';
import ContractEditor from './ContractEditor';
import { useToast } from '../contexts/ToastContext';
import { API_BASE_URL } from '../config';
import { useAuth } from '@/contexts/AuthContext';
import { cleanupAIResponse } from '@/lib/utils';

interface BookingHubProps {
  onBlockUser: () => void;
  onOpenExchange?: () => void;
  currentUserId?: string;
}

const MOCK_PROPOSALS: CollabProposal[] = [
  {
    id: 'p-urgent-1',
    eventName: 'Last Minute Warehouse Party',
    artistName: 'DJ Havoc',
    status: 'Pending',
    budget: '1500',
    currency: 'USD',
    sentDate: new Date().toLocaleDateString(),
    paymentType: 'Lump Sum',
    isUrgent: true,
    receiverNote: 'Need a high-energy DJ for tonight!',
    contractData: {
      id: 'c-urgent-1',
      contractType: 'Service Agreement',
      content: '// URGENT DRAFT...',
      lastEditedBy: 'User',
      version: 1,
      status: 'Pending Review',
    },
  },
];

const BookingHub: React.FC<BookingHubProps> = ({ onBlockUser, onOpenExchange, currentUserId }) => {
  const { notify } = useToast();
  const { token, user } = useAuth();
  const [activeTab, setActiveTab] = useState<'create' | 'manage'>('manage');
  const [isGenerating, setIsGenerating] = useState(false);
  const [description, setDescription] = useState('');
  const [showPayment, setShowPayment] = useState(false);
  const [proposalToFund, setProposalToFund] = useState<CollabProposal | null>(null);

  const [isEditorOpen, setIsEditorOpen] = useState(false);
  const [viewingContract, setViewingContract] = useState<SmartContractDraft | null>(null);
  const [currentProposalId, setCurrentProposalId] = useState<string>('');

  const [eventName, setEventName] = useState('');
  const [selectedUser, setSelectedUser] = useState<User | null>(null);
  const [genre, setGenre] = useState('');
  const [rate, setRate] = useState('');
  const [currency, setCurrency] = useState<'USD' | 'ETH' | 'KALA'>('USD');

  const [isUrgent, setIsUrgent] = useState(false);
  const [eventDate, setEventDate] = useState('');
  const [venue, setVenue] = useState('');
  const [receiverNote, setReceiverNote] = useState('');
  const [showDualPayment, setShowDualPayment] = useState(false);

  const [paymentType, setPaymentType] = useState<'Lump Sum' | 'Milestone Based'>('Lump Sum');
  const [milestones, setMilestones] = useState<Milestone[]>([
    { id: 'm1', task: 'Initial Deposit', percentage: 50, status: 'Pending', deadline: new Date().toISOString().split('T')[0] },
    { id: 'm2', task: 'Project Completion', percentage: 50, status: 'Pending', deadline: new Date().toISOString().split('T')[0] },
  ]);

  const [myProposals, setMyProposals] = useState<CollabProposal[]>(MOCK_PROPOSALS);

  const fetchProposals = async () => {
    if (!token) {
      setMyProposals(MOCK_PROPOSALS);
      notify('Showing example proposal. Please log in to see your own proposals.', 'info');
      return;
    }

    try {
      const response = await fetch(`${API_BASE_URL}/api/proposals/collab`, { 
        headers: { 'Authorization': `Bearer ${token}` },
        credentials: 'include',
      });
      if (!response.ok) throw new Error('Failed to fetch proposals.');
      
      const data = await response.json();

      if (data.length === 0) {
        setMyProposals(MOCK_PROPOSALS);
        notify('You have no proposals yet. Showing an example.', 'info');
      } else {
        setMyProposals(data);
      }

    } catch (error) {
      console.error(error);
      notify('Could not load your proposals. Displaying example data.', 'warn');
      setMyProposals(MOCK_PROPOSALS);
    }
  };

  useEffect(() => {
    if (activeTab === 'manage') {
      fetchProposals();
    }
  }, [activeTab, token]);

  const handleAIGenerate = async () => {
    if (!selectedUser || !eventName) {
      notify('Please provide a Proposal Name and select a Recipient first.', 'warn');
      return;
    }
    setIsGenerating(true);
    const prompt = `You are an expert contract assistant for a user named "${user?.name || 'The Proposer'}". The user is creating a proposal to HIRE a service provider, "${selectedUser.name}", for an event/project named "${eventName}".

Your task is to generate a formal proposal draft from the user's perspective, REQUESTING the recipient's services. The draft should clearly outline the services being requested from the recipient.

Include clear terms, conditions, and placeholders for the user to fill in. Use placeholders like [INSERT DATE], [DESCRIBE RECIPIENT'S TASKS], [SPECIFY PAYMENT TERMS FOR RECIPIENT], and [OUTLINE DELIVERABLES FROM RECIPIENT]. The tone should be professional and clear.`;
    try {
      const rawDesc = await runAIGeneration(prompt, token);
      const cleanedDesc = cleanupAIResponse(rawDesc);
      setDescription(cleanedDesc);
      notify('Draft proposal generated by Gemini AI and cleaned.', 'success');
    } catch (error) {
        const message = error instanceof Error ? error.message : "AI generation failed.";
        notify(message, 'error');
    }
    setIsGenerating(false);
  };

  const totalPercentage = milestones.reduce((sum, m) => sum + Number(m.percentage), 0);

  const handleUserSelect = (user: User | null) => {
    setSelectedUser(user);
  };

  const handleMilestoneChange = (index: number, field: keyof Milestone, value: string | number) => {
    const newMilestones = [...milestones];
    if (field === 'percentage') {
        newMilestones[index] = { ...newMilestones[index], [field]: parseFloat(value as string) || 0 };
    } else {
        newMilestones[index] = { ...newMilestones[index], [field]: value };
    }
    setMilestones(newMilestones);
  };

  const addMilestone = () => {
    setMilestones([...milestones, { id: `m${Date.now()}`, task: '', percentage: 0, status: 'Pending', deadline: new Date().toISOString().split('T')[0] }]);
  };

  const removeMilestone = (index: number) => {
    const newMilestones = milestones.filter((_, i) => i !== index);
    setMilestones(newMilestones);
  };

  const handleSendProposal = async () => {
    if (!isFormValid) {
        notify('Please fill all required fields: Proposal Name, Recipient, and Budget.', 'warn');
        return;
    }

    if (!currentUserId || !token) {
      notify('You must be logged in to submit a proposal.', 'error');
      return;
    }
    
    if (!selectedUser || !selectedUser.id) {
        notify('Please select a recipient for the proposal.', 'warn');
        return;
    }

    if (isUrgent && (!eventDate || !venue)) {
      notify('For urgent bookings, please provide both an Event Date and Venue.', 'warn');
      return;
    }

    const contentToCheck = `${eventName} ${genre} ${description} ${receiverNote} ${milestones.map((m) => m.task).join(' ')}`;
    if (checkContentForViolation(contentToCheck)) {
      onBlockUser();
      return;
    }

    if (paymentType === 'Milestone Based' && totalPercentage !== 100) {
      notify('Total milestone percentage must equal 100%.', 'warn');
      return;
    }

    const contractContent = `// DRAFT CONTRACT for ${eventName}\n// Recipient: ${selectedUser.name}\n// Budget: ${rate} ${currency}\n\n${description}`;

    const normalizedPaymentType = paymentType === 'Lump Sum' ? 'Lump Sum' : 'Milestone Based';
    
    const proposalPayload: any = {
      eventName: eventName,
      artistId: selectedUser.id,
      artistName: selectedUser.name,
      budget: rate,
      currency: currency,
      paymentType: normalizedPaymentType,
      milestones: paymentType === 'Milestone Based' ? milestones : [],
      contractContent: contractContent,
      proposerId: currentUserId,
      isUrgent: isUrgent,
      receiverNote: receiverNote,
    };

    if (isUrgent) {
      proposalPayload.eventDate = eventDate;
      proposalPayload.venue = venue;
    }

    try {
      const response = await fetch(`${API_BASE_URL}/api/proposals/collab`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` },
        body: JSON.stringify(proposalPayload),
        credentials: 'include',
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.message || 'Failed to send proposal.');
      }

      notify('Proposal Sent! The recipient will be notified and you can track progress in your dashboard.', 'success');
      await fetchProposals();
      setActiveTab('manage');

      setEventName('');
      setRate('');
      setGenre('');
      setDescription('');
      setSelectedUser(null);
      setIsUrgent(false);
      setEventDate('');
      setVenue('');
      setReceiverNote('');
      setMilestones([
        { id: 'm1', task: 'Initial Deposit', percentage: 50, status: 'Pending', deadline: new Date().toISOString().split('T')[0] },
        { id: 'm2', task: 'Project Completion', percentage: 50, status: 'Pending', deadline: new Date().toISOString().split('T')[0] },
      ]);

    } catch (error) {
      console.error("Error sending proposal:", error);
      const errorMessage = (error as Error).message || "An unknown error occurred while sending the proposal.";
      notify(errorMessage, 'error');
    }
  };

  const handleFundEscrow = (proposal: CollabProposal) => {
    if (!token) {
      notify('Please log in before funding a proposal.', 'error');
      return;
    }
    setProposalToFund(proposal);
    setShowPayment(true);
  };

  const handleOpenContract = (proposal: CollabProposal) => {
    if (proposal.contractData) {
      setViewingContract(proposal.contractData);
      setCurrentProposalId(proposal.id);
      setIsEditorOpen(true);
    }
  };

  const handleUpdateContract = (content: string) => {
    setMyProposals((prev) =>
      prev.map((p) => {
        if (p.id === currentProposalId && p.contractData) {
          return { ...p, contractData: { ...p.contractData, content, lastEditedBy: 'User', version: p.contractData.version + 1 } };
        }
        return p;
      })
    );
    notify('Contract draft updated.', 'info');
  };

  const handleContractStatusChange = (status: 'Active' | 'Negotiation' | 'Rejected', notes?: string) => {
    setMyProposals((prev) =>
      prev.map((p) => {
        if (p.id === currentProposalId && p.contractData) {
          const newStatus = status === 'Active' ? 'Accepted' : status === 'Negotiation' ? 'Negotiation' : 'Rejected';
          return { ...p, status: newStatus, contractData: { ...p.contractData, status, adminNotes: notes } };
        }
        return p;
      })
    );
    notify(`Contract status changed to ${status}`, 'info');
  };

  const isFormValid = eventName && selectedUser && selectedUser.id && rate;

  const sortedProposals = [...myProposals].sort(
    (a, b) => Number(b.isUrgent) - Number(a.isUrgent)
  );

  const transactionForModal: Transaction | null = isFormValid && currentUserId ? {
    id: `temp-tx-${Date.now()}`,
    userId: currentUserId,
    type: 'funding',
    status: 'pending',
    amount: parseFloat(rate),
    currency: currency,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    details: { eventName: eventName },
  } : null;

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div>
          <h2 className="text-2xl font-bold text-white flex items-center gap-2">
            <Briefcase className="text-kala-secondary" /> Proposals & Contracts
          </h2>
          <p className="text-kala-400 text-sm">
            Create, negotiate, and fund proposals for any user on the portal.
          </p>
        </div>

        <div className="flex bg-kala-800 p-1 rounded-lg border border-kala-700">
          <button
            onClick={() => setActiveTab('manage')}
            className={`px-4 py-2 rounded-md text-sm font-bold transition-all flex items-center gap-2 ${
              activeTab === 'manage'
                ? 'bg-kala-secondary text-kala-900 shadow-lg'
                : 'text-kala-400 hover:text-white'
            }`}
          >
            <FileText className="w-4 h-4" /> Manage & Fund
            {myProposals.some(
              (p) =>
                p.status === 'Accepted' ||
                p.status === 'Negotiation' ||
                p.isUrgent
            ) && (
              <span
                className={`w-2 h-2 rounded-full ${myProposals.some((p) => p.isUrgent) ? 'bg-red-500 animate-pulse' : 'bg-yellow-500'}`}
              ></span>
            )}
          </button>
          <button
            onClick={() => setActiveTab('create')}
            className={`px-4 py-2 rounded-md text-sm font-bold transition-all flex items-center gap-2 ${
              activeTab === 'create'
                ? 'bg-kala-secondary text-kala-900 shadow-lg'
                : 'text-kala-400 hover:text-white'
            }`}
          >
            <Send className="w-4 h-4" /> New Proposal
          </button>
        </div>
      </div>

      {activeTab === 'create' ? (
        <div className="grid grid-cols-1 xl:grid-cols-3 gap-6 animate-in fade-in">
          <div className="xl:col-span-2 bg-kala-800/50 backdrop-blur-md border border-kala-700 rounded-xl p-8">
            <div className="space-y-8">
              <div className="bg-red-900/20 border border-red-500/30 rounded-lg p-3 flex items-start gap-3">
                <ShieldAlert className="w-5 h-5 text-red-400 shrink-0 mt-0.5" />
                <p className="text-xs text-red-200">
                  {MODERATION_WARNING_TEXT}
                </p>
              </div>

              <div>
                <h3 className="text-sm font-bold text-kala-500 uppercase tracking-wider mb-4 border-b border-kala-700 pb-2">
                  1. Proposal Details
                </h3>
                <div className="mb-4">
                  <label className="block text-sm text-kala-300 mb-1 font-medium">
                    Proposal / Project Name
                  </label>
                  <input
                    type="text"
                    value={eventName}
                    onChange={(e) => setEventName(e.target.value)}
                    className="w-full bg-kala-900 border border-kala-700 rounded-lg px-4 py-2.5 text-white focus:ring-1 focus:ring-kala-secondary outline-none"
                    placeholder="e.g. Album Art Design Contract"
                  />
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <div>
                    <label className="block text-sm text-kala-300 mb-1 font-medium">
                      Recipient (Service Provider)
                    </label>
                    <UserSearch onSelectUser={handleUserSelect} selectedUserName={selectedUser?.name} />
                  </div>
                  <div>
                    <label className="block text-sm text-kala-300 mb-1 font-medium">
                      Category / Theme
                    </label>
                    <input
                      type="text"
                      value={genre}
                      onChange={(e) => setGenre(e.target.value)}
                      className="w-full bg-kala-900 border border-kala-700 rounded-lg px-4 py-2.5 text-white focus:ring-1 focus:ring-kala-secondary outline-none"
                      placeholder="e.g. Graphic Design"
                    />
                  </div>
                </div>
                <div className="mt-4">
                  <label className="block text-sm text-kala-300 mb-1 font-medium">
                    Note for Recipient (Optional)
                  </label>
                  <div className="relative">
                    <MessageSquare className="absolute left-3 top-2.5 w-4 h-4 text-kala-500" />
                    <input
                      type="text"
                      value={receiverNote}
                      onChange={(e) => setReceiverNote(e.target.value)}
                      className="w-full bg-kala-900 border-kala-700 rounded-lg pl-10 pr-4 py-2.5 text-white focus:ring-1 focus:ring-kala-secondary outline-none"
                      placeholder="e.g. Loved your portfolio, let's collaborate!"
                    />
                  </div>
                </div>
                <div className="mt-4 flex items-center">
                  <input
                    type="checkbox"
                    id="isUrgent"
                    checked={isUrgent}
                    onChange={(e) => setIsUrgent(e.target.checked)}
                    className="h-4 w-4 rounded border-kala-600 bg-kala-800 text-kala-secondary focus:ring-kala-secondary"
                  />
                  <label htmlFor="isUrgent" className="ml-2 text-sm font-medium text-kala-300">
                    Mark as Urgent (requires specific date & location if applicable)
                  </label>
                </div>

                {isUrgent && (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mt-4 p-4 bg-red-900/20 border border-red-500/30 rounded-lg animate-in fade-in">
                        <div>
                            <label className="block text-sm text-red-300 mb-1 font-medium flex items-center gap-2"><Calendar className="w-4 h-4"/>Target Date</label>
                            <input
                                type="date"
                                value={eventDate}
                                onChange={(e) => setEventDate(e.target.value)}
                                className="w-full bg-kala-900 border-kala-700 rounded px-2 py-1.5 text-sm mt-1 focus:ring-1 focus:ring-kala-secondary outline-none"
                            />
                        </div>
                        <div>
                            <label className="block text-sm text-red-300 mb-1 font-medium flex items-center gap-2"><MapPin className="w-4 h-4"/>Location/Venue</label>
                            <input
                                type="text"
                                value={venue}
                                onChange={(e) => setVenue(e.target.value)}
                                placeholder="e.g. Remote / Online"
                                className="w-full bg-kala-900 border-kala-700 rounded px-2 py-1.5 text-sm mt-1 focus:ring-1 focus:ring-kala-secondary outline-none"
                            />
                        </div>
                    </div>
                )}
              </div>

              <div>
                <h3 className="text-sm font-bold text-kala-500 uppercase tracking-wider mb-4 border-b border-kala-700 pb-2">
                  2. Scope & Payment
                </h3>
                <div className="mb-4">
                  <label className="block text-sm text-kala-300 mb-1 flex justify-between">
                    <span>
                      Scope of Work / Proposal Draft
                    </span>
                    <button
                      onClick={handleAIGenerate}
                      disabled={isGenerating || !selectedUser || !eventName}
                      className="text-xs text-kala-secondary hover:text-purple-400 flex items-center gap-1 transition-colors disabled:opacity-50"
                    >
                      {isGenerating ? (
                        <Loader2 className="w-3 h-3 animate-spin" />
                      ) : (
                        <Sparkles className="w-3 h-3" />
                      )}
                      {isGenerating
                        ? 'Generating...'
                        : 'Auto-Generate with Gemini'}
                    </button>
                  </label>
                  <textarea
                    rows={12}
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    className="w-full bg-kala-900 border border-kala-700 rounded-lg px-4 py-2 text-white focus:ring-1 focus:ring-kala-secondary outline-none resize-y font-mono text-sm"
                    placeholder="Clearly define the work to be done, deliverables, and timelines. Or, click Auto-Generate to create a detailed draft."
                  />
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-4">
                  <div className="relative">
                    <label className="block text-sm text-kala-300 mb-1 font-medium">
                      Budget / Rate
                    </label>
                    <DollarSign className="absolute left-3 top-9 w-4 h-4 text-kala-500" />
                    <input
                      type="number"
                      value={rate}
                      onChange={(e) => setRate(e.target.value)}
                      className="w-full bg-kala-900 border border-kala-700 rounded-lg pl-10 pr-4 py-2.5 text-white focus:ring-1 focus:ring-kala-secondary outline-none"
                      placeholder="1000"
                    />
                  </div>
                  <div>
                    <label className="block text-sm text-kala-300 mb-1 font-medium">
                      Currency
                    </label>
                    <div className="relative">
                      <Coins className="absolute left-3 top-9 w-4 h-4 text-kala-500" />
                      <select
                        value={currency}
                        onChange={(e) =>
                          setCurrency(e.target.value as 'USD' | 'ETH' | 'KALA')
                        }
                        className="w-full bg-kala-900 border border-kala-700 rounded-lg pl-10 pr-4 py-2.5 text-white focus:ring-1 focus:ring-kala-secondary outline-none appearance-none"
                      >
                        <option value="USD">USD (Fiat)</option>
                        <option value="ETH">ETH (Crypto)</option>
                        <option value="KALA">KALA (DAO Token)</option>
                      </select>
                    </div>
                  </div>
                  <div>
                    <label className="block text-sm text-kala-300 mb-1 font-medium">
                      Payout Mode
                    </label>
                    <select
                      value={paymentType}
                      onChange={(e) =>
                        setPaymentType(
                          e.target.value as 'Lump Sum' | 'Milestone Based'
                        )
                      }
                      className="w-full bg-kala-900 border border-kala-700 rounded-lg px-4 py-2.5 text-white focus:ring-1 focus:ring-kala-secondary outline-none appearance-none"
                    >
                      <option value="Lump Sum">Lump Sum Escrow</option>
                      <option value="Milestone Based">Milestone Based</option>
                    </select>
                  </div>
                </div>

                {paymentType === 'Milestone Based' && (
                  <div className="space-y-4 pt-4 mt-4 border-t border-kala-700">
                    <div className="flex justify-between items-center">
                      <h4 className="text-md font-semibold text-kala-200">Define Milestones</h4>
                      <button onClick={addMilestone} className="text-sm text-kala-secondary font-bold flex items-center gap-1">
                        <Plus className="w-4 h-4"/> Add Milestone
                      </button>
                    </div>
                    {milestones.map((milestone, index) => (
                      <div key={index} className="grid grid-cols-12 gap-3 items-center bg-kala-900/50 p-3 rounded-lg">
                        <div className="col-span-4">
                          <label className="text-xs text-kala-400">Task for Recipient</label>
                          <input
                            type="text"
                            value={milestone.task}
                            onChange={(e) => handleMilestoneChange(index, 'task', e.target.value)}
                            className="w-full bg-kala-800 border-kala-700 rounded px-2 py-1.5 text-sm mt-1 focus:ring-1 focus:ring-kala-secondary outline-none"
                            placeholder={`Milestone ${index + 1}`}
                          />
                        </div>
                        <div className="col-span-3">
                          <label className="text-xs text-kala-400">Payout %</label>
                          <input
                            type="number"
                            value={milestone.percentage}
                            onChange={(e) => handleMilestoneChange(index, 'percentage', e.target.value)}
                            className="w-full bg-kala-800 border-kala-700 rounded px-2 py-1.5 text-sm mt-1 focus:ring-1 focus:ring-kala-secondary outline-none"
                            placeholder="e.g. 50"
                          />
                        </div>
                        <div className="col-span-4">
                          <label className="text-xs text-kala-400">Deadline</label>
                          <input
                            type="date"
                            value={milestone.deadline || ''}
                            onChange={(e) => handleMilestoneChange(index, 'deadline', e.target.value)}
                            className="w-full bg-kala-800 border-kala-700 rounded px-2 py-1.5 text-sm mt-1 focus:ring-1 focus:ring-kala-secondary outline-none"
                          />
                        </div>
                        <div className="col-span-1 flex items-end">
                          <button onClick={() => removeMilestone(index)} className="text-red-500 hover:text-red-400 p-2 rounded-full bg-kala-800 mt-5">
                            <Trash2 className="w-4 h-4"/>
                          </button>
                        </div>
                      </div>
                    ))}
                    <div className="flex justify-end items-center mt-2">
                        <div className={`text-sm font-bold ${totalPercentage === 100 ? 'text-green-500' : 'text-red-500'}`}>
                            Total: {totalPercentage}%
                        </div>
                    </div>
                  </div>
                )}

                <div className="flex justify-between items-center mt-6">
                   <button
                        onClick={() => {
                            if (isFormValid) {
                                setShowDualPayment(true);
                            } else {
                                notify('Please fill name, recipient, and budget to see payment options.', 'warn');
                            }
                        }}
                        className="text-xs text-kala-secondary hover:text-white font-bold flex items-center gap-1 bg-kala-900 px-3 py-1.5 rounded border border-kala-700 hover:border-kala-500 transition-colors"
                    >
                        <RefreshCw className="w-3 h-3" /> Payment Options
                    </button>
                  {onOpenExchange && (
                    <button
                      onClick={onOpenExchange}
                      className="text-xs text-kala-secondary hover:text-white font-bold flex items-center gap-1 bg-kala-900 px-3 py-1.5 rounded border border-kala-700 hover:border-kala-500 transition-colors"
                    >
                      <RefreshCw className="w-3 h-3" /> Need to swap for{' '}
                      {currency}?
                    </button>
                  )}
                </div>
              </div>

              <div className="pt-8 mt-8 border-t border-kala-700">
                <p className="text-xs text-kala-400 mb-4 flex items-center gap-2">
                  <AlertCircle className="w-4 h-4" />
                  Note: Funds are not deducted now. A smart contract draft will
                  be created for Admin review.
                </p>
                <button
                  onClick={handleSendProposal}
                  disabled={!isFormValid}
                  className="w-full bg-gradient-to-r from-kala-secondary to-purple-600 text-white font-bold py-4 rounded-xl hover:opacity-90 transition-opacity shadow-lg shadow-purple-900/20 text-lg flex items-center justify-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  <Send className="w-5 h-5" /> Send Proposal & Create Draft
                </button>
              </div>
            </div>
          </div>

          <div className="space-y-6">
            <div className="bg-gradient-to-br from-indigo-900/50 to-kala-900 border border-indigo-700/30 rounded-xl p-6">
              <h3 className="text-lg font-semibold text-white mb-2">
                Smart Contract Flow
              </h3>
              <ul className="text-sm text-indigo-200/80 space-y-3">
                <li className="flex gap-2">
                  <span className="bg-indigo-500/20 text-indigo-400 w-5 h-5 rounded-full flex items-center justify-center text-xs font-bold">
                    1
                  </span>
                  <span>
                    Draft Proposal. This generates a legal/code wrapper.
                  </span>
                </li>
                <li className="flex gap-2">
                  <span className="bg-indigo-500/20 text-indigo-400 w-5 h-5 rounded-full flex items-center justify-center text-xs font-bold">
                    2
                  </span>
                  <span>
                    Admin reviews and approves/edits terms (Safety check).
                  </span>
                </li>
                <li className="flex gap-2">
                  <span className="bg-indigo-500/20 text-indigo-400 w-5 h-5 rounded-full flex items-center justify-center text-xs font-bold">
                    3
                  </span>
                  <span>
                    Negotiation: You can accept Admin edits or request changes.
                  </span>
                </li>
                <li className="flex gap-2">
                  <span className="bg-indigo-500/20 text-indigo-400 w-5 h-5 rounded-full flex items-center justify-center text-xs font-bold">
                    4
                  </span>
                  <span>Contract Sealed. Escrow funded.</span>
                </li>
              </ul>
            </div>
          </div>
        </div>
      ) : (
        <div className="space-y-6 animate-in slide-in-from-right-4 fade-in">
          {sortedProposals.map((prop) => (
            <div
              key={prop.id}
              className={`bg-kala-800/50 border rounded-xl p-6 transition-colors ${prop.isUrgent ? 'border-red-500/50 hover:border-red-400 shadow-lg shadow-red-900/10' : 'border-kala-700 hover:border-kala-500'}`}
            >
              <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 mb-4">
                <div>
                  <div className="flex items-center gap-2 mb-1 flex-wrap">
                    {prop.isUrgent && (
                      <span className="px-2 py-0.5 rounded text-xs font-bold border uppercase tracking-wider bg-red-500/10 text-red-400 border-red-500/20 flex items-center gap-1 animate-pulse">
                        <Zap className="w-3 h-3" />
                        Urgent Request
                      </span>
                    )}
                    <span
                      className={`px-2 py-0.5 rounded text-xs font-bold border uppercase tracking-wider ${
                        prop.status === 'Accepted'
                          ? 'bg-green-500/10 text-green-400 border-green-500/20'
                          : prop.status === 'Rejected'
                            ? 'bg-red-500/10 text-red-400 border-red-500/20'
                            : prop.status === 'Negotiation'
                              ? 'bg-orange-500/10 text-orange-400 border-orange-500/20'
                              : prop.status === 'Funded'
                                ? 'bg-blue-500/10 text-blue-400 border-blue-500/20'
                                : 'bg-yellow-500/10 text-yellow-400 border-yellow-500/20'
                      }`}
                    >
                      {prop.status}
                    </span>
                    <span className="text-xs text-kala-500">
                      Sent: {prop.sentDate}
                    </span>
                  </div>
                  <h3 className="text-xl font-bold text-white">
                    {prop.eventName}
                  </h3>
                  <p className="text-sm text-kala-400">
                    To:{' '}
                    <span className="text-white font-medium">
                      {prop.artistName}
                    </span>
                  </p>
                </div>
                <div className="text-right">
                  <div className="text-2xl font-mono text-white font-bold">
                    {prop.budget} {prop.currency}
                  </div>
                  <div className="text-xs text-kala-500">
                    {prop.paymentType}
                  </div>
                </div>
              </div>

              {prop.receiverNote && (
                <div className="border-t border-kala-700/50 pt-3 mt-3 text-sm">
                  <p className="text-kala-400 font-medium flex items-center gap-2">
                    <MessageSquare className="w-4 h-4 text-kala-500" /> Note from sender:
                  </p>
                  <p className="text-kala-300 pl-6 italic">{`"${prop.receiverNote}"`}</p>
                </div>
              )}

              {prop.status === 'Negotiation' && (
                <div className="bg-orange-500/10 border border-orange-500/30 p-3 rounded-lg flex justify-between items-center mb-4">
                  <div className="flex items-center gap-2">
                    <FileCode className="w-4 h-4 text-orange-400" />
                    <span className="text-sm text-orange-200">
                      Admin has modified the contract terms. Action Required.
                    </span>
                  </div>
                  <button
                    onClick={() => handleOpenContract(prop)}
                    className="text-xs bg-orange-500 hover:bg-orange-400 text-white px-3 py-1.5 rounded font-bold transition-colors"
                  >
                    Review & Accept
                  </button>
                </div>
              )}

              <div className="flex flex-wrap items-center justify-between gap-4 border-t border-kala-700 pt-4">
                <div className="flex gap-2">
                  {prop.contractData && (
                    <button
                      onClick={() => handleOpenContract(prop)}
                      className="text-xs bg-kala-900 hover:bg-kala-700 text-kala-300 px-3 py-2 rounded flex items-center gap-2 border border-kala-700"
                    >
                      <FileCode className="w-3 h-3" /> View Contract{' '}
                      {prop.contractData.lastEditedBy === 'Admin' && (
                        <span className="text-orange-400 text-[10px]">
                          (Edited)
                        </span>
                      )}
                    </button>
                  )}
                </div>

                <div>
                  {prop.status === 'Accepted' && (
                    <button
                      onClick={() => handleFundEscrow(prop)}
                      className="bg-green-600 hover:bg-green-500 text-white font-bold px-6 py-2 rounded-lg transition-colors flex items-center gap-2 shadow-lg shadow-green-900/20"
                    >
                      <DollarSign className="w-4 h-4" /> Fund Escrow Now
                    </button>
                  )}
                  {prop.status === 'Funded' && (
                    <button
                      disabled
                      className="bg-kala-700 text-kala-400 font-bold px-6 py-2 rounded-lg flex items-center gap-2 cursor-not-allowed"
                    >
                      <CheckCircle className="w-4 h-4" /> Contract Active
                    </button>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {showPayment && proposalToFund && (
        <PaymentGateway
          amount={proposalToFund.budget}
          currency={proposalToFund.currency || 'USD'}
          itemDescription={`Escrow Funding for ${proposalToFund.eventName}`}
          onSuccess={(method) => {
            setMyProposals((prev) =>
              prev.map((p) =>
                p.id === proposalToFund.id ? { ...p, status: 'Funded' } : p
              )
            );
            notify(
              `Escrow Funded via ${method}! Smart Contract Deployed.`,
              'success'
            );
            setShowPayment(false);
            setProposalToFund(null);
          }}
          onCancel={() => {
            setShowPayment(false);
            setProposalToFund(null);
          }}
          token={token}
		  userId={currentUserId}
        />
      )}

      {showDualPayment && transactionForModal && (
        <DualPaymentModal
          onClose={() => setShowDualPayment(false)}
          onSuccess={() => {
            notify('Payment action completed!', 'success');
            setShowDualPayment(false);
          }}
          onCancel={() => setShowDualPayment(false)}
          transaction={transactionForModal}
          serviceName={transactionForModal.details.eventName}
          token={token}
        />
      )}

      {isEditorOpen && viewingContract && (
        <ContractEditor
          contract={viewingContract}
          userRole={UserRole.ARTIST} /* This should be dynamic based on user */
          isReadOnly={false}
          onClose={() => setIsEditorOpen(false)}
          onSave={handleUpdateContract}
          onStatusChange={handleContractStatusChange}
          onBlockUser={onBlockUser}
        />
      )}
    </div>
  );
};

export default BookingHub;
