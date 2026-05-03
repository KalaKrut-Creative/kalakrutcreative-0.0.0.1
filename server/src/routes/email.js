const express = require('express');
const { sendEmail } = require('../utils/email.js');
const { getPrisma } = require('../db.js');

const router = express.Router();
const prisma = getPrisma();

// Route to send an email
router.post('/send', async (req, res) => {
  const { to, subject, htmlBody, textBody } = req.body;

  if (!to || !subject || !htmlBody || !textBody) {
    return res.status(400).json({ error: 'Missing required fields: to, subject, htmlBody, textBody' });
  }

  try {
    const result = await sendEmail(to, subject, textBody, htmlBody);
    if (result.success) {
      res.status(200).json({ message: 'Email sent successfully' });
    } else {
      res.status(500).json({ error: 'Failed to send email', details: result.error });
    }
  } catch (error) {
    console.error('Error in /api/emails/send:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// you can add more email-related routes here, for example, to get email logs

module.exports = router;
