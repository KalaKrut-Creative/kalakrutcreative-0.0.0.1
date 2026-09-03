import React, { useState, useMemo } from 'react';
import {
  FileClock,
  UserCheck,
  MessageSquare,
  Check,
  DollarSign,
  PackageCheck,
  Sparkles,
  XCircle,
  ChevronDown,
  ChevronUp,
  AlertCircle,
  FileText,
  Send,
  Edit
} from 'lucide-react';
import { CollabProposal, ProposalStatus, UserRole, EscrowStatus } from '@/types';
import { useAuth } from '@/contexts/AuthContext';
import { cn } from '@/lib/utils';
import { Badge } from '@/components/ui/Badge';

interface ProposalProgressBarProps {
  proposal: CollabProposal;
  onAction: (proposalId: string, action: string, payload?: any) => void;
  onFund: (proposal: CollabProposal) => void; 
  onViewContract: (proposal: CollabProposal) => void;
  onNegotiate: (proposal: CollabProposal) => void;
}

const STAGES = [
  { id: ProposalStatus.DRAFT, name: 'Draft & Negotiate', icon: Edit, description: "The proposal is being drafted. Terms can be negotiated between the proposer and recipient." },
  { id: ProposalStatus.PENDING, name: 'Admin Review', icon: FileClock, description: "The proposal is awaiting admin approval. Admins will review within 48 hours." },
  { id: ProposalStatus.ACTIVE, name: 'Recipient Action', icon: UserCheck, description: "The proposal has been sent to the recipient, who can now accept, reject or negotiate." },
  { id: ProposalStatus.ACCEPTED, name: 'Accepted & Pending Fund', icon: Check, description: "The proposal is accepted. Proposer must now fund the escrow to activate the contract." },
  { id: ProposalStatus.FUNDED, name: 'Funded & Active', icon: DollarSign, description: "Escrow is funded. The work can now begin." },
  { id: ProposalStatus.FULFILLED, name: 'Work Submitted', icon: PackageCheck, description: "The recipient has marked the work as complete and is awaiting final payment release." },
  { id: ProposalStatus.EXECUTED, name: 'Complete', icon: Sparkles, description: "The payment has been released, and the contract is now complete." },
];

const TERMINAL_STAGES = [ProposalStatus.REJECTED, ProposalStatus.DENIED];

const getEffectiveStage = (proposal: CollabProposal): ProposalStatus => {
  if (proposal.status === ProposalStatus.ACCEPTED && proposal.escrow?.status === EscrowStatus.FUNDED) {
    return ProposalStatus.FUNDED;
  }
  if (proposal.status === ProposalStatus.NEGOTIATION) return ProposalStatus.DRAFT;
  return proposal.status as ProposalStatus;
};

