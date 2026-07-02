const jwt = require('jsonwebtoken');
const { getPrisma } = require('./db.js');

/**
 * This middleware is for routes that absolutely require a logged-in user.
 * It will return a 401 Unauthorized error if no valid token is found.
 * It should be applied to specific routes that need protection.
 */
const requireAuth = (req, res, next) => {
    if (!req.user) {
        return res.status(401).json({ error: 'Authentication required. Please log in to access this resource.' });
    }
    next();
};

/**
 * This is a middleware factory. It returns a middleware function that checks for specific roles.
 * It should be used on routes that require a specific user role (e.g., 'ADMIN').
 * It can accept a single role string or an array of role strings.
 * This middleware must run *after* requireAuth has confirmed a user is logged in.
 * @param {string|string[]} roles - The role or roles required to access the route.
 */
const requireRole = (roles) => {
    const requiredRoles = Array.isArray(roles) ? roles : [roles];

    return (req, res, next) => {
        // This is a safeguard, but requireAuth should have already handled the check for req.user.
        if (!req.user) {
            return res.status(401).json({ error: 'Authentication required.' });
        }

        if (!requiredRoles.includes(req.user.role)) {
            console.warn(`[AUTH] Forbidden: User ${req.user.id} with role '${req.user.role}' tried to access a route requiring one of [${requiredRoles.join(', ')}].`);
            return res.status(403).json({ error: 'Forbidden: You do not have the necessary permissions for this action.' });
        }
        
        next();
    };
};

// DEPRECATED: The old isAuthenticated middleware was a security risk and is replaced by requireAuth.
const isAuthenticated = (req, res, next) => {
    if (!req.user) {
        return res.status(401).json({ error: 'Authentication required. This route is protected.' });
    }
    next();
};

module.exports = {
    requireAuth,
    requireRole,
    isAuthenticated, // Kept for backward compatibility during refactoring, but should be replaced.
};
