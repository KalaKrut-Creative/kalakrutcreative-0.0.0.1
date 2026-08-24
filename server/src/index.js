require('dotenv').config();

const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');
const jwt = require('jsonwebtoken');
const { getPrisma } = require('./db.js');
const mongoSanitize = require('express-mongo-sanitize');
const cookieParser = require('cookie-parser');
// const { csrfSync, invalidCsrfTokenError } = require('csrf-sync'); // Modern CSRF protection

// --- ENVIRONMENT CHECKS ---
const checkEnvironmentVariables = () => {
    const requiredVars = [
      'SENDGRID_API_KEY',
      'SENDGRID_FROM_EMAIL',
      'FRONTEND_URL',
      'GEMINI_API_KEY',
      'JWT_SECRET',
      'CSRF_SECRET',
      'PAYPAL_CLIENT_ID',
      'PAYPAL_SECRET',
      'PAYPAL_MERCHANT_EMAIL',
      'PLATFORM_PAYPAL_EMAIL',
    ];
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
    // process.exit(1); // SURGICAL: Comment out to allow server to start for diagnostics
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
const supportRouter = require('./routes/support.js');
const moderationAppealRouter = require('./routes/moderationAppeal.js');

const app = express();

// +++ START DIAGNOSTIC LOGGING +++
app.use((req, res, next) => {
    console.log(`[REQUEST ENTRY] Path: ${req.path}, Method: ${req.method}`);
    next();
});
// +++ END DIAGNOSTIC LOGGING +++

// --- CSRF PROTECTION SETUP ---
// const {
//     csrfSynchronisedProtection,
//     generateToken,
//     setToken,    
// } = csrfSync({
//     secret: process.env.CSRF_SECRET,
//     cookieName: 'csrf-token',
//     headerName: 'x-csrf-token',
//     formFieldName: 'csrf-token',
//     protectedPaths: ['/'],
//     excludedPaths: ['/healthz', '/api/ai/generate', '/api/ai/generate-leads', '/api/fiat-transactions/paypal/create-order', '/api/fiat-transactions/paypal/capture-order'],
// });


// --- MIDDLEWARE CONFIGURATION ---

// 1. DYNAMIC & ROBUST CORS CONFIGURATION
const frontendUrl = process.env.FRONTEND_URL;

const corsOptions = {
  origin: (origin, callback) => {
    if (!origin) return callback(null, true); // Allow requests with no origin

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

// 2. OTHER MIDDLEWARE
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
app.use(cookieParser()); // ADDED: Required for csrf-sync
// app.use(csrfSynchronisedProtection); // REMOVED: CSRF protection middleware

// 3. AUTHENTICATION MIDDLEWARE -- CORRECTLY PLACED BEFORE API ROUTES
const authenticateJWT = async (req, res, next) => {
  const authHeader = req.headers.authorization;
  console.log('[AUTH] Raw Authorization Header:', authHeader); // DEBUG LOG
  req.user = null; // Always reset user

  if (authHeader && authHeader.startsWith('Bearer ')) {
    const token = authHeader.split(' ')[1];
    console.log('[AUTH] Extracted Token:', token); // DEBUG LOG
    try {
      const decoded = jwt.verify(token, process.env.JWT_SECRET);
      
      // STANDARDIZED: Only check for 'userId'
      if (decoded.userId) { 
          const prisma = getPrisma();
          const user = await prisma.user.findUnique({ where: { id: decoded.userId } });
          if (user) {
              // SURGICAL FIX: Ensure the user's role from the JWT is always present on the req.user object.
              // The `user` object from the database is the source of truth for user details,
              // but the `decoded` token is the source of truth for the session's role.
              req.user = { ...user, role: decoded.role };
              req.userId = user.id;
          }
      }
    } catch (err) {
        console.error('[AUTH] JWT verification failed! Token might be expired or invalid.', err);
    }
  } 

  // DANGEROUS FALLBACK - PRESERVED FOR TESTING AS REQUESTED
  if (!req.user && process.env.USE_HARDCODED_USER === 'true') {
    // CORRECTED: Using the correct Admin User ID as specified
    req.user = { id: 'cmsy97hxm0000zo18pv6tsrdt', role: 'ADMIN' };
    req.userId = 'cmsy97hxm0000zo18pv6tsrdt';
  }

  next();
};

const authenticateAIService = (req, res, next) => {
    // Case 1: A user is already authenticated via JWT from the global middleware.
    if (req.user && req.user.id) {
        console.log(`✅ [AUTH-AI] AI Service access granted to user: ${req.user.id}`);
        return next();
    }

    // Case 2: A backend service is calling with a secret API key.
    const apiKey = req.headers['x-api-key'];
    if (apiKey && apiKey === process.env.GEMINI_API_KEY) {
        // Assign a mock service user for context
        req.user = { id: 'cmsy97hxm0000zo18pv6tsrdt', role: 'SERVICE' };
        req.userId = 'cmsy97hxm0000zo18pv6tsrdt';
        console.log('✅ [AUTH-AI] AI Service authenticated via API Key.');
        return next();
    }

    // Case 3: No valid authentication.
    console.log('[AUTH-AI] AI Service access denied. No valid JWT or API Key.');
    return res.status(401).json({ error: 'AI Service: Invalid or missing API Key or user token.' });
};

app.use(authenticateJWT);
console.log('✅ [AUTH] JWT authentication middleware now applied globally before all API routes.');

// --- API ROUTER REGISTRATION ---

// ADDED: A new route to provide the CSRF token to the client
// app.get('/api/csrf-token', (req, res) => {
//     const token = generateToken(req);
//     setToken(res, token);
//     res.json({ token });
// });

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
app.use('/api/venues', venuesRouter);
app.use('/api/ai', authenticateAIService, aiRouter);
app.use('/api/notifications', notificationRouter);
app.use('/api/support', supportRouter);
app.use('/api/appeals', moderationAppealRouter);

// --- HEALTH CHECK ---
app.get('/health', (req, res) => res.status(200).json({ status: 'ok' }));

// --- ERROR HANDLING ---
// app.use((err, req, res, next) => {
//     if (err === invalidCsrfTokenError) {
//         res.status(403).json({ error: 'Invalid CSRF Token' });
//     } else {
//         next(err);
//     }
// });

// +++ START DIAGNOSTIC ERROR HANDLER +++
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
// +++ END DIAGNOSTIC ERROR HANDLER +++

const PORT = process.env.PORT || 8080;
app.listen(PORT, '0.0.0.0', () => {
  console.log(`PAYPAL_CLIENT_ID: ${process.env.PAYPAL_CLIENT_ID}`);
  console.log(`🚀 Server running in ${process.env.NODE_ENV || 'development'} mode on port ${PORT}`);
});

module.exports = app;
