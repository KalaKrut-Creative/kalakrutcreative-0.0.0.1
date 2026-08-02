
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
const signAndReturnUser = (user, res, message) => {
    const token = jwt.sign(
        { userId: user.id, email: user.email, role: user.role },
        process.env.JWT_SECRET, // CORRECTED: Use the standard JWT secret for signing
        { expiresIn: '24h' }
    );
    const { password, ...userWithoutPassword } = user;
    res.json({
        message,
        token,
        user: userWithoutPassword,
    });
};


// --- SECURE WALLET LOGIN (SIWE) ---

// 1. Challenge Route
router.post('/wallet/challenge', async (req, res) => {
    try {
        const { address } = req.body;
        if (!address) {
            return res.status(400).json({ message: 'Wallet address is required.' });
        }

        const nonce = crypto.randomBytes(16).toString('hex');
        const expiration = new Date();
        expiration.setMinutes(expiration.getMinutes() + 5); // Nonce valid for 5 minutes

        await prisma.nonce.create({
            data: {
                nonce,
                address,
                expiresAt: expiration,
            }
        });

        res.json({ nonce });

    } catch (error) {
        console.error('SIWE challenge error:', error);
        res.status(500).json({ message: 'Error generating challenge.' });
    }
});

// 2. Verify Route
router.post('/wallet/verify', async (req, res) => {
    try {
        const { message, signature } = req.body;
        const siweMessage = new SiweMessage(message);

        const storedNonce = await prisma.nonce.findUnique({
            where: { nonce: siweMessage.nonce }
        });

        if (!storedNonce || new Date() > storedNonce.expiresAt) {
            return res.status(400).json({ message: 'Invalid or expired challenge. Please try again.' });
        }

        const fields = await siweMessage.verify({ signature });

        if (fields.success === false) {
            return res.status(400).json({ message: 'Signature verification failed.' })
        }
        
        const walletAddress = fields.data.address.toLowerCase();

        await prisma.nonce.delete({ where: { nonce: siweMessage.nonce } });

        let account = await prisma.account.findUnique({
            where: { provider_providerAccountId: { provider: 'ethereum', providerAccountId: walletAddress } },
            include: { user: true }
        });

        let user;
        if (account && account.user) {
            user = account.user;
        } else {
            const defaultName = `KalaKrut Member #${Math.floor(Math.random() * 10000)}`;
            user = await prisma.user.create({
                data: {
                    name: defaultName,
                    role: 'REVELLER',
                    accounts: {
                        create: {
                            type: 'oauth',
                            provider: 'ethereum',
                            providerAccountId: walletAddress,
                        }
                    }
                },
                include: { accounts: true }
            });
        }

        signAndReturnUser(user, res, 'Wallet login successful.');

    } catch (error) {
        console.error('SIWE login error:', error);
        if (req.body.message) {
            try {
                const siweMessage = new SiweMessage(req.body.message);
                await prisma.nonce.deleteMany({ where: { nonce: siweMessage.nonce } });
            } catch (cleanupError) {
                console.error("Failed to cleanup nonce on error:", cleanupError);
            }
        }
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
        signAndReturnUser(user, res, 'Token verified successfully.');

    } catch (error) {
        console.error('Verify token error:', error);
        res.status(500).json({ message: 'Internal server error.' });
    }
});

// THIS ROUTE NOW ONLY HANDLES EMAIL AND PASSWORD
router.post('/login', async (req, res) => {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({ error: 'Email and password are required for this login method.' });
    }
  
    try {
      const user = await prisma.user.findUnique({ where: { email } });
  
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
  
      signAndReturnUser(user, res, 'Login successful.');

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
        signAndReturnUser(updatedUser, res, 'Password has been set successfully. You are now logged in.');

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
  
        const resetLink = `${process.env.FRONTEND_URL}/auth/reset-password?token=${token}&email=${encodeURIComponent(email)}`;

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
      signAndReturnUser(updatedUser, res, 'Password has been reset successfully. You are now logged in.');

    } catch (error) {
      console.error('Error resetting password:', error);
      if (error.message.includes('token')) {
          return res.status(400).json({ error: error.message });
      }
      res.status(500).json({ error: 'Internal server error.' });
    }
});

module.exports = router;
