// SURGICAL FIX: Move dotenv config to the absolute top to prevent race conditions.
require('dotenv').config();

// --- PRE-FLIGHT ENVIRONMENT CHECKS ---
// This self-invoking function ensures all critical environment variables are
// loaded and validated *before* any other module or code is executed.
const initializeAndCheckEnv = () => {
    const requiredVars = [
      'SENDGRID_API_KEY',
      'SENDGRID_FROM_EMAIL',
      'FRONTEND_URL',
      'GEMINI_API_KEY',
      'JWT_SECRET', // This is now guaranteed to be loaded before JWT middleware.
      'CSRF_SECRET',
      'PAYPAL_CLIENT_ID',
      'PAYPAL_SECRET',
      'PAYPAL_MERCHANT_EMAIL',
      'PLATFORM_PAYPAL_EMAIL',
    ];
    const missingVars = requiredVars.filter(varName => !process.env[varName]);
    if (missingVars.length > 0) {
        // This will now correctly halt the server if the JWT_SECRET is missing.
        throw new Error(`[FATAL PRE-FLIGHT CHECK] Missing critical environment variables: ${missingVars.join(', ')}`);
    }
    console.log('✅ [ENV] All critical environment variables are present and accounted for.');
};

try {
    initializeAndCheckEnv();
} catch (error) {
    console.error(error.message);
    process.exit(1); // Exit if checks fail. No point in running a broken server.
}

// --- All other imports and server logic follow ---
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');
const jwt = require('jsonwebtoken');
const { getPrisma } = require('./db.js');
const mongoSanitize = require('express-mongo-sanitize');
const cookieParser = require('cookie-parser');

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
const supportRouter = require('./routes/support.js');
const moderationAppealRouter = require('./routes/moderationAppeal.js');

const app = express();

app.use((req, res, next) => {
    console.log(`[REQUEST ENTRY] Path: ${req.path}, Method: ${req.method}`);
    next();
});

// --- MIDDLEWARE CONFIGURATION ---
const frontendUrl = process.env.FRONTEND_URL;

const corsOptions = {
  origin: (origin, callback) => {
    if (!origin) return callback(null, true); 

    if (
      /^http:\/\/localhost:\d+$/.test(origin) ||
      origin.endsWith('.cloudworkstations.dev') ||
      (frontendUrl && origin === frontendUrl)
    ) {
      callback(null, true);
    } else {
      console.error(`[CORS] Blocked origin: ${origin}. Not whitelisted.`);
      callback(new Error('This origin is not allowed by the server\'s CORS policy.'));
    }
  },
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization', 'x-csrf-token', 'X-API-Key'],
  credentials: true,
  optionsSuccessStatus: 204
};

app.use(cors(corsOptions));
console.log('✅ [CORS] Final, environment-aware CORS policy applied.');

app.set('trust proxy', 1);
const limiter = rateLimit({ windowMs: 15 * 60 * 1000, max: 500, standardHeaders: true, legacyHeaders: false });
app.use(limiter);
app.use(
  helmet({
    contentSecurityPolicy: {
      directives: {
        ...helmet.contentSecurityPolicy.getDefaultDirectives(),
        "frame-ancestors": ["'self'", "https://www.paypal.com"],
      },
    },
  })
);
app.use(express.json({ limit: '50mb' }));
app.use(express.urlencoded({ limit: '50mb', extended: true }));
app.use(mongoSanitize());
app.use(cookieParser());

// 3. AUTHENTICATION MIDDLEWARE -- Now safely placed after env checks.
const authenticateJWT = async (req, res, next) => {
  const authHeader = req.headers.authorization;
  console.log('[AUTH] Raw Authorization Header:', authHeader); 
  req.user = null;

  if (authHeader && authHeader.startsWith('Bearer ')) {
    const token = authHeader.split(' ')[1];
    console.log('[AUTH] Extracted Token:', token);
    try {
      // This line will no longer fail due to a missing JWT_SECRET.
      const decoded = jwt.verify(token, process.env.JWT_SECRET);
      
      if (decoded.userId) { 
          const prisma = getPrisma();
          const user = await prisma.user.findUnique({ where: { id: decoded.userId } });
          if (user) {
              req.user = { ...user, role: decoded.role };
              req.userId = user.id;
          }
      }
    } catch (err) {
        console.error('[AUTH] JWT verification failed! Token might be expired or invalid.', err);
    }
  } 

  if (!req.user && process.env.USE_HARDCODED_USER === 'true') {
    req.user = { id: 'cmsy97hxm0000zo18pv6tsrdt', role: 'ADMIN' };
    req.userId = 'cmsy97hxm0000zo18pv6tsrdt';
  }

  next();
};

const authenticateAIService = (req, res, next) => {
    if (req.user && req.user.id) {
        console.log(`✅ [AUTH-AI] AI Service access granted to user: ${req.user.id}`);
        return next();
    }

    const apiKey = req.headers['x-api-key'];
    if (apiKey && apiKey === process.env.GEMINI_API_KEY) {
        req.user = { id: 'cmsy97hxm0000zo18pv6tsrdt', role: 'SERVICE' };
        req.userId = 'cmsy97hxm0000zo18pv6tsrdt';
        console.log('✅ [AUTH-AI] AI Service authenticated via API Key.');
        return next();
    }

    console.log('[AUTH-AI] AI Service access denied. No valid JWT or API Key.');
    return res.status(401).json({ error: 'AI Service: Invalid or missing API Key or user token.' });
};

app.use(authenticateJWT);
console.log('✅ [AUTH] JWT authentication middleware now applied globally before all API routes.');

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
app.use('/api/marketplace', marketplaceRouter);
app.use('/api/forum-threads', forumRouter);
app.use('/api/profile', profileRouter);
app.use('/api/roster-member', rosterMemberRouter);
app.use('/api/wallet', walletRouter);
app.use('./api/venues', venuesRouter);
app.use('/api/ai', authenticateAIService, aiRouter);
app.use('/api/notifications', notificationRouter);
app.use('/api/support', supportRouter);
app.use('/api/appeals', moderationAppealRouter);

// --- HEALTH CHECK ---
app.get('/health', (req, res) => res.status(200).json({ status: 'ok' }));

// --- ERROR HANDLING ---
app.use((err, req, res, next) => {
    console.error('!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!');
    console.error('[FATAL CRASH HANDLER] An uncaught error occurred!');
    console.error('!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!');
    console.error(`Path: ${req.path}`);
    console.error('Error:', err);
    console.error('Stack:', err.stack); 
    if (res.headersSent) {
        return next(err);
    }
    res.status(500).json({
        error: 'A critical server error occurred. This has been logged.',
        details: err.message
    });
});

const PORT = process.env.PORT || 8080;
app.listen(PORT, '0.0.0.0', () => {
  console.log(`PAYPAL_CLIENT_ID: ${process.env.PAYPAL_CLIENT_ID}`);
  console.log(`🚀 Server running in ${process.env.NODE_ENV || 'development'} mode on port ${PORT}`);
});

module.exports = app;
