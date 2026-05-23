import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  Table,
  TableBody,
  TableCaption,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "./Table";
import { Transaction, UserRole, TransactionStatus } from '@/types';
import { useToast } from '@/contexts/ToastContext';
import { API_BASE_URL } from '@/config';
import { useLogger } from '@/contexts/LogContext';
import { LogLevel, LogCategory } from '@/types/logs';
import { Loader2, Search } from 'lucide-react';

interface TransactionRealDataTableProps {
  currentUserRole: UserRole;
}

const StatusPill: React.FC<{ status: TransactionStatus }> = ({ status }) => {
    const statusStyle = {
        [TransactionStatus.PENDING]: 'bg-yellow-500/20 text-yellow-300',
        [TransactionStatus.COMPLETED]: 'bg-green-500/20 text-green-300',
        [TransactionStatus.FAILED]: 'bg-red-500/20 text-red-300',
    }[status] || 'bg-gray-500/20 text-gray-300';

    return <span className={`px-2 inline-flex text-xs leading-5 font-semibold rounded-full ${statusStyle}`}>{status}</span>;
};

const ActionButton: React.FC<{ onClick: () => void; className: string; children: React.ReactNode }> = ({ onClick, className, children }) => (
  <button
    onClick={onClick}
    className={`text-xs font-semibold px-2.5 py-1 rounded-md transition-colors ${className}`}>
    {children}
  </button>
);

const TableActions: React.FC<{ 
  transaction: Transaction;
  role: UserRole; 
  onAction: (action: string, transactionId: string) => void;
}> = ({ transaction, role, onAction }) => {

  const handleAction = (action: string) => {
    onAction(action, transaction.id);
  };

  if (role === UserRole.ADMIN || role === UserRole.SYSTEM_ADMIN_LIVE) {
    return (
        <div className="space-x-2">
          <ActionButton onClick={() => handleAction('approve')} className="bg-green-500/20 text-green-300 hover:bg-green-500/40">Approve</ActionButton>
          <ActionButton onClick={() => handleAction('reject')} className="bg-red-500/20 text-red-300 hover:bg-red-500/40">Reject</ActionButton>
        </div>
      );
  }
  
  return <></>;
};

