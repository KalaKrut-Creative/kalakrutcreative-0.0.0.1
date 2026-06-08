
const { Router } = require('express');
const axios = require('axios');
const bcrypt = require('bcryptjs');
const crypto = require('crypto');
const jwt = require('jsonwebtoken');
const { getPrisma } = require('../db');
const notificationService = require('../services/notificationService');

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
      balance: '0',
      assets: {create: {}},
      socials: {create: []},
      skills: {create: []},
      portfolio: {create: []},
      calendar: {create: []},
    };
  };

// GitHub OAuth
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
  
      res.redirect(`${frontendHost}/?userId=${user.id}&name=${encodeURIComponent(user.name)}`);
  
    } catch (error) {
      console.error('Error during GitHub OAuth callback:', error);
      res.redirect(`${frontendHost}/?error=auth_failed`);
    }
  });


// Password-based authentication

// Set Password (for new users)
router.post('/set-password', async (req, res) => {
    const { email, token, password } = req.body;

    if (!email || !token || !password) {
        return res.status(400).json({ error: 'Email, token, and password are required.' });
    }

    try {
        const hashedToken = crypto.createHash('sha256').update(token).digest('hex');

        // Use a transaction to ensure atomicity
        const result = await prisma.$transaction(async (tx) => {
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

            const updatedUser = await tx.user.update({
                where: { email },
                data: {
                    password: hashedPassword,
                    status: 'ACTIVE', // Explicitly set status to ACTIVE
                },
            });

            await tx.passwordResetToken.deleteMany({
                where: { identifier: email },
            });

            return updatedUser;
        });

        res.json({ message: 'Password has been set successfully. You can now log in.' });

    } catch (error) {
        console.error('Error setting password:', error);
        // Distinguish between client and server errors
        if (error.message.includes('token')) {
            return res.status(400).json({ error: error.message });
        }
        res.status(500).json({ error: 'Internal server error.' });
    }
});
  
  // Login
  router.post('/login', async (req, res) => {
    const { email, password } = req.body;
  
    if (!email || !password) {
      return res.status(400).json({ error: 'Email and password are required.' });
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
  
      const token = jwt.sign(
        { userId: user.id, email: user.email, role: user.role },
        process.env.JWT_SECRET,
        { expiresIn: '24h' }
      );

      const { password: _, ...userWithoutPassword } = user;

      res.json({
        message: 'Login successful.',
        token,
        user: userWithoutPassword
      });

    } catch (error) {
      console.error('Login error:', error);
      res.status(500).json({ error: 'Internal server error.' });
    }
  });
  
  // Forgot Password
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
  
      res.json({ message: 'If an account with that email exists and is active, a password reset link has been sent.' });
    } catch (error) {
      console.error('Forgot password error:', error);
      res.status(500).json({ error: 'Internal server error.' });
    }
  });
  
  // Reset Password
  router.post('/reset-password', async (req, res) => {
    const { email, token, password } = req.body;
  
    if (!email || !token || !password) {
      return res.status(400).json({ error: 'Email, token, and password are required.' });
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
        return res.status(400).json({ error: 'Invalid or expired password reset token.' });
      }
  
      const hashedPassword = await bcrypt.hash(password, 10);
  
      await prisma.user.update({
        where: { email },
        data: {
          password: hashedPassword,
        },
      });
  
      await prisma.passwordResetToken.deleteMany({
        where: { identifier: email },
      });
  
      res.json({ message: 'Password has been reset successfully.' });
    } catch (error) {
      console.error('Error resetting password:', error);
      res.status(500).json({ error: 'Internal server error.' });
    }
  });

// Temporary route to generate an admin token for testing
router.get('/temp-admin-token', async (req, res) => {
  try {
    const adminUser = await prisma.user.findFirst({
      where: {
        role: 'ADMIN'
      },
      orderBy: {
        createdAt: 'asc'
      }
    });

    if (!adminUser) {
      return res.status(404).json({ error: 'No ADMIN user found in the database. Please ensure at least one admin user exists.' });
    }

    const token = jwt.sign(
      { userId: adminUser.id, email: adminUser.email, role: adminUser.role },
      process.env.JWT_SECRET,
      { expiresIn: '1h' }
    );

    res.json({ 
      message: 'Temporary admin token generated successfully.',
      token,
      user: { id: adminUser.id, email: adminUser.email, role: adminUser.role }
    });

  } catch (error) {
    console.error('Error generating temp admin token:', error);
    res.status(500).json({ error: 'Could not generate admin token.', details: error.message });
  }
});

module.exports = router;
