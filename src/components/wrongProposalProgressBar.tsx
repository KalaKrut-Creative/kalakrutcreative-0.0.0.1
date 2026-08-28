import React from 'react';
import { CollabProposal, ProposalStatus } from '@/types';
import { CheckCircle, Clock, XCircle, FileText, MessageSquare, DollarSign, Loader2, ShieldCheck, User, Calendar, MapPin, AlertTriangle } from 'lucide-react';
import { cn } from '@/lib/utils';
import { useAuth } from '@/contexts/AuthContext';

interface ProposalProgressBarProps {
  proposal: CollabProposal;
  onAction: (proposalId: string, action: string, body?: any) => void;
  onFund: (proposal: CollabProposal) => void;
  onViewContract: (proposal: CollabProposal) => void;
  onNegotiate: (proposal: CollabProposal) => void;
}

const statusConfig = {
  [ProposalStatus.PENDING]: { icon: Clock, color: 'text-yellow-400', bgColor: 'bg-yellow-900/30', label: 'Pending' },
  [ProposalStatus.NEGOTIATION]: { icon: MessageSquare, color: 'text-blue-400', bgColor: 'bg-blue-900/30', label: 'Negotiation' },
  [ProposalStatus.ACCEPTED]: { icon: CheckCircle, color: 'text-green-400', bgColor: 'bg-green-900/30', label: 'Accepted & Funded' },
  [ProposalStatus.REJECTED]: { icon: XCircle, color: 'text-red-400', bgColor: 'bg-red-900/30', label: 'Rejected' },
  [ProposalStatus.IN_REVIEW]: { icon: ShieldCheck, color: 'text-purple-400', bgColor: 'bg-purple-900/30', label: 'Admin Review' },
};

const ProposalProgressBar: React.FC<ProposalProgressBarProps> = ({
  proposal,
  onAction,
  onFund,
  onViewContract,
  onNegotiate,
}) => {
  const { user: currentUser } = useAuth();
  const StatusIcon = statusConfig[proposal.status]?.icon || AlertTriangle;
  const statusColor = statusConfig[proposal.status]?.color || 'text-gray-400';
  const statusBgColor = statusConfig[proposal.status]?.bgColor || 'bg-gray-800';
  const statusLabel = statusConfig[proposal.status]?.label || 'Unknown';

  const isProposer = currentUser?.id === proposal.proposerId;
  const isRecipient = currentUser?.id === proposal.artistId;
  const isActionable = proposal.status === ProposalStatus.NEGOTIATION || proposal.status === ProposalStatus.PENDING;
  const canFund = isProposer && proposal.status === ProposalStatus.ACCEPTED && !proposal.isFunded;
  const canNegotiate = (isProposer || isRecipient) && (proposal.status === ProposalStatus.PENDING || proposal.status === ProposalStatus.NEGOTIATION);

  const canInteract = !!currentUser;

  return (
    <div className={cn(
      "bg-kala-800/50 border rounded-xl overflow-hidden transition-all duration-300",
      proposal.isUrgent ? "border-red-500/50 hover:shadow-red-500/10 hover:border-red-500/80" : "border-kala-700 hover:shadow-lg hover:border-kala-600"
    )}>
      <div className="p-4 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex-grow">
          <div className="flex items-center gap-3 mb-2">
            {proposal.isUrgent && <AlertTriangle className="w-5 h-5 text-red-400 animate-pulse"/>}
            <h3 className="font-bold text-lg text-white">{proposal.eventName}</h3>
          </div>
          <div className="flex items-center gap-4 text-xs text-kala-400">
            <div className="flex items-center gap-1.5">
                <User className="w-3.5 h-3.5"/>
                <span>{isProposer ? `To: ${proposal.artistName}` : `From: ${proposal.proposerName || 'A Proposer'}`}</span>
            </div>
            {proposal.eventDate && (
                <div className="flex items-center gap-1.5">
                    <Calendar className="w-3.5 h-3.5"/>
                    <span>{new Date(proposal.eventDate).toLocaleDateString()}</span>
                </div>
            )}
            {proposal.venue && (
                <div className="flex items-center gap-1.5">
                    <MapPin className="w-3.5 h-3.5"/>
                    <span>{proposal.venue}</span>
                </div>
            )}
          </div>
        </div>

        <div className="flex flex-col md:flex-row items-stretch md:items-center gap-3">
            <div className={cn("px-3 py-1.5 rounded-full flex items-center gap-2 text-sm font-semibold", statusBgColor, statusColor)}>
                <StatusIcon className="w-4 h-4" />
                <span>{statusLabel}</span>
            </div>
             <div className="flex items-center gap-2 text-lg font-bold text-white bg-kala-900/50 px-4 py-1.5 rounded-full border border-kala-700">
                <DollarSign className="w-4 h-4 text-green-400"/>
                <span>{proposal.budget}</span>
                <span className="text-xs text-kala-400">{proposal.currency}</span>
            </div>
        </div>
      </div>

      <div className="bg-kala-900/50 px-4 py-2.5 flex flex-wrap items-center justify-end gap-3">
          <button 
            onClick={() => onViewContract(proposal)}
            disabled={!canInteract}
            className="btn-secondary text-xs disabled:opacity-50 disabled:cursor-not-allowed">
              <FileText className="w-3.5 h-3.5"/> View Contract
          </button>
          
          {canNegotiate && (
            <button 
              onClick={() => onNegotiate(proposal)}
              disabled={!canInteract}
              className="btn-secondary text-xs disabled:opacity-50 disabled:cursor-not-allowed">
                <MessageSquare className="w-3.5 h-3.5"/> Chat / Negotiate
            </button>
          )}

          {isRecipient && isActionable && (
              <button disabled={!canInteract} onClick={() => onAction(proposal.id, 'accept')} className="btn-primary text-xs disabled:opacity-50"><CheckCircle className="w-3.5 h-3.5"/> Accept</button>
          )}
          {isRecipient && isActionable && (
              <button disabled={!canInteract} onClick={() => onAction(proposal.id, 'reject')} className="btn-danger text-xs disabled:opacity-50"><XCircle className="w-3.5 h-3.5"/> Reject</button>
          )}
          {canFund && (
            <button disabled={!canInteract} onClick={() => onFund(proposal)} className="btn-primary text-xs animate-pulse disabled:opacity-50"><DollarSign className="w-3.5 h-3.5"/> Fund Escrow</button>
          )}
      </div>
    </div>
  );
};

export default ProposalProgressBar;
