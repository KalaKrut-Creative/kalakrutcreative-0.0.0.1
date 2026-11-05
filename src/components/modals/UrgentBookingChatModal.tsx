import React, { useState, useRef, useEffect, useMemo } from 'react';
import { UrgentBooking, User, UrgentBookingStatus, UrgentBookingVersion } from '@/types';
import { useToast } from '@/contexts/ToastContext';
import { Loader2, Send, CheckCircle, XCircle, Ban, Trash2, Calendar, Users, DollarSign, Info, FileText, Eye, Edit, History } from 'lucide-react';
import { format, formatDistanceToNow, parseISO } from 'date-fns';
import { cn } from '../../lib/utils';
import { createDiffHtml } from '../../lib/diff';

type ViewMode = 'details' | 'chat' | 'changes';

interface UrgentBookingChatModalProps {
  booking: UrgentBooking;
  currentUser: User;
  isOpen: boolean;
  onClose: () => void;
  onMessageSent: (bookingId: string, message: string) => Promise<void>;
  isProposer: boolean;
  isRecipient: boolean;
  isAdmin: boolean;
  onRespond: (id: string, response: 'ACCEPTED' | 'REJECTED') => void;
  onCancel: (id: string) => void;
  onDelete: (id: string) => void;
  // My previous change in the parent component makes this the primary function for updates.
  onUpdate: (bookingId: string, updates: Partial<UrgentBooking>) => Promise<boolean>;
  // This is now redundant as onUpdate handles the full sequence.
  onSubmitForReview: (id: string) => void;
}

const DetailItem: React.FC<{ icon: React.ElementType; label: string; value: React.ReactNode; }> = ({ icon: Icon, label, value }) => (
    <div className="flex items-start text-sm mb-3">
        <Icon className="w-4 h-4 mr-3 mt-1 text-kala-400 flex-shrink-0" />
        <span className="font-semibold text-kala-300 mr-2">{label}:</span>
        <div className="text-white text-left">{value}</div>
    </div>
);

const EditableField: React.FC<{ label: string; value: string | number; name: string; onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => void; type?: string; rows?: number; readOnly?: boolean; }> = ({ label, value, name, onChange, type = 'text', rows, readOnly = false }) => (
    <div className="text-sm mb-3">
        <label className="font-semibold text-kala-300 mb-1 block">{label}</label>
        {type === 'textarea' ? (
            <textarea
                name={name}
                value={value}
                onChange={onChange}
                rows={rows || 4}
                readOnly={readOnly}
                className={cn("w-full bg-kala-900 border border-kala-600 rounded-md px-3 py-2 text-white focus:ring-1 focus:ring-kala-secondary outline-none", readOnly && 'text-gray-400 cursor-not-allowed')}
            />
        ) : (
            <input
                type={type}
                name={name}
                value={value}
                onChange={onChange}
                readOnly={readOnly}
                className={cn("w-full bg-kala-900 border border-kala-600 rounded-md px-3 py-2 text-white focus:ring-1 focus:ring-kala-secondary outline-none", readOnly && 'text-gray-400 cursor-not-allowed')}
            />
        )}
    </div>
);


