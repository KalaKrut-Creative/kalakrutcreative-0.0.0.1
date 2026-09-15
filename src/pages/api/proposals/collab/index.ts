
import type { NextApiRequest, NextApiResponse } from 'next';
import fs from 'fs';
import path from 'path';
import { CollabProposal, ProposalStatus } from '@/types';

const dbPath = path.resolve(process.cwd(), 'db.json');

const readProposals = (): CollabProposal[] => {
  try {
    const dbData = fs.readFileSync(dbPath, 'utf-8');
    if (!dbData.trim()) return [];
    return JSON.parse(dbData);
  } catch (error) {
    return [];
  }
};

const writeProposals = (proposals: CollabProposal[]) => {
  fs.writeFileSync(dbPath, JSON.stringify(proposals, null, 2));
};

export default function handler(req: NextApiRequest, res: NextApiResponse) {
  switch (req.method) {
    case 'GET':
      const proposals = readProposals();
      return res.status(200).json(proposals);

    case 'POST':
      const allProposals = readProposals();
      const newProposal = { 
        ...req.body, 
        id: `prop_${Date.now()}`,
        status: ProposalStatus.DRAFT, // All new proposals start as drafts
        sentDate: new Date().toISOString(),
        submittedWork: []
      };
      
      allProposals.push(newProposal);
      writeProposals(allProposals);
      
      return res.status(201).json(newProposal);

    default:
      res.setHeader('Allow', ['GET', 'POST']);
      return res.status(405).end(`Method ${req.method} Not Allowed`);
  }
}
