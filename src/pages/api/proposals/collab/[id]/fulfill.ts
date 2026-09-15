
import type { NextApiRequest, NextApiResponse } from 'next';
import fs from 'fs';
import path from 'path';
import { CollabProposal, ProposalStatus } from '@/types';

const dbPath = path.resolve(process.cwd(), 'db.json');

const readProposals = (): CollabProposal[] => {
  try {
    const dbData = fs.readFileSync(dbPath, 'utf-8');
    if (!dbData.trim()) {
        return [];
    }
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
  const { submittedWorkLink, workDescription } = req.body;

  if (!id || typeof id !== 'string') {
    return res.status(400).json({ message: 'Invalid proposal ID.' });
  }

  if (!submittedWorkLink) { // Description is optional
    return res.status(400).json({ message: 'Missing submitted work link.' });
  }

  const allProposals = readProposals();
  const proposalIndex = allProposals.findIndex((p) => p.id === id);

  if (proposalIndex === -1) {
    return res.status(404).json({ message: 'Proposal not found.' });
  }

  const proposal = allProposals[proposalIndex];
  
  if (proposal.status === ProposalStatus.ACCEPTED) {
      console.log(`Proposal ${id} is ACCEPTED. Auto-promoting to FUNDED.`);
      proposal.status = ProposalStatus.FUNDED; 
  }

  if (proposal.status !== ProposalStatus.FUNDED) {
      return res.status(400).json({ message: `Can only fulfill a FUNDED proposal. Current status: ${proposal.status}` });
  }

  if (checkContentForViolation(workDescription || '')) {
      return res.status(400).json({ message: 'Content violation detected. Please revise your submission.' });
  }

  proposal.submittedWork = proposal.submittedWork || [];
  proposal.submittedWork.push({
    submittedWorkLink,
    workDescription: workDescription || 'No description provided',
    submittedAt: new Date().toISOString(),
  });

  proposal.status = ProposalStatus.FULFILLED;
  
  allProposals[proposalIndex] = proposal;
  writeProposals(allProposals);

  console.log(`Updated proposal ${id} to status FULFILLED and added new work.`);

  return res.status(200).json(proposal);
}

function checkContentForViolation(content: string): boolean {
    const violations = ["bad word", "inappropriate content"];
    return violations.some(v => content.toLowerCase().includes(v));
}
