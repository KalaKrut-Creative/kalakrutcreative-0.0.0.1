import React, { useState, useRef, useEffect, useMemo, useCallback } from 'react';
import { UrgentBooking, User, UrgentBookingStatus, UrgentBookingVersion } from '@/types';
import { useToast } from '@/contexts/ToastContext';
import { diff_match_patch, DIFF_DELETE, DIFF_INSERT, DIFF_EQUAL } from 'diff-match-patch';
import { Send, CheckCircle, XCircle, Ban, Trash2, Eye, Edit, History, Sparkles, RefreshCcw } from 'lucide-react';
import { format, formatDistanceToNow, parseISO } from 'date-fns';
import { cn } from '../../lib/utils';


// Local, safe diff function to avoid side-effects.
const createSecureDiffHtml = (text1: string | null | undefined, text2: string | null | undefined): string => {
    const dmp = new diff_match_patch();
    const safeText1 = text1 || '';
    const safeText2 = text2 || '';
    const diffs = dmp.diff_main(safeText1, safeText2);
    dmp.diff_cleanupSemantic(diffs);

    return diffs.map(([op, data]) => {
        const sanitizedData = data.replace(/&/g, '&amp;').replace(/</g, '<lt;').replace(/>/g, '<gt;').replace(/\n/g, '<br>');
        switch (op) {
            case DIFF_INSERT: return `<ins>${sanitizedData}</ins>`;
            case DIFF_DELETE: return `<del>${sanitizedData}</del>`;
            case DIFF_EQUAL: return `<span>${sanitizedData}</span>`;
            default: return '';
        }
    }).join('');
};

type ViewMode = 'details' | 'chat' | 'changes';

interface UrgentBookingChatModalProps {
  booking: UrgentBooking; // GUARANTEED to be the detailed booking with history.
  currentUser: User;
  isOpen: boolean;
  onClose: () => void;
  onMessageSent: (bookingId: string, message: string) => Promise<void>;
  isProposer: boolean;
  isRecipient: boolean;
  isAdmin: boolean;
  onRespond: (id: string, response: 'ACCEPTED' | 'REJECTED' | 'NEGOTIATE') => void;
  onCancel: (id: string) => void;
  onDelete: (id: string) => void;
  onUpdate: (bookingId: string, updates: Partial<UrgentBooking>) => Promise<boolean>;
  onSubmitForReview: (id: string) => void;
}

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

// BULLETPROOF DATE FORMATTING
const getInitialEditableState = (booking: UrgentBooking) => {
    const formatDate = (date: string | Date | null | undefined, desiredFormat: string): string => {
        if (!date) return '';
        try {
            const dateObj = new Date(date);
            if (isNaN(dateObj.getTime())) {
                console.warn('Could not parse invalid date:', date);
                return '';
            }
            return format(dateObj, desiredFormat);
        } catch (e) {
            console.error('Error formatting date:', date, e);
            return '';
        }
    };

    return {
        eventName: booking.eventName,
        venue: booking.venue || '',
        eventDate: formatDate(booking.eventDate, 'yyyy-MM-dd'),
        eventStartDateTime: formatDate(booking.eventStartDateTime, "yyyy-MM-dd'T'HH:mm"),
        eventEndDateTime: formatDate(booking.eventEndDateTime, "yyyy-MM-dd'T'HH:mm"),
        eventDescription: booking.eventDescription || '',
        budget: String(booking.budget),
        serviceAgreementContent: booking.serviceAgreement?.content || '',
    }
};


