const path = require('path');
require('dotenv').config({ path: path.resolve(__dirname, '../.env') });

// REGULAR IMPORTS
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');
const jwt = require('jsonwebtoken');
const { getPrisma } = require('./db.js');

// --- ENVIRONMENT CHECKS ---
const checkEnvironmentVariables = () => {
    const requiredVars = ['SENDGRID_API_KEY', 'SENDGRID_FROM_EMAIL', 'FRONTEND_URL', 'GEMINI_API_KEY', 'IPFS_JWT'];
    const missingVars = requiredVars.filter(varName => !process.env[varName]);
    if (missingVars.length > 0) {
        throw new Error(`Missing critical environment variables: ${missingVars.join(', ')}`);
    }
};
try {
    checkEnvironmentVariables();
    console.log('✅ [ENV] All critical environment variables are present.');
} catch (error) {
    console.error(`[FATAL] ${error.message}`);
    process.exit(1);
}

// --- ROUTER IMPORTS ---
const leadsRouter = require('./routes/leads.js');
const leadQueriesRouter = require('./routes/lead-queries.js');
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
const notificationRouter = require('./routes/notifications.js');

const app = express();

// --- MIDDLEWARE CONFIGURATION (DEFINITIVE CORS FIX) ---

// 1. DYNAMIC & ROBUST CORS CONFIGURATION
const frontendUrl = process.env.FRONTEND_URL;

const corsOptions = {
  origin: (origin, callback) => {
    if (!origin) return callback(null, true); // Allow requests with no origin

    // Check if origin is from a known safe source
    if (
      /^http:\/\/localhost:\d+$/.test(origin) || // Is it localhost (any port)?
      origin.endsWith('.cloudworkstations.dev') ||   // Is it from our cloud IDE?
      (frontendUrl && origin === frontendUrl)       // Is it the production URL?
    ) {
      callback(null, true); // Allow
    } else {
      console.error(`[CORS] Blocked origin: ${origin}. Not whitelisted.`);
      callback(new Error('This origin is not allowed by the server\'s CORS policy.'));
    }
  },
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization'],
  credentials: true,
  optionsSuccessStatus: 204
};

app.use(cors(corsOptions));
console.log('✅ [CORS] Final, environment-aware CORS policy applied.');


// 2. OTHER MIDDLEWARE
app.set('trust proxy', 1);
const limiter = rateLimit({ windowMs: 15 * 60 * 1000, max: 500, standardHeaders: true, legacyHeaders: false });
app.use(limiter);
app.use(helmet());
app.use(express.json({ limit: '50mb' }));
app.use(express.urlencoded({ limit: '50mb', extended: true }));

// 3. AUTHENTICATION MIDDLEWARE
const authenticateJWT = async (req, res, next) => {
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    const token = authHeader.split(' ')[1];
    try {
      const decoded = jwt.verify(token, process.env.IPFS_JWT);
      const prisma = getPrisma();
      const user = await prisma.user.findUnique({ where: { id: decoded.userId } });
      if (user) { req.user = user; req.userId = user.id; }
    } catch (err) { /* Guest user */ }
  }
  next();
};
app.use(authenticateJWT);

// --- API ROUTER REGISTRATION ---
app.use('/api/leads', leadsRouter);
app.use('/api/lead-queries', leadQueriesRouter);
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
app.use('/api/notifications', notificationRouter);

// --- HEALTH CHECK & LOGIN ROUTE ---
app.get('/healthz', (req, res) => res.status(200).json({ status: 'ok' }));

app.post('/api/login', async (req, res) => {
  const { walletAddress } = req.body;
  if (!walletAddress) return res.status(400).json({ message: 'Wallet address is required' });
  try {
    const prismaClient = getPrisma();
    const account = await prismaClient.account.findUnique({
      where: { provider_providerAccountId: { provider: 'ethereum', providerAccountId: walletAddress.toLowerCase() } },
      include: { user: true },
    });
    if (account && account.user) {
      const token = jwt.sign({ userId: account.user.id }, process.env.IPFS_JWT, { expiresIn: '1d' });
      return res.json({ message: 'Login successful', token, user: { id: account.user.id, email: account.user.email, role: account.user.role, name: account.user.name || 'KalaKrut Member', avatar: account.user.avatar || 'https://i.pravatar.cc/300', location: account.user.location || 'Community' } });
    }
    return res.status(404).json({ message: 'User not found. Please complete the join request process.' });
  } catch (error) {
    console.error('Login error:', error);
    return res.status(500).json({ message: 'Internal server error during login' });
  }
});

const PORT = 8080;
app.listen(PORT, '0.0.0.0', () => {
  console.log(`🚀 Server running on port ${PORT}`);
});

module.exports = app;
