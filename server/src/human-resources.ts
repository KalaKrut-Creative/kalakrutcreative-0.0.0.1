import { NextApiRequest, NextApiResponse } from 'next';
import { PrismaClient } from '@/generated/client';

const prisma = new PrismaClient();

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method === 'GET') {
    try {
      const staff = await prisma.humanResources.findMany();
      res.status(200).json(staff);
    } catch (error) {
      console.error("Error fetching HR data:", error);
      res.status(500).json({ message: 'Internal Server Error' });
    }
  } else {
    res.setHeader('Allow', ['GET']);
    res.status(405).end(`Method ${req.method} Not Allowed`);
  }
}
