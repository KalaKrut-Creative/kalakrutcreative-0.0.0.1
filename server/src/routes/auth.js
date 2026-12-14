
const { Router } = require('express');
const axios = require('axios');
const bcrypt = require('bcryptjs');
const crypto = require('crypto');
const jwt = require('jsonwebtoken');
const { SiweMessage } = require('siwe');
const { getPrisma } = require('../db.js');
const notificationService = require('../services/notificationService.js');

const router = Router();
const prisma = getPrisma();
const frontendUrl = process.env.FRONTEND_URL || 'https://kalakrutcreativekg1-3047-4bbf8.web.app';
const siweChallenges = new Map();
const SIWE_CHALLENGE_TTL_MS = 5 * 60 * 1000;

const pruneExpiredSiweChallenges = () => {
    const now = Date.now();
    for (const [nonce, expiresAt] of siweChallenges) {
        if (expiresAt <= now) siweChallenges.delete(nonce);
    }
};

// A helper function to create a default, well-formed user object
const createDefaultUser = (email, name, githubId, avatarUrl) => {
    return {
      email,
      name,
      githubId: String(githubId),
      avatar: avatarUrl || 'https://picsum.photos/seed/default/200',
      role: 'ARTIST', // Default role
      location: 'The Internet',
      bio: 'New user from GitHub!',
      memberSince: new Date().toISOString(),
      status: 'ACTIVE',
    };
  };

// Helper function to sign a JWT and return user data for login
const signAndReturnUser = (user, res, status, message) => {
    const token = jwt.sign(
        { userId: user.id, email: user.email, role: user.role },
        process.env.JWT_SECRET, // Use the standard JWT secret for signing
        { expiresIn: '24h' }
    );
    const { password, ...userWithoutPassword } = user;
    res.json({
        status, // The frontend now expects an explicit status, e.g., 'SUCCESS'
        message,
        token,
        user: userWithoutPassword,
    });
};


// --- SECURE WALLET LOGIN (SIWE) ---

// 1. Challenge Route: Switched to GET and session-based nonce
router.get('/wallet/challenge', async (req, res) => {
    try {
        pruneExpiredSiweChallenges();
        const nonce = crypto.randomBytes(16).toString('hex');
        siweChallenges.set(nonce, Date.now() + SIWE_CHALLENGE_TTL_MS);
        res.set('Cache-Control', 'no-store');
        res.json({ nonce });
    } catch (error) {
        console.error('SIWE challenge error:', error);
        res.status(500).json({ message: 'Error generating challenge.' });
    }
});

