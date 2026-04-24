import React, { useState, useEffect } from 'react';
import ProposalRealDataTable from '@/components/tables/ProposalRealDataTable';
import { MOCK_PROPOSALS } from '@/mockData';
import { Proposal } from '@/types';
import { API_BASE_URL } from '@/config';

interface ProposalPageProps {
  onNavigate: (view: string) => void;
}

const ProposalPage: React.FC<ProposalPageProps> = ({ onNavigate }) => {
  const [proposals, setProposals] = useState<Proposal[]>([]);

  useEffect(() => {
    const fetchProposals = async () => {
      try {
        const response = await fetch(`${API_BASE_URL}/api/proposals`);
        if (!response.ok) {
          throw new Error('Failed to fetch proposals');
        }
        const data = await response.json();
        setProposals(data);
      } catch (error) {
        console.error(error);
        setProposals(MOCK_PROPOSALS);
      }
    };

    fetchProposals();
  }, []);

  return (
    <div className="space-y-8 animate-in fade-in">
      <div className="flex justify-between items-center">
        <h1 className="text-3xl font-bold text-white mb-1">Proposal Management</h1>
        <button
          onClick={() => onNavigate('dashboard')}
          className="bg-kala-secondary hover:bg-cyan-400 text-kala-900 font-bold py-2 px-4 rounded"
        >
          Back to Dashboard
        </button>
      </div>
      <div id="proposal-tables" className="grid grid-cols-1 gap-8 mt-8">
        <ProposalRealDataTable data={proposals} />
      </div>
    </div>
  );
};

export default ProposalPage;