const UrgentBookingChatModal: React.FC<UrgentBookingChatModalProps> = ({ 
    booking, currentUser, isOpen, onClose, onMessageSent, 
    isProposer, isRecipient, isAdmin,
    onRespond, onCancel, onDelete, onUpdate
}) => {
  const [newMessage, setNewMessage] = useState('');
  const [isSending, setIsSending] = useState(false);
  const { notify } = useToast();
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const [viewMode, setViewMode] = useState<ViewMode>('details');

  // I am removing the flawed internal version management. The component will now trust the `booking` prop.
  const [selectedVersion, setSelectedVersion] = useState<UrgentBookingVersion | null>(null);

  const [editableDetails, setEditableDetails] = useState({
      eventName: booking.eventName,
      eventDate: format(new Date(booking.eventDate), "yyyy-MM-dd'T'HH:mm"),
      budget: String(booking.budget),
      eventDescription: booking.eventDescription || '',
      serviceAgreementContent: booking.serviceAgreement?.content || '',
  });

  const hasChanges = useMemo(() => {
    if (!booking) return false;
    return (
      editableDetails.eventName !== booking.eventName ||
      format(new Date(editableDetails.eventDate), "yyyy-MM-dd'T'HH:mm") !== format(new Date(booking.eventDate), "yyyy-MM-dd'T'HH:mm") ||
      parseFloat(editableDetails.budget) !== booking.budget ||
      editableDetails.eventDescription !== (booking.eventDescription || '') ||
      editableDetails.serviceAgreementContent !== (booking.serviceAgreement?.content || '')
    );
  }, [editableDetails, booking]);

  useEffect(() => {
    // When the modal opens or the booking data refreshes, reset the state.
    setViewMode('details');
    setEditableDetails({
      eventName: booking.eventName,
      eventDate: format(new Date(booking.eventDate), "yyyy-MM-dd'T'HH:mm"),
      budget: String(booking.budget),
      eventDescription: booking.eventDescription || '',
      serviceAgreementContent: booking.serviceAgreement?.content || '',
    });
    
    // Auto-select the most recent history item for comparison.
    // The `booking` prop is now guaranteed to be fresh.
    const sortedHistory = [...(booking.history || [])].sort((a, b) => b.version - a.version);
    if (sortedHistory.length > 0) {
        setSelectedVersion(sortedHistory[0]);
    } else {
        setSelectedVersion(null);
    }

  }, [booking]);

  const handleDetailChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    const { name, value } = e.target;
    setEditableDetails(prev => ({ ...prev, [name]: value }));
  };

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }

  useEffect(() => {
    if (isOpen && viewMode === 'chat') {
        scrollToBottom();
    }
  }, [isOpen, viewMode, booking.chatHistory]);

  // The diff logic now compares the `selectedVersion` (from history) with the current `booking` object.
  const diffHtml = useMemo(() => {
    if (viewMode !== 'changes' || !selectedVersion) return '';
    
    const currentVersionText = `Event Name: ${booking.eventName}\nDate: ${format(new Date(booking.eventDate), 'PPP p')}\nBudget: $${booking.budget.toFixed(2)}\n\nDescription:\n${booking.eventDescription || ''}\n\nService Agreement:\n${booking.serviceAgreement?.content || ''}`;
    
    const selectedVersionText = `Event Name: ${selectedVersion.eventName}\nDate: ${format(parseISO(selectedVersion.eventDate), 'PPP p')}\nBudget: $${selectedVersion.budget.toFixed(2)}\n\nDescription:\n${selectedVersion.eventDescription || ''}\n\nService Agreement:\n${selectedVersion.serviceAgreementContent || ''}`;
    
    return createDiffHtml(selectedVersionText, currentVersionText);
  }, [viewMode, selectedVersion, booking]);
  
  if (!isOpen) return null;

  const handleSendMessage = async () => {
    if (!newMessage.trim() || !booking) return;

    setIsSending(true);
    try {
        await onMessageSent(booking.id, newMessage);
        setNewMessage('');
        setTimeout(scrollToBottom, 100);
    } catch (err) {
        notify('Failed to send message', 'error');
    } finally {
        setIsSending(false);
    }
  };

  // This function is now simplified. It only calls the `onUpdate` prop.
  // The parent component is responsible for the full update-and-submit sequence.
  const handleSaveAndSubmit = async () => {
    const updates: Partial<UrgentBooking> = {
      eventName: editableDetails.eventName,
      eventDate: new Date(editableDetails.eventDate).toISOString(),
      budget: parseFloat(editableDetails.budget),
      eventDescription: editableDetails.eventDescription,
      serviceAgreement: { content: editableDetails.serviceAgreementContent }
    };

    await onUpdate(booking.id, updates);
  };
  
  const status = booking.status || UrgentBookingStatus.DRAFT;
  const isDraftAndProposer = isProposer && status === UrgentBookingStatus.DRAFT;

  const renderContent = () => {
    switch (viewMode) {
      case 'details':
        return (
          <div className="w-full p-6 overflow-y-auto">
            {isDraftAndProposer ? (
              <>
                <EditableField label="Artist" name="artistName" value={booking.artistName} onChange={() => {}} readOnly={true} />
                <EditableField label="Booker" name="proposerName" value={booking.proposer?.name || 'N/A'} onChange={() => {}} readOnly={true} />
                <EditableField label="Event Name" name="eventName" value={editableDetails.eventName} onChange={handleDetailChange} />
                <EditableField label="Event Date" name="eventDate" value={editableDetails.eventDate} onChange={handleDetailChange} type="datetime-local" />
                <EditableField label="Proposed Budget ($)" name="budget" value={editableDetails.budget} onChange={handleDetailChange} type="number" />
                <EditableField label="Description" name="eventDescription" value={editableDetails.eventDescription} onChange={handleDetailChange} type="textarea" />
                <EditableField label="Service Agreement" name="serviceAgreementContent" value={editableDetails.serviceAgreementContent} onChange={handleDetailChange} type="textarea" rows={8} />
              </>
            ) : (
              <>
                <DetailItem icon={Users} label="Artist" value={booking.artistName} />
                <DetailItem icon={Users} label="Booker" value={booking.proposer?.name || 'N/A'} />
                <DetailItem icon={Info} label="Event Name" value={booking.eventName} />
                <DetailItem icon={Calendar} label="Event Date" value={format(new Date(booking.eventDate), 'PPP p')} />
                <DetailItem icon={DollarSign} label="Proposed Budget" value={`$${booking.budget.toFixed(2)}`} />
                <div className="mt-4 pt-4 border-t border-kala-800">
                  <h4 className="font-semibold text-kala-300 mb-2">Description</h4>
                  <p className="text-sm text-white bg-kala-950 p-3 rounded-md">{booking.eventDescription || 'No description provided.'}</p>
                </div>
                <div className="mt-4 pt-4 border-t border-kala-800">
                  <h4 className="flex items-center font-semibold text-kala-300 mb-2"><FileText className="w-4 h-4 mr-2" />Service Agreement</h4>
                  <p className="text-sm text-white bg-kala-950 p-3 rounded-md whitespace-pre-wrap h-48 overflow-y-auto">{booking.serviceAgreement?.content || 'The service agreement is not specified.'}</p>
                </div>
              </>
            )}
          </div>
        );
      case 'changes':
        return (
          <div className="w-full p-6 overflow-y-auto flex gap-6">
            <div className="w-1/3 border-r border-kala-700 pr-6">
              <h4 className="text-lg font-semibold mb-4 flex items-center gap-2"><History /> Version History</h4>
              {booking.history && booking.history.length > 0 ? (
                <div className="space-y-2">
                  {/* The history is now guaranteed to be correct, so we can map it directly */}
                  {booking.history.map((version, index) => (
                    <button 
                      key={index} 
                      onClick={() => setSelectedVersion(version)}
                      className={cn(
                        'w-full text-left p-3 rounded-lg',
                        selectedVersion?.version === version.version ? 'bg-kala-700' : 'hover:bg-kala-800'
                      )}
                    >
                      <p className="font-semibold">Version {version.version} <span className="text-xs font-normal text-kala-400">by {version.changedBy}</span></p>
                      <p className="text-xs text-kala-400">{format(parseISO(version.timestamp), 'PPP p')}</p>
                    </button>
                  ))}
                </div>
              ) : (
                <p className="text-kala-500 text-sm">No previous versions found.</p>
              )}
            </div>
            <div className="w-2/3">
              <h4 className="text-lg font-semibold mb-4">Comparing Current with <span className='text-kala-secondary'>Version {selectedVersion?.version || 'N/A'}</span></h4>
              {selectedVersion ? (
                <div className="diff-view bg-kala-950 p-4 rounded-md prose prose-sm max-w-none prose-invert" dangerouslySetInnerHTML={{ __html: diffHtml }} />
              ) : (
                <p className="text-kala-500 text-sm">This is the first version. No changes to compare.</p>
              )}
            </div>
          </div>
        );
      case 'chat':
        return (
            <div className="w-full flex flex-col h-full bg-kala-900">
                <div className="p-4 flex-grow overflow-y-auto">
                    {(!booking.chatHistory || booking.chatHistory.length === 0) ? (
                        <div className="text-center text-kala-400 pt-10">No messages yet.</div>
                    ) : (
                        <div className="space-y-4 pr-2">
                            {booking.chatHistory.map((msg, index) => {
                                const isMsgSender = String(msg.senderId) === String(currentUser.id);
                                return (
                                    <div key={index} className={`flex ${isMsgSender ? 'justify-end' : 'justify-start'}`}>
                                        <div className={cn("max-w-md p-3 rounded-lg", isMsgSender ? 'bg-blue-600/30' : 'bg-kala-700/50')}>
                                            <p className="text-sm text-left">{msg.text}</p>
                                            <p className={`text-xs mt-1 text-kala-400 ${isMsgSender? 'text-right' : 'text-left'}`}>{formatDistanceToNow(new Date(msg.timestamp), { addSuffix: true })}</p>
                                        </div>
                                    </div>
                                )
                            })}
                            <div ref={messagesEndRef} />
                        </div>
                    )}
                </div>
                <div className="p-4 border-t border-kala-700 relative">
                  <input type="text" value={newMessage} onChange={(e) => setNewMessage(e.target.value)} onKeyPress={(e) => e.key === 'Enter' && !isSending && handleSendMessage()} placeholder="Type a message..." className="w-full p-3 pr-12 border-2 rounded-lg bg-kala-900 border-kala-600 focus:border-kala-secondary outline-none transition disabled:opacity-50" disabled={isSending}/>
                  <button onClick={handleSendMessage} disabled={isSending || !newMessage.trim()} className="absolute right-6 top-1/2 -translate-y-1/2 p-2 rounded-full bg-kala-secondary text-kala-900 hover:bg-purple-400 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"><Send size={18} /></button>
                </div>
            </div>
        );
    }
  };

  return (
    <div className="fixed inset-0 bg-black bg-opacity-70 z-50 flex justify-center items-center p-4" onClick={onClose}>
        <style>{`
          .diff-view del { background-color: transparent !important; color: #ff7fe2 !important; text-decoration: line-through !important; }
          .diff-view ins { background-color: transparent !important; color: #8cff8c !important; text-decoration: none !important; }
        `}</style>
      <div className="bg-kala-800 border border-kala-700 rounded-lg shadow-2xl w-full max-w-5xl text-white flex flex-col" onClick={(e) => e.stopPropagation()}>
        <div className="p-4 border-b border-kala-700 flex justify-between items-center">
            <div>
                <h2 className="text-xl font-bold">{status === 'DRAFT' ? 'Review & Negotiate' : 'Booking Chat'}</h2>
                <p className="text-sm text-kala-400">{booking.eventName} with {booking.artistName}</p>
            </div>
            <div className="flex items-center gap-4">
                <button onClick={() => setViewMode('details')} className={cn("py-2 px-1 border-b-2 font-semibold text-sm flex items-center", viewMode === 'details' ? 'border-kala-secondary text-kala-secondary' : 'border-transparent text-kala-400 hover:text-white')}>
                    {isProposer && status === UrgentBookingStatus.DRAFT ? <Edit size={16} className="mr-2"/> : <Eye size={16} className="mr-2"/>}
                    Details
                </button>
                <button onClick={() => setViewMode('changes')} className={cn("py-2 px-1 border-b-2 font-semibold text-sm flex items-center", viewMode === 'changes' ? 'border-kala-secondary text-kala-secondary' : 'border-transparent text-kala-400 hover:text-white')}><History size={16} className="mr-2"/>Changes</button>
                <button onClick={() => setViewMode('chat')} className={cn("py-2 px-1 border-b-2 font-semibold text-sm flex items-center", viewMode === 'chat' ? 'border-kala-secondary text-kala-secondary' : 'border-transparent text-kala-400 hover:text-white')}><Send size={16} className="mr-2"/>Chat</button>
            </div>
        </div>

        <div className="flex flex-col md:flex-row flex-grow h-[75vh]">
            {renderContent()}
        </div>

         <div className="p-4 border-t border-kala-700 bg-kala-800/50 flex justify-end items-center gap-3">
            {isRecipient && [UrgentBookingStatus.PENDING_ACCEPTANCE, UrgentBookingStatus.NEGOTIATION].includes(status) && (
                <>
                    <button onClick={() => onRespond(booking.id, 'REJECTED')} className="px-4 py-2 text-sm font-semibold rounded-lg bg-red-500/20 text-red-300 hover:bg-red-500/40 flex items-center gap-2"><XCircle size={16}/> Reject</button>
                    <button onClick={() => onRespond(booking.id, 'ACCEPTED')} className="px-4 py-2 text-sm font-semibold rounded-lg bg-green-500/20 text-green-300 hover:bg-green-500/40 flex items-center gap-2"><CheckCircle size={16}/> Accept</button>
                </>
            )}
            
            {isProposer && [UrgentBookingStatus.PENDING_ACCEPTANCE, UrgentBookingStatus.NEGOTIATION].includes(status) && (
                <button onClick={() => onCancel(booking.id)} className="px-4 py-2 text-sm font-semibold rounded-lg bg-yellow-500/20 text-yellow-300 hover:bg-yellow-500/40 flex items-center gap-2"><Ban size={16}/> Cancel Booking</button>
            )}

            {isDraftAndProposer && (
                <button onClick={handleSaveAndSubmit} disabled={!hasChanges} className="px-4 py-2 text-sm font-semibold rounded-lg bg-blue-500/20 text-blue-300 hover:bg-blue-500/40 flex items-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"><Send size={16}/> Save & Submit for Review</button>
            )}

            {isAdmin && (
                <button onClick={() => onDelete(booking.id)} className="px-4 py-2 text-sm font-semibold rounded-lg bg-red-900/70 text-red-300 hover:bg-red-900/90 flex items-center gap-2"><Trash2 size={16}/> Delete Booking</button>
            )}

            <button onClick={onClose} className="px-4 py-2 text-sm font-semibold text-kala-300 rounded-lg hover:bg-kala-700">Close</button>
        </div>
      </div>
    </div>
  );
};

export default UrgentBookingChatModal;