// 2. Verify Route: Rebuilt for security, explicit results, and correct user/join request lookup
router.post('/wallet/verify', async (req, res) => {
    try {
        const { message, signature } = req.body;
        if (!message || !signature) {
            return res.status(400).json({ message: 'Request must include message and signature.' });
        }

        const siweMessage = new SiweMessage(message);
        pruneExpiredSiweChallenges();
        const challengeExpiresAt = siweChallenges.get(siweMessage.nonce);
        siweChallenges.delete(siweMessage.nonce);
        if (!challengeExpiresAt || challengeExpiresAt <= Date.now()) {
            return res.status(422).json({ message: 'Invalid challenge. Please try again.' });
        }

        const requestOrigin = req.get('origin');
        const expectedOrigin = requestOrigin ? new URL(requestOrigin) : new URL(frontendUrl);
        const expectedDomain = expectedOrigin.hostname;
        if (
            siweMessage.domain.toLowerCase() !== expectedDomain.toLowerCase() ||
            siweMessage.uri !== expectedOrigin.origin
        ) {
            return res.status(422).json({
                message: `Origin mismatch. Expected ${expectedOrigin.origin}.`,
            });
        }

        const fields = await siweMessage.verify({ signature });
        if (fields.success === false) {
            return res.status(422).json({ message: 'Signature verification failed.', details: fields.error });
        }
        
        const walletAddress = fields.data.address.toLowerCase();

        const user = await prisma.user.findFirst({
            where: { walletAddress: { equals: walletAddress, mode: 'insensitive' } },
        });

        if (user) {
            if (user.status === 'SUSPENDED') {
                return res.status(403).json({ status: 'USER_SUSPENDED' });
            }
            if (user.status === 'PENDING_PASSWORD_SETUP') {
                const passwordSetupToken = crypto.randomBytes(32).toString('hex');
                const hashedToken = crypto.createHash('sha256').update(passwordSetupToken).digest('hex');
                await prisma.passwordResetToken.create({
                    data: {
                        identifier: user.email,
                        token: hashedToken,
                        expires: new Date(Date.now() + 60 * 60 * 1000),
                    },
                });
                const { password, ...userWithoutPassword } = user;
                return res.json({
                    status: 'USER_PENDING_PASSWORD',
                    user: userWithoutPassword,
                    passwordSetupToken,
                });
            }
            return signAndReturnUser(user, res, 'SUCCESS', 'Wallet login successful.');
        }

        const joinRequest = await prisma.joinRequest.findFirst({
            where: { walletAddress: { equals: walletAddress, mode: 'insensitive' } },
            orderBy: { createdAt: 'desc' },
        });

        if (joinRequest) {
            if (joinRequest.status === 'REJECTED' || joinRequest.status === 'DENIED') {
                return res.status(403).json({ status: 'JOIN_REQUEST_DENIED' });
            }
            return res.json({ status: 'JOIN_REQUEST_PENDING' });
        }

        return res.status(404).json({ status: 'USER_NOT_FOUND' });

    } catch (error) {
        console.error('SIWE login error:', error);
        res.status(500).json({ message: 'Internal server error during wallet login.' });
    }
});


// --- GITHUB OAUTH (Handled by Reown Wallet Modal) ---
router.get('/github', (req, res) => {
    const GITHUB_CLIENT_ID = process.env.GITHUB_CLIENT_ID;
    const inCloudIDE = process.env.PROJECT_ID;
  
    const callbackHost = inCloudIDE
      ? `https://${process.env.PROJECT_ID}-8080.cluster-ejd22kqny5htuv5dfowoyipt52.cloudworkstations.dev`
      : 'http://localhost:8080';
  
    const redirect_uri = `${callbackHost}/api/auth/github/callback`;
  
    const authUrl = `https://github.com/login/oauth/authorize?client_id=${GITHUB_CLIENT_ID}&redirect_uri=${encodeURIComponent(redirect_uri)}&scope=user:email`;
  
    res.redirect(authUrl);
  });

router.get('/github/callback', async (req, res) => {
    const { code } = req.query;
  
    const inCloudIDE = process.env.PROJECT_ID;
    const frontendHost = inCloudIDE
      ? `https://9000-${process.env.PROJECT_ID}.cluster-ejd22kqny5htuv5dfowoyipt52.cloudworkstations.dev`
      : 'http://localhost:3000';
  
    try {
      const { data } = await axios.post(
        'https://github.com/login/oauth/access_token',
        {
          client_id: process.env.GITHUB_CLIENT_ID,
          client_secret: process.env.GITHUB_CLIENT_SECRET,
          code,
        },
        {
          headers: {
            Accept: 'application/json',
          },
        }
      );
  
      const accessToken = data.access_token;
  
      const { data: userData } = await axios.get('https://api.github.com/user', {
        headers: {
          Authorization: `token ${accessToken}`,
        },
      });
  
      const { data: emailData } = await axios.get('https://api.github.com/user/emails', {
        headers: {
          Authorization: `token ${accessToken}`,
        },
      });
  
      const primaryEmail = emailData.find(email => email.primary).email;
      
      let user = await prisma.user.findFirst({
          where: {
              OR: [
                  { email: primaryEmail },
                  { githubId: String(userData.id) },
              ],
          },
      });
  
      if (!user) {
          const defaultUserData = createDefaultUser(primaryEmail, userData.name, userData.id, userData.avatar_url);
          user = await prisma.user.create({ data: defaultUserData });
      }
  
      const token = jwt.sign({ userId: user.id }, process.env.JWT_SECRET, { expiresIn: '24h' });
      res.redirect(`${frontendHost}/?token=${token}`);
  
    } catch (error) {
      console.error('Error during GitHub OAuth callback:', error);
      res.redirect(`${frontendHost}/?error=auth_failed`);
    }
  });

