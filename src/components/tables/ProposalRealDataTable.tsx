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
import { Loader2 } from 'lucide-react';
import { DataTablePagination } from './DataTablePagination';

const StatusPill: React.FC<{ status: any }> = ({ status }) => {
    const statusDisplay = (status ? String(status) : 'NO STATUS').toUpperCase();
    const statusStyle = {
        'ACCEPTED': 'bg-green-500/20 text-green-300',
        'REJECTED': 'bg-red-500/20 text-red-300',
        'PENDING': 'bg-yellow-500/20 text-yellow-300',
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
    let finalData: Proposal[] = [];

    try {
      addLog('Fetching off-chain proposals from live API', LogLevel.INFO, LogCategory.API);
      const response = await fetch(`${API_BASE_URL}/api/proposals`, { credentials: 'include' });
      
      if (!response.ok) {
        addLog(`Live API failed (status: ${response.status}). Falling back to static JSON.`, LogLevel.WARN, LogCategory.API);
        throw new Error('Live API failed');
      }
      
      const apiData = await response.json();

      if (Array.isArray(apiData) && apiData.length > 0) {
        finalData = apiData;
        addLog(`Successfully fetched ${apiData.length} proposals from live API.`, LogLevel.SUCCESS, LogCategory.API);
      } else {
         addLog('Live API returned no data. Falling back to static JSON.', LogLevel.INFO, LogCategory.API);
         throw new Error('Live API returned no data');
      }

    } catch (e: any) {
      const errorMessage = e instanceof Error ? e.message : String(e);
      addLog(`Primary fetch failed: ${errorMessage}. Attempting fallback.`, LogLevel.WARN, LogCategory.API);
      notify('Live data failed. Displaying static fallback data.', 'warn');
      
      try {
        const fallbackResponse = await fetch('/api/proposals.json');
        if (!fallbackResponse.ok) {
          throw new Error('Fallback static JSON also failed to load.');
        }
        finalData = await fallbackResponse.json();
        addLog(`Successfully fetched ${finalData.length} proposals from static JSON.`, LogLevel.INFO, LogCategory.API);
      } catch (fallbackError: any) {
        const fallbackErrorMessage = fallbackError instanceof Error ? fallbackError.message : String(fallbackError);
        setError(fallbackErrorMessage);
        notify(fallbackErrorMessage, 'error');
        addLog(`Fallback fetch also failed: ${fallbackErrorMessage}`, LogLevel.CRITICAL, LogCategory.API);
      }
    } finally {
        const sanitizedData = finalData
            .filter(p => p && p.id)
            .sort((a, b) => {
                const dateA = a.createdAt ? new Date(a.createdAt).getTime() : 0;
                const dateB = b.createdAt ? new Date(b.createdAt).getTime() : 0;
                return dateB - dateA;
            });
        
        setData(sanitizedData);
        setIsLoading(false);
    }
  }, [notify, addLog]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const handleDelete = async (proposalId: string) => {
    if (!window.confirm('Are you sure you want to delete this proposal?')) return;
    try {
      const response = await fetch(`${API_BASE_URL}/api/proposals/${proposalId}`, { method: 'DELETE', credentials: 'include' });
      if (!response.ok) throw new Error('Failed to delete proposal.');
      notify(`Proposal ${proposalId} deleted successfully.`, 'success');
      fetchData();
    } catch (err) {
      notify((err as Error).message, 'error');
    }
  };

  const pageCount = Math.ceil(data.length / pageSize);
  const paginatedData = data.slice(pageIndex * pageSize, (pageIndex + 1) * pageSize);

  if (isLoading) return (
    <div className="flex justify-center items-center h-48">
      <Loader2 className="w-8 h-8 text-kala-secondary animate-spin" />
      <p className="ml-4 text-kala-400">Loading Proposals...</p>
    </div>
  );

  if (error) return <div className="text-red-400 text-center p-8">Error fetching data: {error}</div>

  return (
    <div className="bg-kala-900 text-white rounded-lg p-6">
      <h2 className="text-xl font-bold mb-4">General Proposals</h2>
      <div className="p-2 mb-4 bg-kala-900/30 text-kala-500 text-center text-[10px] uppercase tracking-widest border-y border-kala-700">
          Note: Displaying standard off-chain proposals. DAO proposals are in a separate section.
      </div>
      <Table>
        <TableCaption>A list of all general proposals.</TableCaption>
        <TableHeader>
          <TableRow>
            <TableHead>Title</TableHead>
            <TableHead>From</TableHead>
            <TableHead>To</TableHead>
            <TableHead>Status</TableHead>
            <TableHead>Created At</TableHead>
            <TableHead>Actions</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {paginatedData.map((proposal) => (
            <TableRow key={proposal.id}>
              <TableCell className="font-medium">{proposal.title || 'N/A'}</TableCell>
              <TableCell>{proposal.from?.name || 'N/A'}</TableCell>
              <TableCell>{proposal.to?.name || 'N/A'}</TableCell>
              <TableCell><StatusPill status={proposal.status} /></TableCell>
              <TableCell>{proposal.createdAt ? new Date(proposal.createdAt).toLocaleDateString() : 'N/A'}</TableCell>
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
