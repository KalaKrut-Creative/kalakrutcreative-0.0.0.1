const isAuthenticated = (req, res, next) => {
    // This is a placeholder for actual authentication logic.
    // For now, we will just proceed to the next middleware.
    // In a real scenario, you would verify a token and attach user to req.
    if (!req.user) {
        // The profile route needs a user object.
        // This is a temporary fix.
        req.user = { id: 'clx0z2g6r000011d4e029hg3k', role: 'ARTIST' };
    }
    next();
};

module.exports = { isAuthenticated };