// --- GET USER FROM TOKEN --- 
router.get('/me', async (req, res) => {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
        return res.status(401).json({ message: 'Authentication token is required.' });
    }
    const token = authHeader.split(' ')[1];
    try {
        const decoded = jwt.verify(token, process.env.JWT_SECRET);
        if (decoded.userId) {
            const user = await prisma.user.findUnique({ where: { id: decoded.userId } });
            if (user) {
                const { password, ...userWithoutPassword } = user;
                return res.json({ user: userWithoutPassword });
            }
        }
        throw new Error('User not found from token.');
    } catch (error) {
        console.error('[/me] endpoint error:', error.message);
        return res.status(401).json({ message: 'Invalid or expired token.' });
    }
});


// --- PRESERVED EMAIL/PASSWORD LOGIN & ADDED ROUTES ---

// Verify Token (for auto-login from email link)
router.post('/verify-token', async (req, res) => {
    const { email, token, role } = req.body;

    if (!email || !token || !role) {
        return res.status(400).json({ message: 'Email, token, and role are required.' });
    }

    try {
        const hashedToken = crypto.createHash('sha256').update(token).digest('hex');

        const passwordResetToken = await prisma.passwordResetToken.findFirst({
            where: {
                token: hashedToken,
                identifier: email,
                expires: { gt: new Date() },
            },
        });

        if (!passwordResetToken) {
            return res.status(401).json({ message: 'Invalid or expired token. Please request a new link.' });
        }

        const user = await prisma.user.findUnique({ where: { email } });

        if (!user || user.role !== role) {
            return res.status(401).json({ message: 'User not found or role mismatch.' });
        }
        
        // Token is valid, user exists. Log them in to proceed to password setup.
        signAndReturnUser(user, res, 'SUCCESS', 'Token verified successfully.');

    } catch (error) {
        console.error('Verify token error:', error);
        res.status(500).json({ message: 'Internal server error.' });
    }
});

// THIS ROUTE NOW ONLY HANDLES EMAIL AND PASSWORD
router.post('/login', async (req, res) => {
    const { email, password } = req.body;

    if (typeof email !== 'string' || !email.trim() || !password) {
      return res.status(400).json({ error: 'Email and password are required for this login method.' });
    }
  
    try {
      const user = await prisma.user.findFirst({
        where: { email: { equals: email.trim(), mode: 'insensitive' } },
      });
  
      if (!user || user.status !== 'ACTIVE') {
        return res.status(401).json({ error: 'Invalid credentials or user not activated.' });
      }
  
      if (!user.password) {
        return res.status(401).json({ error: 'Password not set for this account. Please use the set password link.' });
      }

      const isPasswordValid = await bcrypt.compare(password, user.password);
  
      if (!isPasswordValid) {
        return res.status(401).json({ error: 'Invalid credentials.' });
      }
  
      signAndReturnUser(user, res, 'SUCCESS', 'Login successful.');

    } catch (error) {
      console.error('Login error:', error);
      res.status(500).json({ error: 'Internal server error.' });
    }
});

