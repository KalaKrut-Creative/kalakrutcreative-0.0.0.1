import { SupportTicket } from './types';

export const MOCK_SUPPORT_TICKETS: SupportTicket[] = [
  {
    id: '1',
    subject: 'Cannot connect my wallet',
    status: 'Open',
    user: {
      id: '1',
      name: 'Bhoomin Pandya',
    },
  },
  {
    id: '2',
    subject: 'How do I create an NFT?',
    status: 'Closed',
    user: {
      id: '1',
      name: 'Bhoomin Pandya',
    },
  },
];
