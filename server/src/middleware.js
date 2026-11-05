const jwt = require('jsonwebtoken');
const { getPrisma } = require('./db.js');

/**
 * Middleware: Ensures a user is authenticated.
 * Allows pre-flight OPTIONS requests to pass through for CORS compatibility.
 */
const requireAuth = (req, res, next) => {
    if (req.method === 'OPTIONS') {
        return next();
    }
    if (!req.user) {
        return res.status(401).json({ error: 'Authentication required. Please log in to access this resource.' });
    }
    next();
};

/**
 * Middleware Factory: Ensures the authenticated user has a specific role.
 */
const requireRole = (roles) => {
    const requiredRoles = Array.isArray(roles) ? roles : [roles];
    return (req, res, next) => {
        if (req.method === 'OPTIONS') {
            return next();
        }
        if (!req.user) {
            return res.status(401).json({ error: 'Authentication required.' });
        }
        if (!requiredRoles.includes(req.user.role)) {
            return res.status(403).json({ error: 'Forbidden: You do not have the necessary permissions for this action.' });
        }
        next();
    };
};

/**
 * Middleware: Checks if the authenticated user has an 'ACTIVE' roster subscription.
 */
const requireRosterSubscription = async (req, res, next) => {
    if (req.method === 'OPTIONS') {
        return next();
    }
    
    if (!req.user) {
        return res.status(401).json({ error: 'Authentication required to check subscription status.' });
    }

    try {
        // DEFINITIVE FIX: Initialize Prisma Client inside the middleware.
        // This prevents the 'Cannot read properties of undefined (reading findFirst)' error
        // by ensuring prisma is defined at request time, not module load time.
        const prisma = getPrisma();

        // Admins and system-level accounts bypass the subscription check.
        if (['ADMIN', 'SYSTEM_ADMIN_LIVE'].includes(req.user.role)) {
            return next();
        }

        const subscription = await prisma.rosterSubscription.findFirst({
            where: {
                userId: req.user.id,
                status: 'ACTIVE',
            },
        });

        if (!subscription) {
            return res.status(403).json({ error: 'Forbidden: An active roster subscription is required for this action.' });
        }
        
        req.subscription = subscription;
        next();
    } catch (error) {
        console.error('[MIDDLEWARE_ERROR] Failed to verify roster subscription:', error);
        return res.status(500).json({ error: 'An internal error occurred while verifying your subscription status.' });
    }
};


// DEPRECATED: This is a legacy middleware. Use requireAuth instead.
const isAuthenticated = (req, res, next) => {
    if (req.method === 'OPTIONS') {
        return next();
    }
    if (!req.user) {
        return res.status(401).json({ error: 'Authentication required. This route is protected.' });
    }
    next();
};

module.exports = {
    requireAuth,
    requireRole,
    isAuthenticated, 
    requireRosterSubscription,
};
