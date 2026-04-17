import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { ethers } from 'ethers';
import {
  Table,
  TableBody,
  TableCaption,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/tables/Table";
import { Contract, UserRole } from '@/types';
import { useToast } from '@/contexts/ToastContext';
import { API_BASE_URL } from '@/config';
import { useLogger } from '@/contexts/LogContext';
import { LogLevel, LogCategory } from '@/types/logs';
import { Loader2, Search } from 'lucide-react';
import { useWallet } from '@/contexts/WalletContext';
import { contractAddresses } from '@/data/contractAddresses';
import ContractFactoryABI from '@/abis/ContractFactory.json';

const ActionButton: React.FC<{ onClick: () => void; className: string; children: React.ReactNode }> = ({ onClick, className, children }) => (
  <button
    onClick={onClick}
    className={`text-xs font-semibold px-2.5 py-1 rounded-md transition-colors ${className}`}>
    {children}
  </button>
);

const TableActions: React.FC<{ 
  contract: Contract;
  role: UserRole; 
  onAction: (action: string, contractId: string) => void;
}> = ({ contract, role, onAction }) => {

  const handleAction = (action: string) => {
    onAction(action, contract.id);
  };
  
  return (
      <div className="space-x-2">
        <ActionButton onClick={() => handleAction('view')} className="bg-blue-500/20 text-blue-300 hover:bg-blue-500/40">View</ActionButton>
      </div>
    );
};

const ContractFactoryRealDataTable = ({ currentUserRole, currentUserId }: { currentUserRole: UserRole, currentUserId: string }) => {
  const [allContracts, setAllContracts] = useState<Contract[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [page, setPage] = useState(1);
  const [searchTerm, setSearchTerm] = useState('');
  const { notify } = useToast();
  const { addLog } = useLogger();
  const { provider, isConnected } = useWallet();
  const PAGE_SIZE = 10;

  const fetchData = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    addLog("Starting contract data fetch.", LogLevel.INFO, LogCategory.DATA);

    try {
      let onChainContracts: Contract[] = [];
      let offChainContracts: Contract[] = [];

      if (provider && isConnected) {
        try {
          const contractFactory = new ethers.Contract(contractAddresses.ContractFactory, ContractFactoryABI.abi, provider);
          const contractCreatedEvents = await contractFactory.queryFilter(contractFactory.filters.ContractCreated());

          onChainContracts = contractCreatedEvents.map((event: any) => ({
            id: event.args.contractAddress,
            name: event.args.contractType,
            type: event.args.contractType,
            status: 'Active',
            // Additional details might be available in the event logs
          }));
          addLog(`Fetched ${onChainContracts.length} on-chain contracts.`, LogLevel.INFO, LogCategory.DATA);
        } catch (e: any) {
          const onChainError = "Could not load on-chain data. Check wallet connection or contract status.";
          addLog(`On-chain fetch failed: ${e.message}`, LogLevel.ERROR, LogCategory.DATA);
          setError(onChainError);
          notify(onChainError, 'error');
        }
      }

      try {
        let apiData;
        const response = await fetch(`${API_BASE_URL}/api/contracts`, { credentials: 'include' });

        if (response.ok) {
          apiData = await response.json();
          addLog(`Fetched ${apiData.length} off-chain contracts from REAL API.`, LogLevel.INFO, LogCategory.API);
        } else {
          addLog(`Real API failed. Mock data for contracts is not available.`, LogLevel.WARN, LogCategory.API);
          apiData = []; // No mock data available
          notify('Displaying only on-chain data. Could not connect to the real API.', 'warn');
        }
        
        if (Array.isArray(apiData)) {
            offChainContracts = apiData.map((contract: any): Contract => ({
                id: contract.id,
                name: contract.name,
                type: contract.type,
                status: contract.status,
            }));
        } else {
            throw new Error('Fetched off-chain data is not an array.');
        }

      } catch (e: any) {
        const offChainError = `Critical: Failed to load off-chain contract data: ${e.message}`;
        addLog(offChainError, LogLevel.CRITICAL, LogCategory.API);
        setError(prev => prev ? `${prev} | ${offChainError}` : offChainError);
        notify(offChainError, 'error');
      }
      
      const all = [...onChainContracts, ...offChainContracts].sort((a, b) => a.name.localeCompare(b.name));
      setAllContracts(all);

    } catch (e: any) {
      const genericError = `Failed to load contract data: ${e.message}`;
      setError(genericError);
      addLog(genericError, LogLevel.ERROR, LogCategory.DATA);
    } finally {
      setIsLoading(false);
    }
  }, [provider, isConnected, notify, addLog]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const filteredContracts = useMemo(() => {
      return allContracts.filter(contract => 
          contract.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
          contract.type.toLowerCase().includes(searchTerm.toLowerCase())
      );
  }, [allContracts, searchTerm]);

  const displayedContracts = useMemo(() => {
      return filteredContracts.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);
  }, [filteredContracts, page]);

  const hasMore = page * PAGE_SIZE < filteredContracts.length;

  if (isLoading && allContracts.length === 0) return (
    <div className="flex justify-center items-center h-48">
        <Loader2 className="w-8 h-8 text-kala-secondary animate-spin" />
        <p className="ml-4 text-kala-400">Loading Unified Contract Ledger...</p>
    </div>
  );

  return (
    <div className="bg-kala-900 text-white rounded-lg p-6">
        <div className="flex justify-between items-center mb-4">
            <h2 className="text-xl font-bold">Contract Factory</h2>
            <div className="relative">
                <Search className="absolute left-3 top-2.5 w-4 h-4 text-kala-500" />
                <input
                    type="text"
                    placeholder="Search by name or type..."
                    value={searchTerm}
                    onChange={e => setSearchTerm(e.target.value)}
                    className="bg-kala-800 border border-kala-700 rounded-full pl-10 pr-4 py-2 text-sm text-white focus:ring-1 focus:ring-kala-secondary outline-none w-72"
                />
            </div>
        </div>

        {error && <div className="p-4 mb-4 bg-yellow-500/10 text-yellow-400 text-center text-sm rounded-lg">Warning: {error}</div>}
        {!isConnected && (
            <div className="p-2 mb-4 bg-kala-900/30 text-kala-500 text-center text-[10px] uppercase tracking-widest border-y border-kala-700">
            Note: Wallet disconnected. On-chain data is unavailable.
            </div>
        )}

        <div className="overflow-x-auto">
            <Table>
                <TableCaption>A list of all created contracts.</TableCaption>
                <TableHeader>
                  <TableRow>
                    <TableHead>Contract Name</TableHead>
                    <TableHead>Type</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {displayedContracts.map((contract) => (
                    <TableRow key={contract.id}>
                      <TableCell>{contract.name}</TableCell>
                      <TableCell>{contract.type}</TableCell>
                      <TableCell>{contract.status}</TableCell>
                      <TableCell className="text-right">
                        <TableActions contract={contract} role={currentUserRole} onAction={() => {}} />
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
            </Table>
        </div>

        {displayedContracts.length === 0 && !isLoading && (
            <div className="text-center p-8 text-kala-500">
                <p>No contracts found for your search term.</p>
            </div>
        )}

        <div className="flex justify-between items-center mt-6">
            <button 
            onClick={() => setPage(p => Math.max(1, p - 1))}
            disabled={page === 1 || isLoading}
            className="px-4 py-2 bg-kala-700 hover:bg-kala-600 text-white font-bold rounded-lg disabled:opacity-50 transition-colors"
            >
            Previous
            </button>
            <span className="text-kala-400">Page {page} of {Math.ceil(filteredContracts.length / PAGE_SIZE)}</span>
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

export default ContractFactoryRealDataTable;
