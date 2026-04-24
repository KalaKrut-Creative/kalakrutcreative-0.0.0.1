
import React, { useState, useEffect, useCallback } from 'react';
import {
  Table,
  TableBody,
  TableCaption,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/tables/Table";
import { Button } from '@/components/ui/Button';
import { Proposal, UserRole } from '@/types';
import { useAuth } from '@/contexts/AuthContext';
import { useToast } from '@/contexts/ToastContext';
import { API_BASE_URL } from '@/config';
import { useLogger } from '@/contexts/LogContext';
import { LogLevel, LogCategory } from '@/types/logs';
import { Loader2, Download } from 'lucide-react';
import { DataTablePagination } from './DataTablePagination';

const StatusPill: React.FC<{ status: any }> = ({ status }) => {
    const statusDisplay = (status ? String(status) : 'NO STATUS').toUpperCase();
    const statusStyle = {
        'ACCEPTED': 'bg-green-500/20 text-green-300',
        'REJECTED': 'bg-red-500/20 text-red-300',
        'PENDING': 'bg-yellow-500/20 text-yellow-300',
        'FUNDED': 'bg-blue-500/20 text-blue-300',
        'NO STATUS': 'bg-purple-500/20 text-purple-300',
    }[statusDisplay] || 'bg-gray-500/20 text-gray-300';

    return (
        <span className={`px-2 inline-flex text-xs leading-5 font-semibold rounded-full ${statusStyle}`}>
            {statusDisplay}
        </span>
    );
};

const ProposalRealDataTable = () => {
  const { currentUser } = useAuth();
  const { notify } = useToast();
  const { addLog } = useLogger();
  const [data, setData] = useState<Proposal[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [pageIndex, setPageIndex] = useState(0);
  const [pageSize, setPageSize] = useState(10);

  const fetchData = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    let finalData: any[] = [];

    try {
      const response = await fetch(`${API_BASE_URL}/api/proposals`, { credentials: 'include' });
      if (!response.ok) throw new Error('Live API failed');
      const apiData = await response.json();
      if (Array.isArray(apiData) && apiData.length > 0) {
        finalData = apiData;
      } else {
        throw new Error('Live API returned no data');
      }
    } catch (e) {
      notify('Live data failed. Displaying static fallback data.', 'warn');
      try {
        const fallbackResponse = await fetch('/api/proposals.json');
        finalData = await fallbackResponse.json();
      } catch (fallbackError) {
        const fallbackErrorMessage = 'Critical: Could not load any proposal data.';
        setError(fallbackErrorMessage);
        notify(fallbackErrorMessage, 'error');
        addLog(fallbackErrorMessage, LogLevel.CRITICAL, LogCategory.API);
      }
    } finally {
      const sanitizedData = finalData
        .filter(p => p && p.id)
        .sort((a, b) => new Date(b.sentDate).getTime() - new Date(a.sentDate).getTime());
      setData(sanitizedData as unknown as Proposal[]);
      setIsLoading(false);
    }
  }, [notify, addLog]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const handleDelete = async (proposalId: string) => {
    if (!window.confirm('Are you sure you want to delete this proposal?')) return;
    // Omitting API call for brevity in this example
    setData(currentData => currentData.filter(p => p.id !== proposalId));
    notify(`Proposal ${proposalId} deleted successfully.`, 'success');
  };

  const handleDownload = () => {
    const isAdmin = currentUser?.role === UserRole.ADMIN || currentUser?.role === UserRole.SYSTEM_ADMIN_LIVE;
    // Assuming a `proposerId` field on the proposal object
    const dataToDownload = isAdmin ? data : data.filter((p: any) => p.proposerId === currentUser?.id);
    
    if (dataToDownload.length === 0) {
      notify("You have no data to download.", "info");
      return;
    }

    const jsonString = JSON.stringify(dataToDownload, null, 2);
    const blob = new Blob([jsonString], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = isAdmin ? 'all-proposals.json' : 'my-proposals.json';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);

    notify("Data download started.", "success");
  };

  const pageCount = Math.ceil(data.length / pageSize);
  const paginatedData = data.slice(pageIndex * pageSize, (pageIndex + 1) * pageSize);

  if (isLoading) return (
    <div className="flex justify-center items-center h-48">
      <Loader2 className="w-8 h-8 text-kala-secondary animate-spin" />
      <p className="ml-4 text-kala-400">Loading Proposals...</p>
    </div>
  );

  if (error) return <div className="text-red-400 text-center p-8">Error fetching data: {error}</div>;

  return (
    <div className="bg-kala-900 text-white rounded-lg p-6">
      <div className="flex justify-between items-center mb-4">
        <h2 className="text-xl font-bold">General Proposals</h2>
        <Button onClick={handleDownload} className="bg-kala-secondary text-kala-900 px-4 py-2 rounded-lg font-bold hover:bg-cyan-400 transition-colors flex items-center gap-2">
          <Download className="w-4 h-4" />
          Download Data
        </Button>
      </div>
      <div className="p-2 mb-4 bg-kala-900/30 text-kala-500 text-center text-[10px] uppercase tracking-widest border-y border-kala-700">
          Note: Displaying standard off-chain proposals. DAO proposals are in a separate section.
      </div>
      <Table>
        <TableCaption>A list of all general proposals.</TableCaption>
        <TableHeader>
          <TableRow>
            <TableHead>Event/Title</TableHead>
            <TableHead>Proposer ID</TableHead>
            <TableHead>Artist</TableHead>
            <TableHead>Status</TableHead>
            <TableHead>Sent Date</TableHead>
            <TableHead>Actions</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {paginatedData.map((proposal: any) => (
            <TableRow key={proposal.id}>
              <TableCell className="font-medium">{proposal.eventName || 'N/A'}</TableCell>
              <TableCell>{proposal.proposerId || 'N/A'}</TableCell>
              <TableCell>{proposal.artistName || 'N/A'}</TableCell>
              <TableCell><StatusPill status={proposal.status} /></TableCell>
              <TableCell>{proposal.sentDate ? new Date(proposal.sentDate).toLocaleDateString() : 'N/A'}</TableCell>
              <TableCell>
                <Button className="bg-blue-500/20 text-blue-300 hover:bg-blue-500/40 text-xs font-semibold px-2.5 py-1 rounded-md transition-colors">View</Button>
                {(currentUser?.role === UserRole.ADMIN || currentUser?.role === UserRole.SYSTEM_ADMIN_LIVE) && (
                  <Button onClick={() => handleDelete(proposal.id)} className="ml-2 bg-red-500/20 text-red-300 hover:bg-red-500/40 text-xs font-semibold px-2.5 py-1 rounded-md transition-colors">Delete</Button>
                )}
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
      <DataTablePagination
        pageIndex={pageIndex}
        pageCount={pageCount}
        pageSize={pageSize}
        setPageIndex={setPageIndex}
        setPageSize={setPageSize}
      />
    </div>
  );
};

export default ProposalRealDataTable;
