import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import path from 'path';
import { fileURLToPath } from 'url';
import pkg from './generated/client/index.js'; // Corrected path

import leadsRouter from './routes/leads.js';
import smartContractsRouter from './routes/smartContracts.js';
import joinRequestRouter from './routes/joinRequest.js';
import gigRouter from './routes/gig.js';
import contractRouter from './routes/contract.js';
import proposalRouter from './routes/proposal.js';
import voteRouter from './routes/vote.js';
import eventRouter from './routes/event.js';
import eventTicketRouter from './routes/eventTicket.js';
import nftRouter from './routes/nft.js';
import escrowRouter from './routes/escrow.js';
import userRouter from './routes/user.js';
import transactionsRouter from './routes/transactions.js';
import emailRouter from './routes/email.js';
import authRouter from './routes/auth.js';
import daoGovernorRouter from './routes/daoGovernor.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const { PrismaClient } = pkg;
const prisma = new PrismaClient({datasources: {db: {url: process.env.DATABASE_URL}}});
const app = express();

// Correctly serve static files from 'dist' and 'api' directories
const projectRoot = path.join(__dirname, '..', '..'); // Get to the project root from server/src
app.use(express.static(path.join(projectRoot, 'dist')));
app.use('/api', express.static(path.join(projectRoot, 'api')));

app.use((req, res, next) => {
  res.setHeader('Cross-Origin-Opener-Policy', 'same-origin-allow-popups');
  next();
});

app.use(cors({ origin: true, credentials: true }));
app.use(express.json());

// API Routers
app.use('/api/leads', leadsRouter);
app.use('/api/smart-contracts', smartContractsRouter);
app.use('/api/join-requests', joinRequestRouter);
app.use('/api/gigs', gigRouter);
app.use('/api/contracts', contractRouter);
app.use('/api/proposals', proposalRouter);
app.use('/api/votes', voteRouter);
app.use('/api/events', eventRouter);
app.use('/api/event-tickets', eventTicketRouter);
app.use('/api/nfts', nftRouter);
app.use('/api/escrows', escrowRouter);
app.use('/api/users', userRouter);
app.use('/api/fiat-transactions', transactionsRouter); // Corrected route
app.use('/api/emails', emailRouter);
app.use('/api/auth', authRouter);
app.use('/api/dao-governors', daoGovernorRouter);

app.post('/api/login', async (req, res) => {
  const { walletAddress } = req.body;

  if (!walletAddress) {
    return res.status(400).json({ message: 'Wallet address is required' });
  }

  try {
    const account = await prisma.account.findUnique({
      where: {
        provider_providerAccountId: {
          provider: 'ethereum',
          providerAccountId: walletAddress,
        },
      },
      include: {
        user: true,
      },
    });

    if (account && account.user) {
      return res.json({
        message: 'Login successful',
        user: {
          id: account.user.id,
          email: account.user.email,
          role: account.user.role,
          name: account.user.name || 'KalaKrut Member',
          avatar: account.user.avatar || 'https://picsum.photos/seed/default/200/200',
          location: account.user.location || 'Community',
        },
      });
    }

    return res.status(404).json({ message: 'User not found. Please complete the join request process.' });
  } catch (error) {
    console.error('Login error:', error);
    return res.status(500).json({ message: 'Internal server error during login' });
  }
});

app.get('*', (req, res) => {
  res.sendFile(path.join(projectRoot, 'dist', 'index.html'));
});

const PORT = process.env.PORT || 8080;
app.listen(PORT, () => {
  console.log(`Server is running on port ${PORT}`);
});

export default app;
