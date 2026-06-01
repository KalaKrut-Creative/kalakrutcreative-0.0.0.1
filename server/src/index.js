require('dotenv').config();
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');
const { getPrisma } = require('./db.js');

// Startup health checks
const checkEnvironmentVariables = () => {
    const requiredVars = ['SENDGRID_API_KEY', 'SENDGRID_FROM_EMAIL', 'FRONTEND_URL', 'GEMINI_API_KEY'];
    const missingVars = requiredVars.filter(varName => !process.env[varName]);

    if (missingVars.length > 0) {
        throw new Error(`Missing critical environment variables: ${missingVars.join(', ')}`);
    }
};

try {
    checkEnvironmentVariables();
} catch (error) {
    console.error(`[FATAL] ${error.message}`);
    process.exit(1); // Exit with a failure code
}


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
const profileRouter = require('./routes/profile.js');
const rosterMemberRouter = require('./routes/roster-member.js');
const walletRouter = require('./routes/wallet.js');
const venuesRouter = require('./routes/venues.js');
const aiRouter = require('./routes/ai.js');
const leadgenRouter = require('./routes/leadgen.js'); // FIXED: Import the leadgen router

const app = express();
app.set('trust proxy', 2);

// --- DEBUG: Middleware Logging --- 
app.use((req, res, next) => {
  console.log(`[REQ] ${req.method} ${req.originalUrl} - Headers:`, req.headers);
  next();
});

const limiter = rateLimit({
	windowMs: 15 * 60 * 1000, // 15 minutes
	max: 100, // Limit each IP to 100 requests per `window` (here, per 15 minutes)
	standardHeaders: true, // Return rate limit info in the `RateLimit-*` headers
	lazy: false, // Disable lazy checking
});

app.use(limiter);
app.use(helmet());

app.use((req, res, next) => {
  res.setHeader('Cross-Origin-Opener-Policy', 'same-origin-allow-popups');
  next();
});

// --- DEBUG: CORS Logging ---
console.log('Setting up CORS...');
app.use(cors({ origin: true, credentials: true }));
app.use((req, res, next) => {
  console.log('[DEBUG] CORS middleware processed.');
  next();
});

// --- DEBUG: JSON Parser Logging ---
console.log('Setting up JSON body parser...');
app.use(express.json({ limit: '50mb' }));
app.use((req, res, next) => {
  console.log('[DEBUG] express.json() processed. Request body:', req.body);
  next();
});

app.use(express.urlencoded({ limit: '50mb', extended: true }));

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
app.use('/api/profile', profileRouter);
app.use('/api/roster-member', rosterMemberRouter);
app.use('/api/wallet', walletRouter);
app.use('/api/venues', venuesRouter);
app.use('/api/ai', aiRouter);
app.use('/api/leadgen', leadgenRouter);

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
          providerAccountId: walletAddress.toLowerCase(),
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
          avatar: account.user.avatar || 'https.com/picsum.photos/seed/default/200/200',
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

const PORT = process.env.PORT || 8080;
app.listen(PORT, '0.0.0.0', () => {
  console.log(`Server is running on port ${PORT}`);
});

module.exports = app;