// MODIFIED: Set Password to include auto-login
router.post('/set-password', async (req, res) => {
    const { email, token, password } = req.body;

    if (!email || !token || !password) {
        return res.status(400).json({ error: 'Email, token, and password are required.' });
    }

    try {
        const hashedToken = crypto.createHash('sha256').update(token).digest('hex');

        const updatedUser = await prisma.$transaction(async (tx) => {
            const passwordResetToken = await tx.passwordResetToken.findFirst({
                where: {
                    token: hashedToken,
                    identifier: email,
                    expires: { gt: new Date() },
                },
            });

            if (!passwordResetToken) {
                throw new Error('Invalid or expired password reset token.');
            }

            const hashedPassword = await bcrypt.hash(password, 10);

            const user = await tx.user.update({
                where: { email },
                data: {
                    password: hashedPassword,
                    status: 'ACTIVE', // Explicitly set status to ACTIVE
                },
            });

            await tx.passwordResetToken.deleteMany({
                where: { identifier: email },
            });

            return user;
        });

        // Instead of a simple message, log the user in
        signAndReturnUser(updatedUser, res, 'SUCCESS', 'Password has been set successfully. You are now logged in.');

    } catch (error) {
        console.error('Error setting password:', error);
        if (error.message.includes('token')) {
            return res.status(400).json({ error: error.message });
        }
        res.status(500).json({ error: 'Internal server error.' });
    }
});
  
// Forgot Password (existing logic is sound, no changes needed to endpoint)
router.post('/forgot-password', async (req, res) => {
    const { email } = req.body;
  
    if (!email) {
      return res.status(400).json({ error: 'Email is required.' });
    }
  
    try {
      const user = await prisma.user.findUnique({ where: { email } });
  
      if (user && user.status === 'ACTIVE') {
        const token = crypto.randomBytes(32).toString('hex');
        const hashedToken = crypto.createHash('sha256').update(token).digest('hex');
        const expiration = new Date();
        expiration.setHours(expiration.getHours() + 1);
  
        await prisma.passwordResetToken.create({
          data: {
            identifier: email,
            token: hashedToken,
            expires: expiration,
          },
        });
  
        const resetLink = `${frontendUrl}/auth/reset-password?token=${token}&email=${encodeURIComponent(email)}`;

        const emailResult = await notificationService.sendPasswordResetEmail(user, resetLink);

        if (emailResult?.success) {
          console.log(`Password reset email sent successfully to ${email}.`);
        } else {
          console.error(`Failed to send password reset email to ${email}:`, emailResult?.error);
        }
      }
  
      // Important: Generic message to prevent email enumeration
      res.json({ message: 'If an account with that email exists and is active, a password reset link has been sent.' });
    } catch (error) {
      console.error('Forgot password error:', error);
      res.status(500).json({ error: 'Internal server error.' });
    }
  });
  
// MODIFIED: Reset Password to include auto-login
router.post('/reset-password', async (req, res) => {
    const { email, token, password } = req.body;
  
    if (!email || !token || !password) {
      return res.status(400).json({ error: 'Email, token, and password are required.' });
    }
  
    try {
      const hashedToken = crypto.createHash('sha256').update(token).digest('hex');
  
      const updatedUser = await prisma.$transaction(async (tx) => {
          const passwordResetToken = await tx.passwordResetToken.findFirst({
              where: {
                  token: hashedToken,
                  identifier: email,
                  expires: { gt: new Date() },
              },
          });
  
          if (!passwordResetToken) {
              throw new Error('Invalid or expired password reset token.');
          }
  
          const hashedPassword = await bcrypt.hash(password, 10);
  
          const user = await tx.user.update({
              where: { email },
              data: { password: hashedPassword },
          });
  
          await tx.passwordResetToken.deleteMany({
              where: { identifier: email },
          });

          return user;
      });
  
      // Instead of a simple message, log the user in
      signAndReturnUser(updatedUser, res, 'SUCCESS', 'Password has been reset successfully. You are now logged in.');

    } catch (error) {
      console.error('Error resetting password:', error);
      if (error.message.includes('token')) {
          return res.status(400).json({ error: error.message });
      }
      res.status(500).json({ error: 'Internal server error.' });
    }
});

module.exports = router;
