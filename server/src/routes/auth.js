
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

// 1. Challenge Route: Now uses the database to generate and store a nonce.
router.post('/wallet/challenge', async (req, res) => {
    try {
        const { address } = req.body || {};
        if (!address || !/^0x[a-fA-F0-9]{40}$/.test(address)) return res.status(400).json({ status: 'ERROR', message: 'A valid wallet address is required.' });
        const nonce = crypto.randomBytes(16).toString('hex');
        const expiresAt = new Date(Date.now() + 5 * 60 * 1000);
        await prisma.walletNonce.create({ data: { address: address.toLowerCase(), nonce, expiresAt } });
        return res.json({ nonce, expiresAt });
    } catch (error) {
        console.error('[SIWE] Challenge generation failed:', error);
        return res.status(500).json({ status: 'ERROR', message: 'Could not generate a wallet login challenge.' });
    }
});

router.post('/wallet/verify', async (req, res) => {
    try {
        const { message, signature } = req.body || {};
        if (typeof message !== 'string' || typeof signature !== 'string' || !message || !signature) return res.status(400).json({ status: 'ERROR', message: 'The SIWE message and signature are required.' });
        if (!process.env.FRONTEND_URL || !process.env.JWT_SECRET) return res.status(500).json({ status: 'ERROR', message: 'Wallet authentication is not configured.' });
        const siweMessage = new SiweMessage(message);
        const frontend = new URL(process.env.FRONTEND_URL);
        const expectedDomain = frontend.host;
        if (siweMessage.domain !== expectedDomain || siweMessage.uri !== frontend.origin) return res.status(422).json({ status: 'ERROR', message: 'Wallet login origin does not match the configured platform origin.' });
        const allowedChains = (process.env.SIWE_ALLOWED_CHAIN_IDS || '80002,137,11155111,1').split(',').map(v => v.trim()).filter(Boolean);
        if (!allowedChains.includes(String(siweMessage.chainId))) return res.status(422).json({ status: 'ERROR', message: 'This blockchain network is not supported for login.' });
        const walletAddress = siweMessage.address.toLowerCase();
        const dbNonce = await prisma.walletNonce.findFirst({
            where: { address: walletAddress, nonce: siweMessage.nonce, expiresAt: { gt: new Date() }, usedAt: null },
        });
        if (!dbNonce) return res.status(422).json({ status: 'ERROR', message: 'The wallet challenge is invalid, expired or already used. Please retry.' });
        const verification = await siweMessage.verify({ signature, domain: expectedDomain, nonce: dbNonce.nonce });
        if (!verification.success) return res.status(422).json({ status: 'ERROR', message: 'Wallet signature verification failed.' });
        const consumed = await prisma.walletNonce.updateMany({
            where: { id: dbNonce.id, usedAt: null, expiresAt: { gt: new Date() } },
            data: { usedAt: new Date() },
        });
        if (consumed.count !== 1) return res.status(422).json({ status: 'ERROR', message: 'This wallet challenge has already been used. Please retry.' });
        const user = await prisma.user.findUnique({ where: { walletAddress } });
        if (user) {
            if (user.status === 'SUSPENDED') return res.status(403).json({ status: 'USER_SUSPENDED', message: 'Your account has been suspended. Please contact support.' });
            if (user.status === 'INACTIVE') return res.status(403).json({ status: 'USER_INACTIVE', message: 'Your account is inactive. Please contact support to reactivate it.' });
            if (user.status === 'PENDING_PASSWORD_SETUP') {
                const setupToken = jwt.sign({ userId: user.id, purpose: 'password_setup' }, process.env.JWT_SECRET, { expiresIn: '15m' });
                return res.json({ status: 'USER_PENDING_PASSWORD', setupToken, message: 'Please set a password to activate your account.' });
            }
            if (user.status !== 'ACTIVE') return res.status(403).json({ status: 'USER_INACTIVE', message: 'Your account is not active.' });
            return signAndReturnUser(user, res, 'SUCCESS', 'Wallet login successful.');
        }
        const joinRequest = await prisma.joinRequest.findFirst({
            where: { walletAddress: { equals: walletAddress, mode: 'insensitive' } },
            orderBy: { createdAt: 'desc' },
        });
        if (joinRequest) {
            if (joinRequest.status === 'REJECTED' || joinRequest.status === 'DENIED') return res.status(403).json({ status: 'JOIN_REQUEST_DENIED', message: 'Your previous application was not approved.' });
            return res.status(200).json({ status: 'JOIN_REQUEST_PENDING', message: 'Your application is under review.' });
        }
        return res.status(404).json({ status: 'USER_NOT_FOUND', message: 'No account is registered to this wallet.' });
    } catch (error) {
        console.error('[SIWE] Wallet verification failed:', error);
        return res.status(500).json({ status: 'ERROR', message: 'Internal server error during wallet login.' });
    }
});

