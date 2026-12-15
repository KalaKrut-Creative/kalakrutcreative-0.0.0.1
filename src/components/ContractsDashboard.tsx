import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { AlertTriangle, CheckCircle, ExternalLink, FileSignature, Search } from 'lucide-react';
import { API_BASE_URL } from '@/config';
import { useAuth } from '@/contexts/AuthContext';
import { UserRole } from '@/types';
import { contractAddresses } from '@/data/contractAddresses';

interface AgreementRecord {
  id: string;
  title: string;
  terms: string;
  status: string;
  createdAt: string;
  initiator?: { name?: string };
  parties?: Array<{ id: string; name?: string }>;
  escrow?: { id: string; escrowAddress?: string; status: string };
}

interface NftRecord {
  id: string;
  tokenId: number;
  contractAddress: string;
  metadataUrl: string;
  owner?: { name?: string };
}

interface EscrowRecord {
  id: string;
  amount: string | number;
  escrowAddress?: string;
  status: string;
  contract?: { title?: string };
  parties?: Array<{ id: string; name?: string }>;
}

interface RegistryRecord {
  id: string;
  name: string;
  address: string;
  version: string;
  factory?: { name?: string };
}

const ContractsDashboard: React.FC = () => {
  const { currentUser, token } = useAuth();
  const [searchTerm, setSearchTerm] = useState('');
  const [agreements, setContracts] = useState<AgreementRecord[]>([]);
  const [nfts, setNfts] = useState<NftRecord[]>([]);
  const [escrows, setEscrows] = useState<EscrowRecord[]>([]);
  const [registry, setRegistry] = useState<RegistryRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const isAdmin = currentUser?.role === UserRole.ADMIN || currentUser?.role === UserRole.SYSTEM_ADMIN_LIVE;

  useEffect(() => {
    if (!token) {
      setLoading(false);
      setError('Sign in to view contracts assigned to your account.');
      return;
    }

    const headers = { Authorization: `Bearer ${token}` };
    Promise.all([
      fetch(`${API_BASE_URL}/api/contracts`, { headers }),
      fetch(`${API_BASE_URL}/api/nfts`, { headers }),
      fetch(`${API_BASE_URL}/api/escrows`, { headers }),
      isAdmin ? fetch(`${API_BASE_URL}/api/smart-contracts`, { headers }) : null,
    ].filter(Boolean).map((request) => request as Promise<Response>))
      .then(async (responses) => {
        const [contractsResponse, nftResponse, escrowResponse, registryResponse] = responses;
        if ([contractsResponse, nftResponse, escrowResponse].some((response) => !response.ok)) {
          throw new Error('Some contract records could not be loaded.');
        }

        const [contractData, nftData, escrowData] = await Promise.all([
          contractsResponse.json(),
          nftResponse.json(),
          escrowResponse.json(),
        ]);
        setContracts(Array.isArray(contractData) ? contractData : []);
        setNfts(Array.isArray(nftData) ? nftData : []);
        setEscrows(Array.isArray(escrowData) ? escrowData : []);

        if (registryResponse) {
          if (!registryResponse.ok) throw new Error('The deployed contract registry could not be loaded.');
          const registryData = await registryResponse.json();
          setRegistry(Array.isArray(registryData) ? registryData : []);
        }
      })
      .catch((loadError) => setError(loadError instanceof Error ? loadError.message : 'Contract records could not be loaded.'))
      .finally(() => setLoading(false));
  }, [token, isAdmin]);

  const matchesSearch = useCallback(
    (value: unknown) =>
      !searchTerm || JSON.stringify(value).toLowerCase().includes(searchTerm.toLowerCase()),
    [searchTerm],
  );

  const visibleAgreements = useMemo(() => agreements.filter(matchesSearch), [agreements, matchesSearch]);
  const visibleNfts = useMemo(() => nfts.filter(matchesSearch), [nfts, matchesSearch]);
  const visibleEscrows = useMemo(() => escrows.filter(matchesSearch), [escrows, matchesSearch]);
  const visibleRegistry = useMemo(() => registry.filter(matchesSearch), [registry, matchesSearch]);

  const contractSections = [
    { title: 'Agreement Contracts', icon: <CheckCircle className="w-6 h-6 text-green-400" />, records: visibleAgreements },
    { title: 'NFTs', icon: <FileSignature className="w-6 h-6 text-purple-400" />, records: visibleNfts },
    { title: 'Escrows', icon: <AlertTriangle className="w-6 h-6 text-amber-400" />, records: visibleEscrows },
  ];

  return (
    <div className="p-2 sm:p-6 bg-kala-900 min-h-screen text-white">
      <div className="flex items-center gap-4 mb-2">
        <FileSignature className="w-8 h-8 text-kala-secondary" />
        <h1 className="text-3xl font-bold">Contracts & Agreements</h1>
      </div>
      <p className="text-kala-400 mb-8">
        {isAdmin ? 'Read-only inventory of all portal and user contract records.' : 'Read-only records belonging to you.'}
      </p>

      {error && (
        <div className="bg-red-500/10 border border-red-500/20 text-red-300 p-4 mb-6 rounded-lg flex items-center gap-3" role="alert">
          <AlertTriangle className="w-5 h-5" />
          <p>{error}</p>
        </div>
      )}

      <div className="mb-8 relative">
        <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-kala-500" />
        <input
          value={searchTerm}
          onChange={(event) => setSearchTerm(event.target.value)}
          placeholder="Search contracts, addresses, status..."
          className="w-full bg-kala-800 border border-kala-700 rounded-lg pl-12 pr-4 py-3 text-white focus:outline-none focus:ring-2 focus:ring-kala-secondary"
        />
      </div>

      {loading ? (
        <div className="text-kala-400 py-12 text-center">Loading contract records...</div>
      ) : (
        <div className="space-y-8">
          {contractSections.map(({ title, icon, records }) => (
            <section key={title} className="bg-kala-800/40 border border-kala-700 p-4 sm:p-6 rounded-xl">
              <div className="flex items-center gap-3 mb-4">
                {icon}
                <h2 className="text-2xl font-semibold text-white">{title}</h2>
              </div>
              {records.length === 0 ? (
                <p className="text-kala-500 py-6 text-center">No records found.</p>
              ) : (
                <div className="space-y-3">
                  {title === 'Agreement Contracts' && visibleAgreements.map((contract) => (
                    <article key={contract.id} className="p-4 rounded-lg border border-kala-700 bg-kala-900/50">
                      <div className="flex flex-col sm:flex-row sm:justify-between gap-3">
                        <div>
                          <p className="font-bold text-white">{contract.title}</p>
                          <p className="text-xs text-kala-400 mt-1">Status: {contract.status}</p>
                          {isAdmin && contract.initiator?.name && <p className="text-xs text-kala-500 mt-1">Initiator: {contract.initiator.name}</p>}
                        </div>
                        {contract.escrow?.escrowAddress && (
                          <a href={`https://sepolia.etherscan.io/address/${contract.escrow.escrowAddress}`} target="_blank" rel="noopener noreferrer" className="text-xs font-mono text-kala-300 flex items-center gap-1 hover:text-kala-secondary">
                            Escrow {contract.escrow.escrowAddress.slice(0, 10)}... <ExternalLink className="w-3 h-3" />
                          </a>
                        )}
                      </div>
                    </article>
                  ))}
                  {title === 'NFTs' && visibleNfts.map((nft) => (
                    <article key={nft.id} className="p-4 rounded-lg border border-kala-700 bg-kala-900/50">
                      <div className="flex flex-col sm:flex-row sm:justify-between gap-3">
                        <div>
                          <p className="font-bold text-white">NFT #{nft.tokenId}</p>
                          <p className="text-xs text-kala-400 mt-1 font-mono">{nft.contractAddress}</p>
                          {isAdmin && nft.owner?.name && <p className="text-xs text-kala-500 mt-1">Owner: {nft.owner.name}</p>}
                        </div>
                        <a href={`https://sepolia.etherscan.io/address/${nft.contractAddress}`} target="_blank" rel="noopener noreferrer" className="text-xs text-kala-300 flex items-center gap-1 hover:text-kala-secondary">
                          View contract <ExternalLink className="w-3 h-3" />
                        </a>
                      </div>
                    </article>
                  ))}
                  {title === 'Escrows' && visibleEscrows.map((escrow) => (
                    <article key={escrow.id} className="p-4 rounded-lg border border-kala-700 bg-kala-900/50">
                      <div className="flex flex-col sm:flex-row sm:justify-between gap-3">
                        <div>
                          <p className="font-bold text-white">{escrow.contract?.title || 'Escrow agreement'}</p>
                          <p className="text-xs text-kala-400 mt-1">Amount: {String(escrow.amount)} | Status: {escrow.status}</p>
                        </div>
                        {escrow.escrowAddress && (
                          <a href={`https://sepolia.etherscan.io/address/${escrow.escrowAddress}`} target="_blank" rel="noopener noreferrer" className="text-xs font-mono text-kala-300 flex items-center gap-1 hover:text-kala-secondary">
                            {escrow.escrowAddress.slice(0, 10)}... <ExternalLink className="w-3 h-3" />
                          </a>
                        )}
                      </div>
                    </article>
                  ))}
                </div>
              )}
            </section>
          ))}

          {isAdmin && (
            <section className="bg-kala-800/40 border border-kala-700 p-4 sm:p-6 rounded-xl">
              <div className="flex items-center gap-3 mb-4">
                <CheckCircle className="w-6 h-6 text-green-400" />
                <h2 className="text-2xl font-semibold text-white">Deployed Portal Contracts</h2>
              </div>
              <div className="space-y-3 mb-6">
                {Object.entries(contractAddresses).filter(([name, address]) => matchesSearch({ name, address })).map(([name, address]) => (
                  <div key={name} className="p-3 rounded-lg border border-green-500/20 bg-green-900/10 flex justify-between items-center gap-3">
                    <span className="text-green-300 font-semibold">{name}</span>
                    <a href={`https://sepolia.etherscan.io/address/${address}`} target="_blank" rel="noopener noreferrer" className="text-xs font-mono text-kala-300 flex items-center gap-1 hover:text-kala-secondary">
                      {address.slice(0, 10)}... <ExternalLink className="w-3 h-3" />
                    </a>
                  </div>
                ))}
              </div>
              <h3 className="text-lg font-bold text-white mb-3">Contract Registry</h3>
              {visibleRegistry.length === 0 ? (
                <p className="text-kala-500 py-4 text-center">No registry records found.</p>
              ) : visibleRegistry.map((record) => (
                <div key={record.id} className="p-3 rounded-lg border border-kala-700 bg-kala-900/50 mb-2 flex justify-between gap-3">
                  <div>
                    <p className="font-bold text-white">{record.name}</p>
                    <p className="text-xs text-kala-500">Version {record.version}</p>
                  </div>
                  <a href={`https://sepolia.etherscan.io/address/${record.address}`} target="_blank" rel="noopener noreferrer" className="text-xs font-mono text-kala-300 flex items-center gap-1 hover:text-kala-secondary">
                    {record.address.slice(0, 10)}... <ExternalLink className="w-3 h-3" />
                  </a>
                </div>
              ))}
            </section>
          )}
        </div>
      )}
    </div>
  );
};

export default ContractsDashboard;