const ProposalProgressBar: React.FC<ProposalProgressBarProps> = ({ proposal, onAction, onFund, onViewContract, onNegotiate }) => {
  const { currentUser: user } = useAuth();
  const [isExpanded, setIsExpanded] = useState(true);

  const effectiveStatus = useMemo(() => getEffectiveStage(proposal), [proposal]);
  const currentStageIndex = STAGES.findIndex(s => s.id === effectiveStatus);
  const isTerminal = TERMINAL_STAGES.includes(proposal.status as ProposalStatus);

  const isAdmin = user?.role === UserRole.ADMIN || user?.role === UserRole.SYSTEM_ADMIN_LIVE;
  const isProposer = proposal.proposerId === user?.id;
  const isRecipient = proposal.artistId === user?.id;

  const renderActions = () => {
    const ActionButton: React.FC<{onClick: () => void, children: React.ReactNode, className?: string, variant?: 'primary' | 'secondary' | 'destructive', disabled?: boolean}> = ({onClick, children, className, variant = 'primary', disabled}) => (
        <button onClick={onClick} disabled={disabled} className={cn(
            'btn-sm',
            {'btn-primary': variant === 'primary'},
            {'btn-secondary': variant === 'secondary'},
            {'btn-destructive': variant === 'destructive'},
            className
        )}>{children}</button>
    );

    switch (proposal.status) {
      case ProposalStatus.DRAFT:
      case ProposalStatus.NEGOTIATION:
        if (isProposer || isRecipient) {
          return (
            <div className="flex gap-2">
              <ActionButton onClick={() => onNegotiate(proposal)} variant="secondary"><Edit className="w-4 h-4 mr-1"/>Draft / Negotiate</ActionButton>
              {isProposer && <ActionButton onClick={() => onAction(proposal.id, 'submit')} variant="primary"><Send className="w-4 h-4 mr-1"/>Submit</ActionButton>}
            </div>
          );
        }
        return <p className="text-sm text-kala-400">Waiting for proposal updates.</p>;

      case ProposalStatus.PENDING:
        if (isAdmin) {
          return (
            <div className="flex gap-2">
              <ActionButton onClick={() => onAction(proposal.id, 'approve')} className="bg-green-600 hover:bg-green-500"><Check className="w-4 h-4 mr-1"/>Approve</ActionButton>
              <ActionButton onClick={() => onAction(proposal.id, 'deny')} variant="destructive"><XCircle className="w-4 h-4 mr-1"/>Deny</ActionButton>
            </div>
          );
        }
        return <p className="text-sm text-kala-400 italic">Admin review is pending...</p>;
      
      case ProposalStatus.ACTIVE:
        if (isRecipient) {
            return (
                <div className="flex gap-2 animate-pulse">
                    <ActionButton onClick={() => onAction(proposal.id, 'respond', { response: 'ACCEPTED' })} className="bg-green-600 hover:bg-green-500"><Check className="w-4 h-4 mr-1"/>Accept</ActionButton>
                    <ActionButton onClick={() => onAction(proposal.id, 'respond', { response: 'REJECTED' })} variant="destructive"><XCircle className="w-4 h-4 mr-1"/>Reject</ActionButton>
                </div>
            );
        }
        return <p className="text-sm text-kala-400">Waiting for {proposal.artistName} to respond.</p>;

      case ProposalStatus.ACCEPTED:
        if (isProposer) {
            return <ActionButton onClick={() => onFund(proposal)}><DollarSign className="w-4 h-4 mr-1"/>Fund Escrow</ActionButton>
        }
        return <p className="text-sm text-kala-400">Waiting for proposer to fund the escrow.</p>;

      case ProposalStatus.FUNDED:
          if (isRecipient) {
            return <ActionButton onClick={() => onAction(proposal.id, 'fulfill')}><PackageCheck className="w-4 h-4 mr-1"/>Mark as Fulfilled</ActionButton>
          }
          return <p className="text-sm text-kala-400">Work in progress. Recipient marks as complete.</p>;
      
      case ProposalStatus.FULFILLED:
        return isProposer ? (
            <ActionButton onClick={() => onAction(proposal.id, 'release')}><PackageCheck className="w-4 h-4 mr-1"/>Release Payment</ActionButton>
        ) : <p className="text-sm text-kala-400">Work submitted. Waiting for proposer to release funds.</p>;

      case ProposalStatus.EXECUTED:
          return <p className="text-sm text-green-400 font-bold">This contract is complete!</p>;

      default:
         return <p className="text-sm text-kala-400">{STAGES.find(s => s.id === effectiveStatus)?.description || "No action required."}</p>;
    }
  };

  if (isTerminal) {
    return (
       <div className="p-4 bg-kala-800/60 rounded-xl border border-red-500/30">
         <div className="flex justify-between items-center">
            <div>
                <h4 className="font-bold text-white">{proposal.eventName}</h4>
                <p className="text-sm text-kala-400">To: {proposal.artistName}</p>
            </div>
            <div className="flex items-center gap-2 text-red-400">
                <XCircle className="w-6 h-6"/>
                <span className="text-lg font-bold">{proposal.status === ProposalStatus.DENIED ? 'Denied by Admin' : 'Rejected by Recipient'}</span>
            </div>
         </div>
       </div>
    );
  }
  
  const currentStageDetails = STAGES[currentStageIndex];

  return (
    <div className={cn("bg-kala-800/60 backdrop-blur-sm border rounded-xl p-5 transition-all", isExpanded ? "border-kala-600" : "border-kala-700 hover:border-kala-600")}>
        <div className="flex justify-between items-start cursor-pointer" onClick={() => setIsExpanded(!isExpanded)}>
            <div>
                 <h4 className="text-lg font-bold text-white">{proposal.eventName}</h4>
                 <p className="text-sm text-kala-400">To: {proposal.artistName}</p>
            </div>
            <div className="flex items-center gap-4 text-right shrink-0">
                 <div>
                    <p className='text-xl font-mono font-bold text-white'>{proposal.budget} {proposal.currency}</p>
                    <p className='text-xs text-kala-400'>{proposal.paymentType}</p>
                 </div>
                 <div>
                    {proposal.isUrgent && <Badge variant="destructive" className="mb-1">URGENT</Badge>}
                    <p className="font-bold text-kala-200">{currentStageDetails?.name || 'Unknown Stage'}</p>
                 </div>
                <button className="text-kala-400 hover:text-white">
                    {isExpanded ? <ChevronUp/> : <ChevronDown/>}
                </button>
            </div>
        </div>

        {isExpanded && (
            <div className="mt-6 animate-in fade-in duration-300">
                <div className="flex items-start">
                    {STAGES.flatMap((stage, index) => {
                        const isCompleted = currentStageIndex > index;
                        const isCurrent = currentStageIndex === index;
                        const stageNode = (
                            <div key={stage.id} className="flex flex-col items-center gap-2 text-center w-28">
                                <div className={cn("w-11 h-11 rounded-full flex items-center justify-center border-2 transition-all", {
                                    "bg-green-500/20 border-green-500 text-green-400": isCompleted,
                                    "bg-blue-500/20 border-blue-500 text-blue-400 shadow-lg shadow-blue-900/40 animate-pulse": isCurrent,
                                    "bg-kala-800 border-kala-700 text-kala-500": !isCompleted && !isCurrent,
                                })}>
                                    <stage.icon className="w-5 h-5"/>
                                </div>
                                <p className={cn("text-xs font-semibold leading-tight", {
                                     "text-green-400": isCompleted,
                                     "text-blue-400": isCurrent,
                                     "text-kala-500": !isCompleted && !isCurrent
                                })}>{stage.name}</p>
                            </div>
                        );
                        const connectorNode = index < STAGES.length - 1 ? (
                            <div key={`${stage.id}-connector`} className={cn("flex-1 h-1 mt-5", isCompleted ? "bg-green-600" : "bg-kala-700")}></div>
                        ) : null;
                        return [stageNode, connectorNode];
                    })}
                </div>

                {currentStageDetails && (
                    <div className="mt-6 p-4 bg-kala-900/70 rounded-lg border border-kala-700">
                        <div className="flex justify-between items-center">
                            <div>
                                <h5 className="font-bold text-white flex items-center gap-2">
                                    Next Step: <span className="text-blue-400">{currentStageDetails.name}</span>
                                </h5>
                                <p className="text-sm text-kala-300 mt-1">{currentStageDetails.description}</p>
                            </div>
                            <div className="flex items-center gap-3">
                               {renderActions()}
                            </div>
                        </div>
                         <div className="border-t border-kala-700 mt-4 pt-3 flex justify-end gap-3">
                            <button onClick={() => onViewContract(proposal)} className="btn-secondary-sm"><FileText className="w-4 h-4 mr-1" />View Contract</button>
                            <button onClick={() => onNegotiate(proposal)} className="btn-secondary-sm"><MessageSquare className="w-4 h-4 mr-1" />Chat / Negotiate</button>
                        </div>
                    </div>
                )}
            </div>
        )}
    </div>
  )
}

export default ProposalProgressBar;