router.post('/complete-password-setup', async (req, res) => {
    try {
        const { setupToken, password } = req.body || {};
        if (typeof setupToken !== 'string' || typeof password !== 'string' || password.length < 8) return res.status(400).json({ error: 'A valid setup token and a password of at least 8 characters are required.' });
        const decoded = jwt.verify(setupToken, process.env.JWT_SECRET);
        if (decoded.purpose !== 'password_setup' || !decoded.userId) return res.status(401).json({ error: 'Invalid password setup token.' });
        const user = await prisma.user.findUnique({ where: { id: decoded.userId } });
        if (!user || user.status !== 'PENDING_PASSWORD_SETUP') return res.status(400).json({ error: 'This account is not awaiting password setup.' });
        const hashedPassword = await bcrypt.hash(password, 10);
        const updatedUser = await prisma.user.update({ where: { id: user.id }, data: { password: hashedPassword, status: 'ACTIVE' } });
        return signAndReturnUser(updatedUser, res, 'SUCCESS', 'Password setup completed.');
    } catch (error) {
        console.error('[AUTH] Password setup failed:', error);
        return res.status(401).json({ error: 'Password setup token is invalid or expired.' });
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

// THIS ROUTE NOW ONLY HANDLES EMAIL AND PASSWORD
router.post('/login', async (req, res) => {
    const { email, password, role } = req.body || {};
    if (typeof email !== 'string' || typeof password !== 'string' || !email.trim() || !password) return res.status(400).json({ error: 'Email and password are required.' });
    try {
        const normalizedEmail = email.trim().toLowerCase();
        const user = await prisma.user.findFirst({ where: { email: { equals: normalizedEmail, mode: 'insensitive' } } });
        if (!user || !user.password || user.status !== 'ACTIVE') return res.status(401).json({ error: 'Invalid credentials or account is not active.' });
        if (role && user.role.toUpperCase() !== String(role).toUpperCase()) return res.status(403).json({ status: 'ROLE_MISMATCH', error: 'The selected login role does not match your registered account role.', registeredRole: user.role });
        const isPasswordValid = await bcrypt.compare(password, user.password);
        if (!isPasswordValid) return res.status(401).json({ error: 'Invalid credentials.' });
        return signAndReturnUser(user, res, 'SUCCESS', 'Login successful.');
    } catch (error) {
        console.error('[AUTH] Email/password login failed:', error);
        return res.status(500).json({ error: 'Internal server error during login.' });
    }
});

// --- NEW, SECURE PASSWORD CHANGE FOR LOGGED-IN USERS ---
router.post('/change-password', async (req, res) => {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
        return res.status(401).json({ message: 'Authentication token is required.' });
    }
    const token = authHeader.split(' ')[1];

    const { currentPassword, newPassword } = req.body;
    if (!currentPassword || !newPassword) {
        return res.status(400).json({ message: 'Current password and new password are required.' });
    }

    try {
        const decoded = jwt.verify(token, process.env.JWT_SECRET);
        if (!decoded.userId) {
            return res.status(401).json({ message: 'Invalid token: User ID missing.' });
        }

        const user = await prisma.user.findUnique({ where: { id: decoded.userId } });
        if (!user || !user.password) {
            return res.status(404).json({ message: 'User not found or password not set.' });
        }

        const isPasswordValid = await bcrypt.compare(currentPassword, user.password);
        if (!isPasswordValid) {
            return res.status(401).json({ message: 'The current password you entered is incorrect.' });
        }

        const hashedNewPassword = await bcrypt.hash(newPassword, 10);

        await prisma.user.update({
            where: { id: user.id },
            data: { password: hashedNewPassword },
        });

        res.json({ message: 'Password changed successfully.' });

    } catch (error) {
        console.error('Change password error:', error);
        if (error.name === 'JsonWebTokenError') {
            return res.status(401).json({ message: 'Invalid token.' });
        }
        res.status(500).json({ message: 'Internal server error.' });
    }
});


// --- RETAINED FOR NEW USER ACTIVATION EMAIL FLOW ---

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


// Set Password (from welcome email link)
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
  
// This route now correctly handles sending a welcome email to PENDING users
// or a generic message to ACTIVE users, without sending a reset link.
router.post('/forgot-password', async (req, res) => {
    const { email } = req.body;
  
    if (!email) {
      return res.status(400).json({ error: 'Email is required.' });
    }
  
    try {
      const user = await prisma.user.findUnique({ where: { email } });
  
      // For new users, resend the welcome/activation email.
      if (user && user.status === 'PENDING_PASSWORD_SETUP') {
        const token = crypto.randomBytes(32).toString('hex');
        const hashedToken = crypto.createHash('sha256').update(token).digest('hex');
        const expiration = new Date();
        expiration.setHours(expiration.getHours() + 24); // 24-hour expiry
  
        await prisma.$transaction([
            prisma.passwordResetToken.deleteMany({ where: { identifier: email } }),
            prisma.passwordResetToken.create({
              data: {
                identifier: email,
                token: hashedToken,
                expires: expiration,
              },
            })
        ]);
  
        const setPasswordLink = `${process.env.FRONTEND_URL}/auth/set-password?token=${token}&email=${encodeURIComponent(email)}`;
        const emailResult = await notificationService.sendWelcomeEmail(user, setPasswordLink);

        if (emailResult?.success) {
          console.log(`Activation email re-sent successfully to ${email}.`);
        }
      } 
      
      // For all cases, return a generic message to prevent email enumeration.
      res.json({ message: 'If an account with this email exists, a link to set up or reset your password has been sent.' });

    } catch (error) {
      console.error('Forgot password error:', error);
      res.status(500).json({ error: 'Internal server error.' });
    }
  });
  
/*
// DEACTIVATED as per user request. The user-facing password reset is handled 
// in-app, and the 'forgot-password' route now only handles resending activation emails.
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
*/

module.exports = router;
