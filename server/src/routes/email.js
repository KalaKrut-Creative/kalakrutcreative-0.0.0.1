const express = require('express');
const { sendEmail } = require('../utils/email.js');

const router = express.Router();

router.post('/send-email', async (req, res) => {
  const { to, from, subject, text, html } = req.body;

  if (!to || !subject || !text) {
    return res.status(400).json({ message: 'Missing required fields' });
  }

  const result = await sendEmail(to, from, subject, text, html);

  if (result.success) {
    res.status(200).json({ message: 'Email sent successfully' });
  } else {
    const errorMessage = typeof result.error === 'string' ? result.error : 'Provider rejected request';
    const isConfigError = errorMessage.toLowerCase().includes('configured');
    res.status(isConfigError ? 400 : 500).json({
      message: 'Failed to send email',
      details: errorMessage,
    });
  }
});

module.exports = router;
