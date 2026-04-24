require('dotenv/config');
const express = require('express');
const cors = require('cors');
const path = require('path');
const fs = require('fs');
const { getPrisma } = require('./db.js');

const leadsRouter = require('./routes/leads.js');
const smartContractsRouter = require('./routes/smartContracts.js');
const joinRequestRouter = require('./routes/joinRequest.js');
const gigRouter = require('./routes/gig.js');
const contractRouter = require('./routes/contract.js');
const proposalRouter = require('./routes/proposal.js');
const voteRouter = require('./routes/vote.js');
const eventRouter = require('./routes/event.js');
const eventTicketRouter = require('./routes/eventTicket.js');
const nftRouter = require('./routes/nft.js');
const escrowRouter = require('./routes/escrow.js');
const userRouter = require('./routes/user.js');
const transactionsRouter = require('./routes/transactions.js');
const emailRouter = require('./routes/email.js');
const authRouter = require('./routes/auth.js');
const daoGovernorRouter = require('./routes/daoGovernor.js');
const urgentBookingRouter = require('./routes/urgent-bookings.js');
const marketplaceRouter = require('./routes/marketplace.js');
const forumRouter = require('./routes/forum.js');

const app = express();

const projectRoot = path.join(__dirname, '..', '..');
const distDir = path.join(projectRoot, 'dist');
const distIndex = path.join(distDir, 'index.html');
const hasClientBuild = fs.existsSync(distIndex);

if (hasClientBuild) {
  app.use(express.static(distDir));
}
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
app.use('/api/fiat-transactions', transactionsRouter); 
app.use('/api/emails', emailRouter);
app.use('/api/auth', authRouter);
app.use('/api/dao-governors', daoGovernorRouter);
app.use('/api/urgent-bookings', urgentBookingRouter);
app.use('/api/marketplace-items', marketplaceRouter);
app.use('/api/forum-threads', forumRouter);

app.get('/healthz', (req, res) => {
  res.status(200).json({ status: 'ok' });
});

app.post('/api/login', async (req, res) => {
  const { walletAddress } = req.body;

  if (!walletAddress) {
    return res.status(400).json({ message: 'Wallet address is required' });
  }

  try {
    const prismaClient = getPrisma();
    const account = await prismaClient.account.findUnique({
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
  if (hasClientBuild) {
    return res.sendFile(distIndex);
  }
  return res.status(404).json({ error: 'Client build not available in this runtime.' });
});

const PORT = process.env.PORT || 8081;
app.listen(PORT, '0.0.0.0', () => {
  console.log(`Server is running on port ${PORT}`);
});

module.exports = app;
