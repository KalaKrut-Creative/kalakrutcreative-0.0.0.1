import React, { useState, useMemo } from 'react';
import { format } from 'date-fns';
import {
  Table,
  TableBody,
  TableCaption,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/tables/Table";
import { UrgentBooking, User, UserRole, UrgentBookingStatus } from '@/types';
import { useLogger } from '@/contexts/LogContext';
import { LogLevel, LogCategory } from '@/types/logs';
import { Loader2, Search, CheckCircle, XCircle, Ban, Send, ThumbsUp, MessageSquare, Download, Trash2, Eye } from 'lucide-react';
import { useUrgentBookings } from '@/hooks/data/useUrgentBookings';
import { DataTablePagination } from './DataTablePagination';
import { Badge } from '@/components/ui/Badge';
import UrgentBookingChatModal from '@/components/modals/UrgentBookingChatModal';
import { Switch } from "@/components/ui/Switch";
import { Label } from "@/components/ui/Label";


// Action button component for consistent styling
const ActionButton: React.FC<{ onClick: () => void; className: string; children: React.ReactNode; disabled?: boolean; }> = ({ onClick, className, children, disabled }) => (
    <button
        onClick={onClick}
        disabled={disabled}
        className={`text-xs font-semibold px-2.5 py-1 rounded-md transition-colors flex items-center gap-1.5 ${className} ${disabled ? 'opacity-50 cursor-not-allowed' : ''}`}>{children}</button>
);

// Color mapping for different booking statuses
const statusColors: Record<UrgentBookingStatus, string> = {
    DRAFT: 'bg-gray-500/10 text-gray-400 border-gray-600',
    PENDING_ACCEPTANCE: 'bg-yellow-500/10 text-yellow-300 border-yellow-600',
    CONFIRMED: 'bg-teal-500/10 text-teal-300 border-teal-600',
    NEGOTIATION: 'bg-orange-500/10 text-orange-300 border-orange-600',
    IN_PROGRESS: 'bg-blue-500/10 text-blue-300 border-blue-600',
    WORK_SUBMITTED: 'bg-purple-500/10 text-purple-300 border-purple-600',
    COMPLETED: 'bg-green-500/10 text-green-300 border-green-600',
    REJECTED: 'bg-red-500/10 text-red-400 border-red-600',
    CANCELLED: 'bg-gray-700/10 text-gray-500 border-gray-700',
};

interface UrgentBookingsRealDataTableProps {
  currentUser: User;
}

const UrgentBookingsRealDataTable: React.FC<UrgentBookingsRealDataTableProps> = ({ currentUser }) => {
  const [useMockData, setUseMockData] = useState(false);
  const [filter, setFilter] = useState('');
  const [pageIndex, setPageIndex] = useState(0);
  const [pageSize, setPageSize] = useState(5);
  const [isUpdating, setIsUpdating] = useState<string | null>(null);
  const [selectedBookingId, setSelectedBookingId] = useState<string | null>(null);
  const [isChatOpen, setIsChatOpen] = useState(false);
  const { addLog } = useLogger();

  const isAdmin = currentUser.role === UserRole.ADMIN || currentUser.role === UserRole.SYSTEM_ADMIN_LIVE;
  
  const { 
      bookings, 
      isLoading, 
      error, 
      deleteBooking,
      respondToBooking,
      cancelBooking,
      submitWorkForBooking,
      completeBooking,
      submitForReview,
      sendChatMessage,
      updateBooking,
      refetch: refetchBookings // Using the refetch function from the hook
  } = useUrgentBookings(isAdmin, currentUser.id, useMockData);

  const handleAction = async (bookingId: string, action: () => Promise<any>, actionName: string) => {
    setIsUpdating(bookingId);
    try {
        await action();
        addLog(`Action '${actionName}' for booking ${bookingId} succeeded.`, LogLevel.INFO, LogCategory.DATA);

        // The hook already refetches, so we just need to handle UI state.
        if (['respond', 'cancel', 'delete'].includes(actionName)) {
            setIsChatOpen(false);
            setSelectedBookingId(null);
        }
    } catch (err) {
        addLog(`Action '${actionName}' for booking ${bookingId} failed.`, LogLevel.ERROR, LogCategory.DATA);
    } finally {
        setIsUpdating(null);
    }
  };

  const handleDelete = (id: string) => {
    if (window.confirm('Are you sure you want to permanently delete this booking? This action cannot be undone.')) {
        handleAction(id, () => deleteBooking(id), 'delete');
    }
  };
  
  const handleRespond = (id: string, response: 'ACCEPTED' | 'REJECTED') => {
      handleAction(id, () => respondToBooking(id, response), 'respond');
  };

  const handleCancel = (id: string) => {
    if (window.confirm('Are you sure you want to cancel this booking?')) {
      handleAction(id, () => cancelBooking(id), 'cancel');
    }
  };
  
  const handleSubmitWork = (id: string) => {
      handleAction(id, () => submitWorkForBooking(id), 'submit work');
  };

  const handleComplete = (id: string) => {
      handleAction(id, () => completeBooking(id), 'complete');
  };

  // This function will now be passed to the modal to handle the submission.
  const handleUpdateAndSubmitForReview = async (bookingId: string, updates: Partial<UrgentBooking>) => {
    setIsUpdating(bookingId);
    try {
      const success = await updateBooking(bookingId, updates);
      if (success) {
        // After a successful update, call the submitForReview action.
        await submitForReview(bookingId);
        setIsChatOpen(false); // Close modal on success
        setSelectedBookingId(null);
      }
      return success;
    } finally {
      setIsUpdating(null);
    }
  };

  const openChatModal = (booking: UrgentBooking) => {
      setSelectedBookingId(booking.id);
      setIsChatOpen(true);
  };

  const filteredBookings = useMemo(() => bookings.filter((booking: UrgentBooking) =>
    Object.values(booking).some((value) =>
      String(value).toLowerCase().includes(filter.toLowerCase())
    )
  ), [bookings, filter]);

  const pageCount = Math.ceil(filteredBookings.length / pageSize);
  
  const paginatedBookings = useMemo(() => filteredBookings.slice(
    pageIndex * pageSize,
    (pageIndex + 1) * pageSize
  ), [filteredBookings, pageIndex, pageSize]);

  const downloadAsCSV = () => {
    const headers = ['Artist', 'Booker', 'Event', 'Date', 'Budget', 'Status'];
    const csvContent = [headers.join(','), ...bookings.map(b => [
        b.artistName,
        b.proposer?.name || 'N/A',
        b.eventName,
        format(new Date(b.eventDate), 'PPP'),
        b.budget.toFixed(2),
        b.status
    ].join(','))].join('\n');

    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.setAttribute('href', url);
    link.setAttribute('download', 'urgent-bookings.csv');
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    addLog('Downloaded urgent bookings as CSV', LogLevel.INFO, LogCategory.DATA);
  };

  // Simplification: Derive the selected booking directly from the master list.
  // This ensures the data passed to the modal is always fresh.
  const selectedBooking = useMemo(() => 
    selectedBookingId ? bookings.find(b => b.id === selectedBookingId) : null,
    [bookings, selectedBookingId]
  );

  const isModalRecipient = selectedBooking ? (String(selectedBooking.recipientId || selectedBooking.recipient?.id) === String(currentUser.id)) : false;
  const isModalProposer = selectedBooking ? (String(selectedBooking.proposerId || selectedBooking.proposer?.id) === String(currentUser.id)) : false;

  return (
    <div className="bg-kala-900 text-white rounded-lg p-6">
        <div className="flex justify-between items-center mb-4">
            <div className="relative">
                <Search className="absolute left-3 top-2.5 w-4 h-4 text-kala-500" />
                <input
                    type="text"
                    placeholder="Filter bookings..."
                    value={filter}
                    onChange={(e) => {
                        setFilter(e.target.value)
                        setPageIndex(0)
                    }}
                    className="bg-kala-800 border border-kala-700 rounded-full pl-10 pr-4 py-2 text-sm text-white focus:ring-1 focus:ring-kala-secondary outline-none w-64"
                />
            </div>
            <div className="flex items-center gap-4">
                <button onClick={downloadAsCSV} className="flex items-center gap-2 text-sm text-kala-300 hover:text-white"><Download size={16}/>Download CSV</button>
                {process.env.NEXT_PUBLIC_ENABLE_MOCK_DATA_SWITCH === 'true' && (
                    <div className="flex items-center space-x-2">
                        <Switch id="mock-data-toggle" checked={useMockData} onCheckedChange={setUseMockData} />
                        <Label htmlFor="mock-data-toggle" className="text-sm">Use Mock Data</Label>
                    </div>
                )}
            </div>
        </div>

      {isLoading && bookings.length === 0 ? (
        <div className="flex justify-center items-center h-48">
            <Loader2 className="w-8 h-8 text-kala-secondary animate-spin" />
            <p className="ml-4 text-kala-400">Loading urgent bookings...</p>
        </div>
      ) : error ? (
        <div className="p-4 mb-4 bg-yellow-500/10 text-yellow-400 text-center text-sm rounded-lg">Warning: {error}</div>
      ) : (
        <>
            <Table>
                <TableCaption>A list of your recent urgent bookings.</TableCaption>
                <TableHeader>
                    <TableRow>
                        <TableHead>Artist</TableHead>
                        <TableHead>Booker</TableHead>
                        <TableHead>Event</TableHead>
                        <TableHead>Date</TableHead>
                        <TableHead>Budget</TableHead>
                        <TableHead>Status</TableHead>
                        <TableHead className="text-right">Actions</TableHead>
                    </TableRow>
                </TableHeader>
                <TableBody>
                    {paginatedBookings.map((booking) => {
                        const proposerId = booking.proposerId || booking.proposer?.id;
                        const isProposer = !!proposerId && String(proposerId) === String(currentUser.id);

                        const recipientId = booking.recipientId || booking.recipient?.id;
                        const isRecipient = !!recipientId && String(recipientId) === String(currentUser.id);
                        
                        const isUpdatingThis = isUpdating === booking.id;
                        const status = booking.status || UrgentBookingStatus.DRAFT;

                        return (
                            <TableRow key={booking.id}>
                                <TableCell>{booking.artistName}</TableCell>
                                <TableCell>{booking.proposer?.name || 'N/A'}</TableCell>
                                <TableCell>{booking.eventName}</TableCell>
                                <TableCell>{format(new Date(booking.eventDate), 'PPP')}</TableCell>
                                <TableCell>${booking.budget.toFixed(2)}</TableCell>
                                <TableCell>
                                    <Badge className={statusColors[status] || statusColors.DRAFT}>
                                        {status.replace(/_/g, ' ')}
                                    </Badge>
                                </TableCell>
                                <TableCell className="text-right">
                                    {isUpdatingThis ? (
                                        <div className="flex justify-end items-center h-full">
                                            <Loader2 className="w-4 h-4 text-kala-secondary animate-spin" />
                                        </div>
                                    ) : (
                                        <div className="flex gap-2 justify-end">
                                            {status === UrgentBookingStatus.DRAFT && (isProposer || isRecipient) && (
                                                <ActionButton onClick={() => openChatModal(booking)} className="bg-blue-500/20 text-blue-300 hover:bg-blue-500/40"><Eye size={14}/> View & Negotiate</ActionButton>
                                            )}
                                            {[UrgentBookingStatus.PENDING_ACCEPTANCE, UrgentBookingStatus.NEGOTIATION].includes(status) && (isProposer || isRecipient) && (
                                                <ActionButton onClick={() => openChatModal(booking)} className="bg-orange-500/20 text-orange-300 hover:bg-orange-500/40"><MessageSquare size={14}/> Negotiate</ActionButton>
                                            )}
                                            {[
                                                UrgentBookingStatus.CONFIRMED,
                                                UrgentBookingStatus.IN_PROGRESS,
                                                UrgentBookingStatus.WORK_SUBMITTED,
                                                UrgentBookingStatus.COMPLETED
                                            ].includes(status) && (isProposer || isRecipient) && (
                                                <ActionButton onClick={() => openChatModal(booking)} className="bg-gray-500/20 text-gray-300 hover:bg-gray-500/40"><MessageSquare size={14}/> Chat</ActionButton>
                                            )}

                                            {isRecipient && [UrgentBookingStatus.PENDING_ACCEPTANCE, UrgentBookingStatus.NEGOTIATION].includes(status) && (
                                                <>
                                                    <ActionButton onClick={() => handleRespond(booking.id, 'ACCEPTED')} className="bg-green-500/20 text-green-300 hover:bg-green-500/40"><CheckCircle size={14}/> Accept</ActionButton>
                                                    <ActionButton onClick={() => handleRespond(booking.id, 'REJECTED')} className="bg-red-500/20 text-red-300 hover:bg-red-500/40"><XCircle size={14}/> Reject</ActionButton>
                                                </>
                                            )}
                                            
                                            {isProposer && [UrgentBookingStatus.DRAFT, UrgentBookingStatus.PENDING_ACCEPTANCE, UrgentBookingStatus.NEGOTIATION].includes(status) && (
                                                 <ActionButton onClick={() => handleCancel(booking.id)} className="bg-red-900/40 text-red-400 hover:bg-red-900/60"><Ban size={14}/> Cancel</ActionButton>
                                            )}
                                            
                                            {isRecipient && status === UrgentBookingStatus.IN_PROGRESS && (
                                                <ActionButton onClick={() => handleSubmitWork(booking.id)} className="bg-cyan-500/20 text-cyan-300 hover:bg-cyan-500/40"><Send size={14}/> Submit Work</ActionButton>
                                            )}

                                            {isProposer && status === UrgentBookingStatus.WORK_SUBMITTED && (
                                                 <ActionButton onClick={() => handleComplete(booking.id)} className="bg-indigo-500/20 text-indigo-300 hover:bg-indigo-500/40"><ThumbsUp size={14}/> Approve & Complete</ActionButton>
                                            )}
                                            
                                            {isAdmin && (
                                                <ActionButton onClick={() => handleDelete(booking.id)} className="bg-red-900/70 text-red-300 hover:bg-red-900/90"><Trash2 size={14}/> Delete</ActionButton>
                                            )}
                                        </div>
                                    )}
                                </TableCell>
                            </TableRow>
                        );
                    })}
                </TableBody>
            </Table>
            <DataTablePagination 
                pageIndex={pageIndex}
                pageCount={pageCount}
                pageSize={pageSize}
                setPageIndex={setPageIndex}
                setPageSize={setPageSize}
            />
        </>
      )}
      {isChatOpen && selectedBooking && (
        <UrgentBookingChatModal 
            isOpen={isChatOpen}
            onClose={() => {
              setIsChatOpen(false);
              setSelectedBookingId(null);
            }}
            booking={selectedBooking}
            currentUser={currentUser}
            onMessageSent={sendChatMessage}
            onUpdate={handleUpdateAndSubmitForReview} // Pass the new combined function
            isProposer={isModalProposer}
            isRecipient={isModalRecipient}
            isAdmin={isAdmin}
            onRespond={handleRespond}
            onCancel={handleCancel}
            onDelete={handleDelete}
            onSubmitForReview={() => submitForReview(selectedBooking.id)} // Keep this for explicit submissions if needed elsewhere
        />
      )}
    </div>
  );
};

export default UrgentBookingsRealDataTable;