const TransactionRealDataTable: React.FC<TransactionRealDataTableProps> = ({ currentUserRole }) => {
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [allTransactions, setAllTransactions] = useState<Transaction[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [page, setPage] = useState(1);
  const [searchTerm, setSearchTerm] = useState('');
  const [usingMockData, setUsingMockData] = useState(false);
  const { notify } = useToast();
  const { addLog } = useLogger();
  const PAGE_SIZE = 10;

  const fetchData = useCallback(async (pageNum: number, search: string) => {
    setIsLoading(true);
    setError(null);
    try {
        const params = new URLSearchParams({ page: pageNum.toString(), limit: PAGE_SIZE.toString(), search: search });
        const url = `${API_BASE_URL}/api/transactions?${params.toString()}`;
        const response = await fetch(url, { credentials: 'include' });

        if (!response.ok) {
            throw new Error('API endpoint not found, falling back to mock data.');
        }
        
        const data = await response.json();
        setTransactions(data);
        setUsingMockData(false);
        addLog('Fetched transactions from API', LogLevel.INFO, LogCategory.API);

    } catch (apiError: unknown) {
        addLog(`API fetch failed, falling back to mock data: ${(apiError as Error).message}`, LogLevel.WARN, LogCategory.API);
        setUsingMockData(true);
        try {
            const mockResponse = await fetch('/transactions.json');
            if (!mockResponse.ok) throw new Error('Failed to fetch mock data');
            const mockData = await mockResponse.json();
            setAllTransactions(mockData);
            if (process.env.NODE_ENV === 'development') {
              notify('Displaying mock data. Server not reachable.', 'warn');
            }
        } catch (mockError) {
            const finalError = `Critical: Failed to fetch from API and mock data: ${(mockError as Error).message}`;
            setError(finalError);
            notify(finalError, 'error');
            addLog(finalError, LogLevel.CRITICAL, LogCategory.API);
        }
    } finally {
        setIsLoading(false);
    }
  }, [notify, addLog]);

  useEffect(() => {
    const debounce = setTimeout(() => {
      if (page !== 1) setPage(1);
      fetchData(usingMockData ? 1 : page, searchTerm);
    }, 500);
    return () => clearTimeout(debounce);
  }, [searchTerm, fetchData, page, usingMockData]);
  
  useEffect(() => {
      if (!usingMockData) {
          fetchData(page, searchTerm);
      }
  }, [page, usingMockData, fetchData, searchTerm]);

  const handleAction = (action: string, transactionId: string) => {
    notify(`Action '${action}' triggered for transaction '${transactionId}'.`, 'info');
  };

  const displayedTransactions = useMemo(() => {
    if (!usingMockData) return transactions;
    const filtered = allTransactions.filter(t => 
      t.description.toLowerCase().includes(searchTerm.toLowerCase()) ||
      t.id.toLowerCase().includes(searchTerm.toLowerCase())
    );
    return filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);
  }, [transactions, allTransactions, page, searchTerm, usingMockData]);

  const totalFilteredCount = useMemo(() => {
    if (!usingMockData) return 0;
    return allTransactions.filter(t => 
        t.description.toLowerCase().includes(searchTerm.toLowerCase()) ||
        t.id.toLowerCase().includes(searchTerm.toLowerCase())
    ).length;
  }, [allTransactions, searchTerm, usingMockData]);

  const hasMore = usingMockData
    ? page * PAGE_SIZE < totalFilteredCount
    : transactions.length === PAGE_SIZE;

    if (isLoading && displayedTransactions.length === 0) return (
        <div className="flex justify-center items-center h-48">
            <Loader2 className="w-8 h-8 text-kala-secondary animate-spin" />
            <p className="ml-4 text-kala-400">Loading transactions...</p>
        </div>
    );
    if (error) return <div className="text-center p-8 text-red-500 bg-red-500/10 rounded-lg">Error: {error}</div>;

  return (
    <div className="bg-kala-900 text-white rounded-lg p-6">
      <div className="flex justify-between items-center mb-4">
        <h2 className="text-xl font-bold">Transactions</h2>
        <div className="relative">
            <Search className="absolute left-3 top-2.5 w-4 h-4 text-kala-500" />
            <input
                type="text"
                placeholder="Search transactions..."
                value={searchTerm}
                onChange={e => setSearchTerm(e.target.value)}
                className="bg-kala-800 border border-kala-700 rounded-full pl-10 pr-4 py-2 text-sm text-white focus:ring-1 focus:ring-kala-secondary outline-none w-64"
            />
        </div>
      </div>
      <Table>
        <TableCaption>A list of all transactions. {usingMockData && "(Displaying Mock Data)"}</TableCaption>
        <TableHeader>
          <TableRow>
            <TableHead>Transaction ID</TableHead>
            <TableHead>Date</TableHead>
            <TableHead>Description</TableHead>
            <TableHead>Amount</TableHead>
            <TableHead>Currency</TableHead>
            <TableHead>Status</TableHead>
            <TableHead className="text-right">Actions</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {displayedTransactions.map((transaction) => (
            <TableRow key={transaction.id}>
              <TableCell className="font-mono text-xs">{transaction.id}</TableCell>
              <TableCell>{new Date(transaction.date).toLocaleString()}</TableCell>
              <TableCell>{transaction.description}</TableCell>
              <TableCell>{transaction.amount}</TableCell>
              <TableCell>{transaction.currency}</TableCell>
              <TableCell><StatusPill status={transaction.status} /></TableCell>
              <TableCell className="text-right">
                  <TableActions transaction={transaction} role={currentUserRole} onAction={handleAction} />
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
      <div className="flex justify-between items-center mt-6">
        <button 
          onClick={() => setPage(p => Math.max(1, p - 1))}
          disabled={page === 1 || isLoading}
          className="px-4 py-2 bg-kala-700 hover:bg-kala-600 text-white font-bold rounded-lg disabled:opacity-50 transition-colors"
        >
          Previous
        </button>
        <span className="text-kala-400">Page {page}</span>
        <button 
          onClick={() => setPage(p => p + 1)}
          disabled={!hasMore || isLoading}
          className="px-4 py-2 bg-kala-700 hover:bg-kala-600 text-white font-bold rounded-lg disabled:opacity-50 transition-colors"
        >
          Next
        </button>
      </div>
    </div>
  );
};

export default TransactionRealDataTable;
