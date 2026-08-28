import React, { useState, useEffect, useMemo } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { X, MessageSquare, Send, Eye, Edit, FileText } from 'lucide-react';
import { CollabProposal, User, Message, Transaction } from '../types';
import { createDiffHtml } from '../lib/diff';
import { cn } from '@/lib/utils';
import DualPaymentModal from './DualPaymentModal';

interface CollabNegotiationModalProps {
  proposal: CollabProposal | null;
  isOpen: boolean;
  isReadOnly?: boolean;
  onClose: () => void;
  onUpdate: (proposalId: string, updates: Partial<CollabProposal>, budgetIncreased?: boolean) => Promise<void>;
  onSendMessage: (proposalId: string, message: string) => Promise<void>;
  currentUser: User | null;
}

type ViewMode = 'edit' | 'diff' | 'chat';

const CollabNegotiationModal: React.FC<CollabNegotiationModalProps> = ({
  proposal,
  isOpen,
  isReadOnly = false,
  onClose,
  onUpdate,
  onSendMessage,
  currentUser
}) => {
  const [editedProposal, setEditedProposal] = useState<CollabProposal | null>(proposal);
  const [initialBudget, setInitialBudget] = useState<number>(0);
  const [message, setMessage] = useState('');
  const [messages, setMessages] = useState<Message[]>([]);
  const [viewMode, setViewMode] = useState<ViewMode>('edit');

  const [isPaymentModalOpen, setPaymentModalOpen] = useState(false);
  const [stagedUpdates, setStagedUpdates] = useState<Partial<CollabProposal> | null>(null);
  const [transactionForPayment, setTransactionForPayment] = useState<Transaction | null>(null);
  
  const [canEdit, setCanEdit] = useState(false);

  const isProposer = currentUser?.id === proposal?.proposerId;

  useEffect(() => {
    if (proposal) {
      const mutableProposal = { ...proposal };
      if (!mutableProposal.description && mutableProposal.contractData?.content) {
        mutableProposal.description = mutableProposal.contractData.content;
      }
      setEditedProposal(mutableProposal);
      setInitialBudget(parseFloat(proposal.budget || '0'));
      setMessages(proposal.chatHistory || []);
    } else {
      setInitialBudget(0);
      setMessages([]);
    }
    setViewMode('edit');
  }, [proposal]);

  useEffect(() => {
    // This will unblock the text fields and make the button/tab visible.
    setCanEdit(!isReadOnly);
  }, [isReadOnly]);

  const diffHtml = useMemo(() => {
    if (viewMode === 'diff' && proposal && editedProposal) {
      const originalDescription = proposal.description || proposal.contractData?.content;
      const originalContent = `Event Name: ${proposal.eventName}\nBudget: ${proposal.budget} ${proposal.currency}\n\n${originalDescription}`;
      const editedContent = `Event Name: ${editedProposal.eventName}\nBudget: ${editedProposal.budget} ${editedProposal.currency}\n\n${editedProposal.description}`;
      return createDiffHtml(originalContent, editedContent);
    }
    return '';
  }, [viewMode, proposal, editedProposal]);
  
  if (!proposal) {
    return null;
  }

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    const { name, value } = e.target;
    setEditedProposal(prev => prev ? { ...prev, [name]: value } : null);
  };
  
  const handleSendMessage = async () => {
    if (message.trim() && proposal && canEdit && currentUser) {
      await onSendMessage(proposal.id, message);
      setMessage('');
    }
  };

  const handleUpdate = () => {
    if (proposal && editedProposal && canEdit && currentUser) {
      const updates: Partial<CollabProposal> = {};
      const currentBudget = parseFloat(editedProposal.budget || '0');

      if (editedProposal.budget !== proposal.budget) {
        updates.budget = editedProposal.budget;
      }
      const originalDescription = proposal.description || proposal.contractData?.content;
      if (editedProposal.description !== originalDescription) {
          updates.description = editedProposal.description;
      }
      
      if (Object.keys(updates).length > 0) {
        const budgetIncreased = isProposer && currentBudget > initialBudget;
        setStagedUpdates(updates);

        if (budgetIncreased) {
          const amountDifference = currentBudget - initialBudget;
          const newTransaction: Transaction = {
            id: `temp-tx-${Date.now()}`,
            userId: currentUser.id,
            type: 'funding_increase',
            status: 'pending',
            amount: amountDifference,
            currency: proposal.currency,
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString(),
            details: { 
                eventName: proposal.eventName,
                proposalId: proposal.id,
            },
          };
          setTransactionForPayment(newTransaction);
          setPaymentModalOpen(true); 
        } else {
          onUpdate(proposal.id, updates, false);
        }
      } else {
        onClose();
      }
    }
  };
  
  const handlePaymentSuccess = () => {
    if (proposal && stagedUpdates) {
      onUpdate(proposal.id, stagedUpdates, true);
    }
    setPaymentModalOpen(false);
    onClose();
  };

  useEffect(() => {
      setMessages(proposal?.chatHistory || []);
  }, [proposal?.chatHistory]);

  return (
    <AnimatePresence>
      {isOpen && (
        <>
        <style>
          {`
            .diff-view del {
              background-color: transparent !important;
              color: #ff7fe2 !important; /* Pink */
              text-decoration: none !important;
            }
            .diff-view ins {
              background-color: transparent !important;
              color: #8cff8c !important; /* Green */
              text-decoration: none !important;
            }
          `}
        </style>
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 bg-black bg-opacity-70 z-50 flex items-center justify-center p-4"
            onClick={onClose}
          >
            <motion.div
              initial={{ scale: 0.9, y: -30 }}
              animate={{ scale: 1, y: 0 }}
              exit={{ scale: 0.9, y: 30 }}
              className="bg-kala-800 border border-kala-700 rounded-2xl shadow-2xl w-full max-w-6xl h-[95vh] flex flex-col text-white"
              onClick={(e) => e.stopPropagation()}
            >
              <header className="flex items-center justify-between p-4 border-b border-kala-700 bg-kala-900/50 rounded-t-2xl">
                <div className="flex items-center gap-3">
                  <FileText className="text-kala-secondary"/>
                  <h2 className="text-xl font-bold text-white">
                    {isReadOnly ? `View Proposal: ${proposal.eventName}` : `Negotiate: ${proposal.eventName}`}
                  </h2>
                </div>
                <button onClick={onClose} className="p-2 rounded-full text-kala-300 hover:bg-kala-700 transition-colors">
                  <X size={22} />
                </button>
              </header>

              <main className="flex-grow p-6 overflow-y-auto">
                  <div className="border-b border-kala-700 mb-4">
                      <nav className="-mb-px flex gap-4">
                          <button onClick={() => setViewMode('edit')} className={cn("py-2 px-1 border-b-2 font-semibold text-sm flex items-center", viewMode === 'edit' ? 'border-kala-secondary text-kala-secondary' : 'border-transparent text-kala-400 hover:text-white')}><Edit size={16} className="mr-2"/>{isReadOnly ? 'View Details' : 'Edit Proposal'}</button>
                          {!isReadOnly && <button onClick={() => setViewMode('diff')} className={cn("py-2 px-1 border-b-2 font-semibold text-sm flex items-center", viewMode === 'diff' ? 'border-kala-secondary text-kala-secondary' : 'border-transparent text-kala-400 hover:text-white')}><Eye size={16} className="mr-2"/>Review Changes</button>}
                          {canEdit && <button onClick={() => setViewMode('chat')} className={cn("py-2 px-1 border-b-2 font-semibold text-sm flex items-center", viewMode === 'chat' ? 'border-kala-secondary text-kala-secondary' : 'border-transparent text-kala-400 hover:text-white')}><MessageSquare size={16} className="mr-2"/>Chat</button>}
                      </nav>
                  </div>

                  <AnimatePresence mode="wait">
                      <motion.div
                          key={viewMode}
                          initial={{ opacity: 0, y: 10 }}
                          animate={{ opacity: 1, y: 0 }}
                          exit={{ opacity: 0, y: -10 }}
                          transition={{ duration: 0.2 }}
                      >
                        {viewMode === 'edit' && (
                            <div className="space-y-6">
                               <div className="bg-red-900/50 p-2 rounded-md text-xs font-mono mb-4 border border-red-500/50">
                                <p className='font-bold text-red-300'>DEBUGGING INFORMATION:</p>
                                <p>isProposer: <span className='text-white font-bold'>{isProposer.toString()}</span></p>
                                <p>canEdit (state): <span className='text-white font-bold'>{canEdit.toString()}</span></p>
                                <p>isReadOnly: <span className='text-white font-bold'>{isReadOnly.toString()}</span></p>
                                <p>currentUser.id (prop): <span className='text-white font-bold'>{currentUser?.id || 'null'}</span></p>
                                <p>proposal.proposerId: <span className='text-white font-bold'>{proposal?.proposerId || 'null'}</span></p>
                              </div>

                              <div>
                                  <label htmlFor="eventName" className="text-sm font-medium text-kala-300">Proposal / Project Name</label>
                                  <input id="eventName" name="eventName" type="text" value={editedProposal?.eventName || ''} disabled
                                      className="w-full p-2 border rounded mt-1 bg-kala-900 border-kala-700 cursor-not-allowed opacity-60" />
                              </div>
                              <div className="grid grid-cols-2 gap-4">
                                  <div>
                                      <label htmlFor="budget" className="text-sm font-medium text-kala-300">Budget</label>
                                      <input 
                                          id="budget" 
                                          name="budget" 
                                          type="number" 
                                          value={editedProposal?.budget || ''} 
                                          onChange={handleInputChange} 
                                          readOnly={!canEdit}
                                          className="w-full p-2 border rounded mt-1 bg-kala-900 border-kala-600 focus:outline-none read-only:opacity-75 read-only:cursor-not-allowed" 
                                      />
                                  </div>
                                  <div>
                                      <label className="text-sm font-medium text-kala-300">Currency</label>
                                      <input type="text" value={editedProposal?.currency || ''} disabled className="w-full p-2 border rounded mt-1 bg-kala-900 border-kala-700 cursor-not-allowed opacity-60" />
                                  </div>
                              </div>
                              <div>
                                  <label htmlFor="description" className="text-sm font-medium text-kala-300">Scope of Work / Proposal Agreement Draft</label>
                                  <textarea 
                                      id="description" 
                                      name="description" 
                                      rows={15} 
                                      value={editedProposal?.description || ''} 
                                      onChange={handleInputChange} 
                                      readOnly={!canEdit}
                                      className="w-full p-2 border rounded mt-1 bg-kala-900 border-kala-600 font-mono text-sm resize-y focus:outline-none read-only:opacity-75 read-only:cursor-not-allowed" 
                                  />
                                  <p className="text-xs text-kala-400 mt-1">This is the main agreement content.</p>
                              </div>
                            </div>
                          )}

                          {viewMode === 'diff' && !isReadOnly && (
                              <div className="diff-view border rounded-md p-4 bg-transparent overflow-y-auto h-full prose prose-sm max-w-none prose-invert">
                                  <h4 className="font-semibold mb-2 text-white">Reviewing Your Proposed Changes</h4>
                                  <pre className="whitespace-pre-wrap bg-transparent p-0" dangerouslySetInnerHTML={{ __html: diffHtml }} />
                              </div>
                          )}
                          
                          {viewMode === 'chat' && canEdit && (
                              <div className="flex flex-col h-[70vh]">
                                  <div className="flex-grow bg-kala-900/50 p-3 rounded-lg overflow-y-auto border border-kala-700 mb-4">
                                      {messages.length === 0 && <div className="text-center text-kala-400">No messages yet.</div>}
                                      {messages.map(msg => (
                                          <div key={msg.id || `msg-${Math.random()}`} className={cn("p-2 my-1 rounded-lg text-sm w-fit max-w-[80%]", msg.senderId === currentUser?.id ? 'bg-blue-600/30 text-right ml-auto' : 'bg-kala-700/50 mr-auto')}>
                                              <p className="text-left">{msg.text}</p>
                                              <span className="text-xs text-kala-400">{new Date(msg.timestamp).toLocaleTimeString()}</span>
                                          </div>
                                      ))}
                                  </div>
                                  <div className="relative">
                                      <input type="text" value={message} onChange={(e) => setMessage(e.target.value)} onKeyPress={(e) => e.key === 'Enter' && handleSendMessage()}
                                      placeholder={"Type a message..."} 
                                      className="w-full p-3 pr-12 border-2 rounded-lg bg-kala-900 border-kala-600 focus:border-kala-secondary outline-none transition disabled:opacity-50"
                                      disabled={!currentUser || !canEdit} />
                                      <button onClick={handleSendMessage} 
                                      disabled={!currentUser || !canEdit || !message.trim()} 
                                      className="absolute right-3 top-1/2 -translate-y-1/2 p-2 rounded-full bg-kala-secondary text-kala-900 hover:bg-purple-400 transition-colors disabled:opacity-50 disabled:cursor-not-allowed">
                                          <Send size={18} />
                                      </button>
                                  </div>
                              </div>
                          )}
                      </motion.div>
                  </AnimatePresence>
              </main>
              
              <footer className="p-4 border-t border-kala-700 bg-kala-900/50 rounded-b-2xl">
                  <div className="flex justify-between items-center">
                      <p className='text-sm text-kala-400'>
                        {canEdit ? 'You can edit and negotiate the terms above.' : isReadOnly ? 'Viewing proposal details.' : 'You are viewing this as a third party.'}
                      </p>
                      <div className="flex items-center gap-3">
                          <button onClick={onClose} className="btn-secondary">Cancel</button>
                          {canEdit && (
                              <button onClick={handleUpdate} disabled={!currentUser} className="btn-primary disabled:opacity-50 disabled:cursor-not-allowed">
                                  Submit Updated Proposal
                              </button>
                          )}
                      </div>
                  </div>
              </footer>

            </motion.div>
          </motion.div>

          {isPaymentModalOpen && transactionForPayment && currentUser && (
            <DualPaymentModal
              isOpen={isPaymentModalOpen}
              onClose={() => setPaymentModalOpen(false)}
              transaction={transactionForPayment}
              onSuccess={handlePaymentSuccess}
              serviceName={proposal.eventName}
              token={null} 
            />
          )}
        </>
      )}
    </AnimatePresence>
  );
};

export default CollabNegotiationModal;
