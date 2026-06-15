import { NextApiRequest, NextApiResponse } from 'next';
import { PrismaClient } from '@prisma/client';
import { getSession } from 'next-auth/react';

const prisma = new PrismaClient();

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  const session = await getSession({ req });
  if (!session || !session.user || !session.user.id) {
    return res.status(401).json({ message: 'Unauthorized' });
  }
  const userId = session.user.id;

  switch (req.method) {
    case 'GET':
      try {
        const leads = await prisma.lead.findMany({
          where: { ownerId: userId },
          orderBy: { createdAt: 'desc' },
        });
        return res.status(200).json(leads);
      } catch (error) {
        return res.status(500).json({ message: 'Failed to fetch leads' });
      }

    case 'POST':
      const { prompt, results, ...singleLeadData } = req.body;
      if (prompt && Array.isArray(results)) {
        return saveAiSearchResult(req, res, userId);
      } else {
        const { name, bio, status, email, phone, website } = singleLeadData;
        try {
          const newLead = await prisma.lead.create({
            data: {
              name,
              bio,
              status: status || 'NEW',
              email,
              phone,
              website,
              ownerId: userId,
            },
          });
          return res.status(201).json(newLead);
        } catch (error) {
          return res.status(500).json({ message: 'Failed to create lead' });
        }
      }

    case 'PUT':
      try {
        const { id } = req.query;
        const { name, bio, status, email, phone, website } = req.body;
        const updatedLead = await prisma.lead.update({
          where: { id: id as string },
          data: {
            name,
            bio,
            status,
            email,
            phone,
            website,
          },
        });
        return res.status(200).json(updatedLead);
      } catch (error) {
        return res.status(500).json({ message: 'Failed to update lead' });
      }

    default:
      res.setHeader('Allow', ['GET', 'POST', 'PUT']);
      return res.status(405).end(`Method ${req.method} Not Allowed`);
  }
}

async function saveAiSearchResult(req: NextApiRequest, res: NextApiResponse, userId: string) {
    const { prompt, results } = req.body;

    try {
        const transaction = await prisma.$transaction(async (tx) => {
        const leadQuery = await tx.leadQuery.create({
            data: { query: prompt, userId, status: 'COMPLETED' },
        });

        const leadIds = [];
        for (const result of results) {
            const lead = await tx.lead.upsert({
            where: { name: result.name },
            update: { lastSeenAt: new Date() },
            create: {
                name: result.name,
                bio: result.reason,
                status: 'NEW',
                source: 'AI_GENERATED',
                ownerId: userId,
            },
            });
            leadIds.push(lead.id);
        }
        
        await tx.leadResult.createMany({
            data: leadIds.map(leadId => ({ queryId: leadQuery.id, leadId, status: 'GENERATED' }))
        });

        return { leadQuery, leadCount: leadIds.length };
        });

        return res.status(201).json({
        message: `Successfully saved query and ${transaction.leadCount} results.`,
        queryId: transaction.leadQuery.id,
        });

    } catch (error) {
        const message = error instanceof Error ? error.message : 'An internal server error occurred';
        return res.status(500).json({ message });
    }
}
