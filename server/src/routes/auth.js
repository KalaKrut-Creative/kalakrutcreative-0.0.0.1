// This is the authoritative route for github authentication. The duplicate at src/routes/auth.js has been removed.

const { Router } = require('express');
const axios = require('axios');

const router = Router();

// Add the missing /api/auth/github route
// This route redirects the user to GitHub's authorization page.
router.get('/github', (req, res) => {
    const GITHUB_CLIENT_ID = process.env.GITHUB_CLIENT_ID;
    const inCloudIDE = process.env.PROJECT_ID;
  
    // The backend server, which receives the callback, is on port 8080.
    const callbackHost = inCloudIDE
      ? `https://${process.env.PROJECT_ID}-8080.cluster-ejd22kqny5htuv5dfowoyipt52.cloudworkstations.dev`
      : 'http://localhost:8080';
  
    // The full callback URL that GitHub will redirect to.
    const redirect_uri = `${callbackHost}/api/auth/github/callback`;
  
    // Construct the authorization URL.
    const authUrl = `https://github.com/login/oauth/authorize?client_id=${GITHUB_CLIENT_ID}&redirect_uri=${encodeURIComponent(redirect_uri)}&scope=user:email`;
  
    // Redirect the user's browser to GitHub.
    res.redirect(authUrl);
  });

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

// This is the callback route that GitHub redirects to AFTER authorization.
router.get('/github/callback', async (req, res) => {
  const { code } = req.query;

  // Determine where to redirect the user's browser AFTER we are done.
  // This should be the frontend application.
  const inCloudIDE = process.env.PROJECT_ID;
  const frontendHost = inCloudIDE
    ? `https://9000-${process.env.PROJECT_ID}.cluster-ejd22kqny5htuv5dfowoyipt52.cloudworkstations.dev`
    : 'http://localhost:3000';

  try {
    // Exchange the code from GitHub for an access token.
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

    // Use the access token to get user data from GitHub's API.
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
    
    const { getPrisma } = require('../db.js');
    const prismaClient = getPrisma();
    
    // Check if the user exists in our database.
    let user = await prismaClient.user.findFirst({
        where: {
            OR: [
                { email: primaryEmail },
                { githubId: String(userData.id) },
            ],
        },
    });

    // If the user doesn't exist, create a new one.
    if (!user) {
        const defaultUserData = createDefaultUser(primaryEmail, userData.name, userData.id, userData.avatar_url);
        user = await prismaClient.user.create({ data: defaultUserData });
    }

    // Redirect the user's browser back to the frontend application.
    res.redirect(`${frontendHost}/?userId=${user.id}&name=${encodeURIComponent(user.name)}`);

  } catch (error) {
    console.error('Error during GitHub OAuth callback:', error);
    // If there was an error, redirect to the frontend with an error flag.
    res.redirect(`${frontendHost}/?error=auth_failed`);
  }
});

module.exports = router;