const sgMail = require('@sendgrid/mail');
const fs = require('fs');
const path = require('path');

const SENT_EMAILS_LOG_FILE = path.join(__dirname, 'sent-emails.log');

const SENDGRID_API_KEY = process.env.SENDGRID_API_KEY;
if (SENDGRID_API_KEY) {
  sgMail.setApiKey(SENDGRID_API_KEY);
}

async function logEmailToFile(to, from, subject, text, html) {
  const emailContent = `
To: ${to}
From: ${from}
Subject: ${subject}
Text: ${text}
HTML: ${html}
---
`;
  try {
    await fs.promises.appendFile(SENT_EMAILS_LOG_FILE, emailContent);
  } catch (error) {
    console.error('Error writing email to log file:', error);
  }
}

async function sendEmail(to, from, subject, text, html) {
  await logEmailToFile(to, from, subject, text, html);

  if (!SENDGRID_API_KEY) {
    console.log('SENDGRID_API_KEY not set. Email not sent, but logged to file.');
    return { success: true }; 
  }

  const sender = from || process.env.SENDGRID_FROM_EMAIL;
  if (!sender) {
    return { success: false, error: new Error('No sender email configured') };
  }

  const msg = {
    to,
    from: sender,
    subject,
    text,
    html,
  };

  try {
    await sgMail.send(msg);
    console.log('Email sent successfully');
    return { success: true };
  } catch (error) {
    console.error('Error sending email:', error);
    if (error.response) {
      console.error(error.response.body);
    }
    return { success: false, error };
  }
}

module.exports = { sendEmail };