const UrgentBookingChatModal: React.FC<UrgentBookingChatModalProps> = ({ 
    booking, currentUser, isOpen, onClose, onMessageSent, 
    isProposer, isRecipient, isAdmin,
    onRespond, onCancel, onDelete, onUpdate,
    onSubmitForReview
}) => {
  const [newMessage, setNewMessage] = useState('');
  const [isSending, setIsSending] = useState(false);
  const { notify } = useToast();
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const [viewMode, setViewMode] = useState<ViewMode>('details');
  const [selectedVersion, setSelectedVersion] = useState<UrgentBookingVersion | null>(null);
  const [editableDetails, setEditableDetails] = useState(getInitialEditableState(booking));
  const [agreementManuallyEdited, setAgreementManuallyEdited] = useState(false);

  const status = booking.status || UrgentBookingStatus.DRAFT;
  const canEditDetails = isProposer && [UrgentBookingStatus.DRAFT, UrgentBookingStatus.NEGOTIATION, UrgentBookingStatus.PENDING_ACCEPTANCE].includes(status);

  const hasChanges = useMemo(() => {
    if (!booking || !canEditDetails) return false;
    const initialState = getInitialEditableState(booking);
    return (
        editableDetails.eventName !== initialState.eventName ||
        editableDetails.venue !== initialState.venue ||
        editableDetails.eventDate !== initialState.eventDate ||
        editableDetails.eventStartDateTime !== initialState.eventStartDateTime ||
        editableDetails.eventEndDateTime !== initialState.eventEndDateTime ||
        editableDetails.eventDescription !== initialState.eventDescription ||
        editableDetails.budget !== initialState.budget ||
        editableDetails.serviceAgreementContent !== initialState.serviceAgreementContent
    );
  }, [editableDetails, booking, canEditDetails]);

  useEffect(() => {
    if (isOpen) {
        setViewMode('details');
        setEditableDetails(getInitialEditableState(booking));
        setAgreementManuallyEdited(false); // Reset on open

        const sortedHistory = [...(booking.history || [])].sort((a, b) => b.version - a.version);
        setSelectedVersion(sortedHistory.length > 0 ? sortedHistory[0] : null);
    }
    // Keep unsaved edits across parent refreshes; reset only on open or a new persisted revision.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, booking.id, booking.updatedAt]);

  const handleDetailChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
      const { name, value } = e.target;
      if (name === 'serviceAgreementContent') {
          setAgreementManuallyEdited(true);
      }
      setEditableDetails(prev => ({ ...prev, [name]: value }));
  };

  const scrollToBottom = () => messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });

  useEffect(() => {
      if (isOpen && viewMode === 'chat') {
          scrollToBottom();
      }
  }, [isOpen, viewMode, booking.chatHistory]);

  const artistName = booking.artistName;
  const proposerName = booking.proposer?.name;
  const generateAgreementText = useCallback((details: Pick<
      typeof editableDetails,
      'eventName' | 'eventDate' | 'eventStartDateTime' | 'eventEndDateTime' | 'venue' | 'budget'
  >) => {
      const { eventName, eventDate, eventStartDateTime, eventEndDateTime, venue, budget } = details;
      const safeBudget = parseFloat(budget) || 0;

      return `**SERVICE AGREEMENT**

**1. Parties**
- **The Client:** ${proposerName || 'The Booker'}
- **The Artist:** ${artistName}

**2. Event Details**
- **Event Name:** ${eventName || '[Event Name]'}
- **Venue:** ${venue || 'To be determined'}
- **Date:** ${eventDate ? format(new Date(eventDate), 'PPP') : '[Event Date]'}
${eventStartDateTime ? `- **Start Time:** ${format(new Date(eventStartDateTime), 'p')}` : ''}
${eventEndDateTime ? `- **End Time:** ${format(new Date(eventEndDateTime), 'p')}` : ''}

**3. Services**
The Artist agrees to provide a performance for the event detailed above. The specifics of the performance (e.g., duration, number of sets) are as mutually agreed upon.

**4. Payment**
The Client agrees to pay the Artist a total fee of **$${safeBudget.toFixed(2)}**. Payment schedule and method to be handled via the KalaKrut platform's escrow system.

**5. Terms & Conditions**
- This agreement is binding upon acceptance by both parties on the KalaKrut platform.
- Any modifications to this agreement must be made in writing and mutually agreed upon.
- Cancellation by either party is subject to the platform's standard cancellation policy.
- The Artist is responsible for their own equipment, unless otherwise specified.
`.trim();
  }, [artistName, proposerName]);

  // DYNAMICALLY UPDATE AGREEMENT
  useEffect(() => {
    if (agreementManuallyEdited || !canEditDetails) {
        return;
    }

    const newAgreementText = generateAgreementText({
        eventName: editableDetails.eventName,
        eventDate: editableDetails.eventDate,
        eventStartDateTime: editableDetails.eventStartDateTime,
        eventEndDateTime: editableDetails.eventEndDateTime,
        venue: editableDetails.venue,
        budget: editableDetails.budget,
    });
    
    setEditableDetails(prev => ({ 
        ...prev, 
        serviceAgreementContent: newAgreementText 
    }));

  }, [
      editableDetails.eventName, editableDetails.venue, editableDetails.eventDate, 
      editableDetails.eventStartDateTime, editableDetails.eventEndDateTime,
      editableDetails.budget, agreementManuallyEdited, canEditDetails, generateAgreementText
  ]);

  const handleRegenerateAgreement = () => {
      const newText = generateAgreementText(editableDetails);
      setEditableDetails(prev => ({...prev, serviceAgreementContent: newText}));
      setAgreementManuallyEdited(false);
      notify(agreementManuallyEdited ? 'Service agreement has been reset.' : 'Service agreement has been generated.', 'info');
  };

    // SURGICAL FIX for diff view formatting
    const diffHtml = useMemo(() => {
        if (viewMode !== 'changes' || !selectedVersion) return '';

        const formatDateForDiff = (date: string | Date | null | undefined, fmt: string) => {
            if (!date) return '';
            try {
                const dateObj = new Date(date);
                if (isNaN(dateObj.getTime())) return '';
                return format(dateObj, fmt);
            } catch {
                return '';
            }
        };

        const currentFullText = [
            `Event Name: ${editableDetails.eventName}`,
            `Venue: ${editableDetails.venue || ''}`,
            `Event Date: ${formatDateForDiff(editableDetails.eventDate, 'MMMM d, yyyy')}`,
            `Start Time: ${formatDateForDiff(editableDetails.eventStartDateTime, 'p')}`,
            `End Time: ${formatDateForDiff(editableDetails.eventEndDateTime, 'p')}`,
            `Budget: $${(parseFloat(editableDetails.budget) || 0).toFixed(2)}`,
            `\nDescription:\n${editableDetails.eventDescription}`,
            `\nService Agreement:\n${editableDetails.serviceAgreementContent}`
        ].join('\n');

        const historicFullText = [
            `Event Name: ${selectedVersion.eventName}`,
            `Venue: ${selectedVersion.venue || ''}`,
            `Event Date: ${formatDateForDiff(selectedVersion.eventDate, 'MMMM d, yyyy')}`,
            `Start Time: ${formatDateForDiff(selectedVersion.eventStartDateTime, 'p')}`,
            `End Time: ${formatDateForDiff(selectedVersion.eventEndDateTime, 'p')}`,
            `Budget: $${selectedVersion.budget.toFixed(2)}`,
            `\nDescription:\n${selectedVersion.eventDescription || ''}`,
            `\nService Agreement:\n${selectedVersion.serviceAgreementContent || ''}`
        ].join('\n');

        return createSecureDiffHtml(historicFullText, currentFullText);
    }, [viewMode, selectedVersion, editableDetails]);
  
  if (!isOpen) return null;

  const handleSendMessage = async () => {
    if (!newMessage.trim() || !booking) return;
    setIsSending(true);
    try {
        await onMessageSent(booking.id, newMessage);
        setNewMessage('');
        setTimeout(scrollToBottom, 100);
    } catch {
        notify('Failed to send message', 'error');
    } finally {
        setIsSending(false);
    }
  };

  const handleSaveAndSubmit = async () => {
    if (!hasChanges) return;

    const updates: Partial<UrgentBooking> & { serviceAgreementContent?: string } = {
        eventName: editableDetails.eventName,
        venue: editableDetails.venue,
        eventDate: new Date(editableDetails.eventDate).toISOString(),
        eventStartDateTime: editableDetails.eventStartDateTime ? new Date(editableDetails.eventStartDateTime).toISOString() : undefined,
        eventEndDateTime: editableDetails.eventEndDateTime ? new Date(editableDetails.eventEndDateTime).toISOString() : undefined,
        eventDescription: editableDetails.eventDescription,
        budget: parseFloat(editableDetails.budget),
        serviceAgreementContent: editableDetails.serviceAgreementContent,
    };

    const success = await onUpdate(booking.id, updates);
    if (success) {
      setAgreementManuallyEdited(false); // Reset after successful update
      notify('Booking updated successfully. Submitting for review.', 'success');
      onSubmitForReview(booking.id);
    } 
  };
  
  const canRespond = isRecipient && [UrgentBookingStatus.PENDING_ACCEPTANCE, UrgentBookingStatus.NEGOTIATION].includes(status);

  const renderContent = () => {
    switch (viewMode) {
      case 'details':
        return (
          <div className="w-full p-6 overflow-y-auto">
            <h3 className="text-lg font-bold mb-4 text-kala-secondary">Booking Details</h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-x-6">
                <EditableField label="Artist" name="artistName" value={booking.artistName} onChange={() => {}} readOnly={true} />
                <EditableField label="Booker" name="proposerName" value={booking.proposer?.name || 'N/A'} onChange={() => {}} readOnly={true} />
                
                <EditableField label="Event Name" name="eventName" value={editableDetails.eventName} onChange={handleDetailChange} readOnly={!canEditDetails} />
                <EditableField label="Venue" name="venue" value={editableDetails.venue} onChange={handleDetailChange} readOnly={!canEditDetails} />
                
                <EditableField label="Event Date" name="eventDate" value={editableDetails.eventDate} onChange={handleDetailChange} type="date" readOnly={!canEditDetails} />
                <EditableField label="Proposed Budget ($)" name="budget" value={editableDetails.budget} onChange={handleDetailChange} type="number" readOnly={!canEditDetails}/>

                <EditableField label="Event Start Time" name="eventStartDateTime" value={editableDetails.eventStartDateTime} onChange={handleDetailChange} type="datetime-local" readOnly={!canEditDetails} />
                <EditableField label="Event End Time" name="eventEndDateTime" value={editableDetails.eventEndDateTime} onChange={handleDetailChange} type="datetime-local" readOnly={!canEditDetails} />
            </div>

            <div className="mt-4">
                <EditableField label="Description" name="eventDescription" value={editableDetails.eventDescription} onChange={handleDetailChange} type="textarea" rows={3} readOnly={!canEditDetails} />
            </div>

            <div className="mt-4">
                 <div className="flex items-center justify-between mb-1">
                    <label className="font-semibold text-kala-300">Service Agreement</label>
                    {canEditDetails && (
                        <button onClick={handleRegenerateAgreement} className="flex items-center gap-2 text-sm text-kala-secondary hover:text-purple-400 font-semibold transition">
                            {agreementManuallyEdited ? <RefreshCcw size={16} /> : <Sparkles size={16} />}
                            {agreementManuallyEdited ? 'Reset Agreement' : 'Generate with AI'}
                        </button>
                    )}
                </div>
                <EditableField label="" name="serviceAgreementContent" value={editableDetails.serviceAgreementContent} onChange={handleDetailChange} type="textarea" rows={10} readOnly={!canEditDetails} />
            </div>
          </div>
        );
      case 'changes':
        return (
          <div className="w-full p-6 overflow-y-auto flex gap-6">
            <div className="w-1/3 border-r border-kala-700 pr-6">
              <h4 className="text-lg font-semibold mb-4 flex items-center gap-2"><History /> Version History</h4>
              {booking.history && booking.history.length > 0 ? (
                <div className="space-y-2">
                  {booking.history.map((version, index) => (
                    <button 
                      key={index} 
                      onClick={() => setSelectedVersion(version)}
                      className={cn(
                        'w-full text-left p-3 rounded-lg',
                        selectedVersion?.version === version.version ? 'bg-kala-700' : 'hover:bg-kala-800'
                      )}
                    >
                      <p className="font-semibold">Version {version.version} <span className="text-xs font-normal text-kala-400">by {version.updatedBy}</span></p>
                      <p className="text-xs text-kala-400">{format(parseISO(version.timestamp), 'PPP p')}</p>
                    </button>
                  ))}
                </div>
              ) : (
                <p className="text-kala-500 text-sm">No previous versions found.</p>
              )}
            </div>
            <div className="w-2/3">
              <h4 className="text-lg font-semibold mb-4">Comparing Current Edits with <span className='text-kala-secondary'>Version {selectedVersion?.version || 'N/A'}</span></h4>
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
        <style>{`.diff-view del { text-decoration: none; background-color: rgba(255, 82, 82, 0.3); } .diff-view ins { text-decoration: none; background-color: rgba(46, 164, 79, 0.3); }`}</style>
      <div className="bg-kala-800 border border-kala-700 rounded-lg shadow-2xl w-full max-w-5xl text-white flex flex-col" onClick={(e) => e.stopPropagation()}>
        <div className="p-4 border-b border-kala-700 flex justify-between items-center">
            <div>
                <h2 className="text-xl font-bold">{status === 'DRAFT' ? 'Review & Negotiate' : 'Booking Chat'}</h2>
                <p className="text-sm text-kala-400">{booking.eventName} with {booking.artistName}</p>
            </div>
            <div className="flex items-center gap-4">
                <button onClick={() => setViewMode('details')} className={cn("py-2 px-1 border-b-2 font-semibold text-sm flex items-center", viewMode === 'details' ? 'border-kala-secondary text-kala-secondary' : 'border-transparent text-kala-400 hover:text-white')}>
                    {canEditDetails ? <Edit size={16} className="mr-2"/> : <Eye size={16} className="mr-2"/>}
                    Details
                </button>
                <button onClick={() => setViewMode('changes')} className={cn("py-2 px-1 border-b-2 font-semibold text-sm flex items-center", viewMode === 'changes' ? 'border-kala-secondary text-kala-secondary' : 'border-transparent text-kala-400 hover:text-white')}><History size={16} className="mr-2"/>Changes</button>
                <button onClick={() => setViewMode('chat')} className={cn("py-2 px-1 border-b-2 font-semibold text-sm flex items-center", viewMode === 'chat' ? 'border-kala-secondary text-kala-secondary' : 'border-transparent text-kala-400 hover:text-white')}><Send size={16} className="mr-2"/>Chat</button>
            </div>
        </div>

        <div className="flex flex-col md:flex-row flex-grow h-[75vh]">
            {renderContent()}
        </div>

         <div className="p-4 border-t border-kala-700 bg-kala-800/50 flex justify-between items-center gap-3">
            <div>
                {isProposer && viewMode === 'details' && canEditDetails && (
                    <button onClick={handleSaveAndSubmit} disabled={!hasChanges} className="px-4 py-2 text-sm font-semibold rounded-lg bg-blue-500/20 text-blue-300 hover:bg-blue-500/40 flex items-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"><Send size={16}/> Save & Submit</button>
                )}
            </div>
            <div className="flex items-center gap-3">
                {canRespond && (
                    <>
                        <button onClick={() => onRespond(booking.id, 'REJECTED')} className="px-4 py-2 text-sm font-semibold rounded-lg bg-red-500/20 text-red-300 hover:bg-red-500/40 flex items-center gap-2"><XCircle size={16}/> Reject</button>
                        <button onClick={() => onRespond(booking.id, 'NEGOTIATE')} className="px-4 py-2 text-sm font-semibold rounded-lg bg-yellow-500/20 text-yellow-300 hover:bg-yellow-500/40 flex items-center gap-2"><Edit size={16}/> Negotiate</button>
                        <button onClick={() => onRespond(booking.id, 'ACCEPTED')} className="px-4 py-2 text-sm font-semibold rounded-lg bg-green-500/20 text-green-300 hover:bg-green-500/40 flex items-center gap-2"><CheckCircle size={16}/> Accept</button>
                    </>
                )}
                
                {isProposer && [UrgentBookingStatus.PENDING_ACCEPTANCE, UrgentBookingStatus.NEGOTIATION].includes(status) && (
                    <button onClick={() => onCancel(booking.id)} className="px-4 py-2 text-sm font-semibold rounded-lg bg-yellow-500/20 text-yellow-300 hover:bg-yellow-500/40 flex items-center gap-2"><Ban size={16}/> Cancel Booking</button>
                )}

                {isAdmin && (
                    <button onClick={() => onDelete(booking.id)} className="px-4 py-2 text-sm font-semibold rounded-lg bg-red-900/70 text-red-300 hover:bg-red-900/90 flex items-center gap-2"><Trash2 size={16}/> Delete</button>
                )}

                <button onClick={onClose} className="px-4 py-2 text-sm font-semibold text-kala-300 rounded-lg hover:bg-kala-700">Close</button>
            </div>
        </div>
      </div>
    </div>
  );
};

export default UrgentBookingChatModal;
