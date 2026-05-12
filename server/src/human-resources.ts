import { PrismaClient } from './generated/client/index.js';

type ApiRequest = {
  method?: string;
};

type ApiResponse = {
  status: (code: number) => ApiResponse;
  json: (body: unknown) => void;
  setHeader: (name: string, value: string[]) => void;
  end: (body?: string) => void;
};

const prisma = new PrismaClient();

export default async function handler(req: ApiRequest, res: ApiResponse) {
  if (req.method === 'GET') {
    try {
      const staff = await prisma.humanResources.findMany();
      res.status(200).json(staff);
    } catch (error) {
      console.error('Error fetching HR data:', error);
      res.status(500).json({ message: 'Internal Server Error' });
    }
  } else {
    res.setHeader('Allow', ['GET']);
    res.status(405).end(`Method ${req.method} Not Allowed`);
  }
}
