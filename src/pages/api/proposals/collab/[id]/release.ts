
import type { NextApiRequest, NextApiResponse } from 'next';
import fs from 'fs';
import path from 'path';
import { CollabProposal, ProposalStatus } from '@/types';

const dbPath = path.resolve(process.cwd(), 'db.json');

const readProposals = (): CollabProposal[] => {
  try {
    const dbData = fs.readFileSync(dbPath, 'utf-8');
    return JSON.parse(dbData);
  } catch (error) {
    return [];
  }
};

const writeProposals = (proposals: CollabProposal[]) => {
  fs.writeFileSync(dbPath, JSON.stringify(proposals, null, 2));
};

export default function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', ['POST']);
    return res.status(405).end(`Method ${req.method} Not Allowed`);
  }

  const { id } = req.query;

  if (!id || typeof id !== 'string') {
    return res.status(400).json({ message: 'Invalid proposal ID.' });
  }

  const allProposals = readProposals();
  const proposalIndex = allProposals.findIndex((p) => p.id === id);

  if (proposalIndex === -1) {
    return res.status(404).json({ message: 'Proposal not found.' });
  }

  const proposal = allProposals[proposalIndex];

  // Logic for releasing funds/marking as complete
  proposal.status = ProposalStatus.COMPLETED;
  
  allProposals[proposalIndex] = proposal;
  writeProposals(allProposals);

  return res.status(200).json(proposal);
}
