require('dotenv').config();
const crypto = require('crypto'); // Import crypto for temporary secret generation

// --- PRE-FLIGHT ENVIRONMENT CHECKS ---
const initializeAndCheckEnv = () => {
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
        throw new Error(`[FATAL PRE-FLIGHT CHECK] Missing critical environment variables: ${missingVars.join(', ')}`);
    }
    console.log('✅ [ENV] All critical environment variables are present and accounted for.');
};

try {
    initializeAndCheckEnv();
} catch (error) {
    console.error(error.message);
    process.exit(1);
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
const rosterSubscriptionRouter = require('./routes/roster-subscription.js');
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

// --- SECURE MIDDLEWARE CONFIGURATION ---

// Configure a strict, environment-driven CORS policy.
const configureCors = () => {
    const allowedOriginsEnv = process.env.CORS_ALLOWED_ORIGINS;
    let whitelist = [];

    if (allowedOriginsEnv) {
        whitelist = allowedOriginsEnv.split(',').map(origin => origin.trim());
        console.log(`[CORS] Using explicit whitelist from CORS_ALLOWED_ORIGINS:`, whitelist);
    } else {
        whitelist.push(process.env.FRONTEND_URL);
        whitelist.push('http://localhost:3000');
        whitelist.push('http://localhost:9000');
        console.warn(`[CORS] WARNING: CORS_ALLOWED_ORIGINS is not set. Falling back to a development whitelist:`, whitelist);
    }

    const cloudWorkstationRegex = /https?:\/\/[0-9]+-[^.]+\.cluster-[^.]+\.cloudworkstations\.dev$/;

    return cors({
        origin: (origin, callback) => {
            if (!origin) return callback(null, true);
            if (whitelist.includes(origin) || cloudWorkstationRegex.test(origin)) {
                return callback(null, true);
            }
            console.error(`[CORS] Blocked origin: "${origin}". It is not in the configured whitelist.`);
            return callback(new Error('This origin is not allowed by the server\'s CORS policy.'));
        },
        methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
        allowedHeaders: ['Content-Type', 'Authorization', 'x-csrf-token', 'X-API-Key'],
        credentials: true,
        optionsSuccessStatus: 204
    });
};

app.use(configureCors());
console.log('✅ [CORS] Final, environment-aware CORS policy applied.');

app.set('trust proxy', 1); // Trust the first proxy, essential for secure cookies and IP rate limiting.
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

console.log('✅ [SESSION] Express session middleware removed in favor of a stateless authentication model.');

// DEFINITIVE FIX: Define public API paths that do not require strict JWT auth
const publicApiPaths = [
    '/api/auth/login',
    '/api/auth/google',
    '/api/auth/reown',
    '/api/auth/callback',
    '/api/join-requests',
    '/health'
];

// 3. AUTHENTICATION MIDDLEWARE -- SECURED AND CORRECTED
const authenticateJWT = async (req, res, next) => {
    // Allow public API paths to proceed without any authentication
    if (publicApiPaths.includes(req.path) || req.path.startsWith('/api/auth') || (req.path.startsWith('/api/users') && req.method === 'GET')) {
        return next();
    }

    const authHeader = req.headers.authorization;
    if (authHeader && authHeader.startsWith('Bearer ')) {
        const token = authHeader.split(' ')[1];
        try {
            const decoded = jwt.verify(token, process.env.JWT_SECRET);
            if (decoded.userId) {
                const prisma = getPrisma();
                const user = await prisma.user.findUnique({ where: { id: decoded.userId } });
                if (user) {
                    req.user = user;
                    req.userId = user.id;
                } else {
                    console.warn(`[AUTH] JWT valid, but user ID not found: ${decoded.userId}`);
                    return res.status(401).json({ error: 'User for this token no longer exists.' });
                }
            }
        } catch (err) {
            console.error(`[AUTH] JWT verification failed for path: ${req.path}. Token is expired or invalid.`, { error: err.message });
            // For urgent bookings, a token failure is not fatal. The route will handle it.
            if (req.path.startsWith('/api/urgent-bookings')) {
                console.warn(`[AUTH] Proceeding to urgent booking route without user due to JWT error.`);
                return next();
            }
            return res.status(401).json({ error: 'Unauthorized: Invalid or expired token.' });
        }
    } else if (req.path.startsWith('/api/urgent-bookings')) {
        // Allow requests to urgent booking routes without a token
        console.warn(`[AUTH] No token provided for urgent booking route. Proceeding without user.`);
        return next();
    }

    if (!req.user && process.env.USE_HARDCODED_USER === 'true') {
        req.user = { id: 'cmtwl7qb300005n83zn4rq9cb', role: 'ADMIN' };
        req.userId = 'cmtwl7qb300005n83zn4rq9cb';
    }

    // If no user after all checks, and it's not a designated public path, deny access.
    if (!req.user) {
        console.warn(`[AUTH] Access denied. No valid token for protected route: ${req.path}`);
        return res.status(401).json({ error: 'Unauthorized' });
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
        req.user = { id: 'cmtwl7qb300005n83zn4rq9cb', role: 'SERVICE' };
        req.userId = 'cmtwl7qb300005n83zn4rq9cb';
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
app.use('/api/roster-subscription', rosterSubscriptionRouter);
app.use('/api/wallet', walletRouter);
app.use('/api/venues', venuesRouter);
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
