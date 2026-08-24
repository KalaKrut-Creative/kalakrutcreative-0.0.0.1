import React, { useState, useEffect, useMemo } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { X, MessageSquare, Send, Paperclip, Eye, Edit, AlertTriangle } from 'lucide-react';
import { CollabProposal, User } from '../types';
import { createDiffHtml } from '../lib/diff';
import { cn } from '@/lib/utils';

interface CollabNegotiationModalProps {
  proposal: CollabProposal | null;
  isOpen: boolean;
  onClose: () => void;
  onUpdate: (proposalId: string, updates: Partial<CollabProposal>, budgetIncreased?: boolean) => Promise<void>;
  onSendMessage: (proposalId: string, message: string) => Promise<void>;
  currentUser: User | null;
}

type ViewMode = 'edit' | 'diff';

const CollabNegotiationModal: React.FC<CollabNegotiationModalProps> = ({
  proposal,
  isOpen,
  onClose,
  onUpdate,
  onSendMessage,
  currentUser
}) => {
  const [editedProposal, setEditedProposal] = useState<CollabProposal | null>(proposal);
  const [initialBudget, setInitialBudget] = useState<number>(0);
  const [message, setMessage] = useState('');
  const [viewMode, setViewMode] = useState<ViewMode>('edit');

  useEffect(() => {
    if (proposal) {
      setEditedProposal({ ...proposal });
      setInitialBudget(parseFloat(proposal.budget || '0'));
    } else {
      setInitialBudget(0);
    }
    setViewMode('edit');
  }, [proposal]);

  const diffHtml = useMemo(() => {
    if (viewMode === 'diff' && proposal && editedProposal) {
      const originalContent = proposal.contractData?.content || proposal.description || '';
      const editedContent = editedProposal.contractData?.content || editedProposal.description || '';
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
  
  const handleDescriptionChange = (content: string) => {
    setEditedProposal(prev => prev ? { ...prev, description: content } : null);
  };

  const handleSendMessage = () => {
    if (message.trim() && proposal) {
      onSendMessage(proposal.id, message);
      setMessage('');
    }
  };

  const handleUpdate = () => {
    if (proposal && editedProposal) {
      const updates: Partial<CollabProposal> = {};
      const currentBudget = parseFloat(editedProposal.budget || '0');

      // Check for changes
      if (editedProposal.eventName !== proposal.eventName) updates.eventName = editedProposal.eventName;
      if (currentBudget !== initialBudget) updates.budget = editedProposal.budget;
      if (editedProposal.description !== (proposal.description || proposal.contractData?.content)) {
          updates.description = editedProposal.description;
      }
      
      if (Object.keys(updates).length > 0) {
        const budgetIncreased = currentBudget > initialBudget;
        onUpdate(proposal.id, updates, budgetIncreased);
      } else {
        onClose(); // No changes, just close
      }
    }
  };
  
  const isProposer = currentUser?.id === proposal.proposerId;
  const budgetIncreased = editedProposal ? parseFloat(editedProposal.budget || '0') > initialBudget : false;

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 bg-black bg-opacity-60 z-50 flex items-center justify-center p-4"
        >
          <motion.div
            initial={{ scale: 0.95, y: -20 }}
            animate={{ scale: 1, y: 0 }}
            exit={{ scale: 0.95, y: 20 }}
            className="bg-kala-800 border border-kala-700 rounded-xl shadow-xl w-full max-w-5xl h-[90vh] flex flex-col text-white"
          >
            <header className="flex items-center justify-between p-4 border-b border-kala-700">
              <h2 className="text-xl font-bold text-white">Proposal Negotiation: {proposal.eventName}</h2>
              <button onClick={onClose} className="p-2 rounded-full text-kala-300 hover:bg-kala-700 transition-colors">
                <X size={22} />
              </button>
            </header>

            <main className="flex-grow p-6 overflow-hidden grid grid-cols-1 md:grid-cols-3 gap-6">
              <div className="md:col-span-2 pr-6 border-r border-kala-700 flex flex-col">
                <div className="flex items-center justify-between mb-4">
                    <h3 className="font-semibold text-lg text-white">Contract Details</h3>
                    <div className="flex items-center gap-2">
                        <button onClick={() => setViewMode('edit')} className={cn("btn-sm", viewMode === 'edit' ? 'btn-primary' : 'btn-secondary')}><Edit size={16} className="mr-1"/> Edit</button>
                        <button onClick={() => setViewMode('diff')} className={cn("btn-sm", viewMode === 'diff' ? 'btn-primary' : 'btn-secondary')}><Eye size={16} className="mr-1"/> View Changes</button>
                    </div>
                </div>

                {viewMode === 'edit' ? (
                  <div className="space-y-4 flex-grow flex flex-col">
                    <div>
                      <label className="text-sm font-medium text-kala-300">Event/Project Name</label>
                      <input
                        type="text"
                        name="eventName"
                        value={editedProposal?.eventName || ''}
                        onChange={handleInputChange}
                        disabled={!isProposer} // Only proposer can edit terms
                        className={cn("w-full p-2 border rounded mt-1 bg-kala-900 border-kala-600", !isProposer && "cursor-not-allowed opacity-60")}
                      />
                    </div>
                    <div>
                      <label className="text-sm font-medium text-kala-300">Budget ({proposal.currency})</label>
                      <input
                        type="number"
                        name="budget"
                        value={editedProposal?.budget || ''}
                        onChange={handleInputChange}
                        disabled={!isProposer} // Only proposer can edit terms
                        className={cn("w-full p-2 border rounded mt-1 bg-kala-900 border-kala-600", !isProposer && "cursor-not-allowed opacity-60")}
                      />
                    </div>
                    <div className="flex flex-col flex-grow">
                      <label className="text-sm font-medium text-kala-300">Contract Terms & Conditions</label>
                      <textarea
                        name="description"
                        value={editedProposal?.description || editedProposal?.contractData?.content || ''}
                        onChange={(e) => handleDescriptionChange(e.target.value)}
                        disabled={!isProposer} // Only proposer can edit terms
                        className={cn("w-full p-2 border rounded mt-1 flex-grow bg-kala-900 border-kala-600 font-mono text-sm", !isProposer && "cursor-not-allowed opacity-60")}
                        rows={15}
                      />
                    </div>
                  </div>
                ) : (
                  <div className="border rounded-md p-4 bg-kala-900/50 overflow-y-auto h-full prose prose-sm max-w-none prose-invert">
                     <h4 className="font-semibold mb-2 text-white">Contract Changes</h4>
                     <div dangerouslySetInnerHTML={{ __html: diffHtml }} />
                  </div>
                )}
              </div>

              {/* Chat & Activity Section */}
              <div className="md:col-span-1 flex flex-col h-full">
                <h3 className="font-semibold text-lg mb-4 flex items-center"><MessageSquare className="mr-2"/> Negotiation Chat</h3>
                <div className="flex-grow bg-kala-900/50 p-3 rounded-lg overflow-y-auto border border-kala-700">
                    {/* Chat history placeholder */}
                    {!isProposer && (
                        <div className="text-xs text-kala-400 p-2 text-center bg-kala-800 rounded-md">Only the proposer can edit the terms. You can discuss changes here.</div>
                    )}
                </div>
                <div className="mt-4">
                  <div className="relative">
                    <input
                      type="text"
                      value={message}
                      onChange={(e) => setMessage(e.target.value)}
                      onKeyPress={(e) => e.key === 'Enter' && handleSendMessage()}
                      placeholder="Type a message..."
                      className="w-full p-2 pr-10 border rounded-md bg-kala-900 border-kala-600"
                    />
                    <button className="absolute right-2 top-1/2 -translate-y-1/2 p-1 text-gray-500 hover:text-gray-700">
                        <Paperclip size={20} />
                    </button>
                  </div>
                  <button onClick={handleSendMessage} className="w-full mt-2 btn-secondary">
                    <Send size={16} className="inline mr-2" /> Send Message
                  </button>
                </div>
              </div>
            </main>
            
            <footer className="p-4 border-t border-kala-700">
                <div className="flex justify-between items-center">
                    <p className='text-sm text-kala-400'>Changes can only be made by the proposer.</p>
                    <div className="flex items-center gap-3">
                        {budgetIncreased && isProposer && (
                            <div className="flex items-center gap-2 text-yellow-400 text-sm font-bold">
                                <AlertTriangle size={18} />
                                <p>Increasing the budget will require additional payment.</p>
                            </div>
                        )}
                        <button onClick={onClose} className="btn-secondary">Cancel</button>
                        {isProposer && (
                             <button onClick={handleUpdate} className="btn-primary">Save & Submit Changes</button>
                        )}
                    </div>
                </div>
            </footer>

          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};

export default CollabNegotiationModal;
