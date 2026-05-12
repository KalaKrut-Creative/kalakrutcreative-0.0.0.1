
import { useState, useEffect, useCallback } from 'react';
import { ethers } from 'ethers';
import { Contract } from '@/types';
import { useToast } from '@/contexts/ToastContext';
import { API_BASE_URL } from '@/config';
import { useLogger } from '@/contexts/LogContext';
import { LogLevel, LogCategory } from '@/types/logs';
import { useWallet } from '@/contexts/WalletContext';
import { contractAddresses } from '@/data/contractAddresses';
import ContractFactoryABI from '@/abis/ContractFactory.json';

export const useContracts = () => {
  const [contracts, setContracts] = useState<Contract[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const { notify } = useToast();
  const { addLog } = useLogger();
  const { provider, isConnected } = useWallet();

  const fetchContracts = useCallback(async () => {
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
      setContracts(all);

    } catch (e: any) {
      const genericError = `Failed to load contract data: ${e.message}`;
      setError(genericError);
      addLog(genericError, LogLevel.ERROR, LogCategory.DATA);
    } finally {
      setIsLoading(false);
    }
  }, [provider, isConnected, notify, addLog]);

  useEffect(() => {
    fetchContracts();
  }, [fetchContracts]);

  return { contracts, isLoading, error, refetch: fetchContracts };
};
