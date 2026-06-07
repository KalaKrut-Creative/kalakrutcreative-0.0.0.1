
// This script is for local testing of the email sending functionality.
require('dotenv').config({ path: '../../.env' }); // Use .env file from the project root

const { sendEmail } = require('./utils/email.js');

// --- Configuration ---
// IMPORTANT: Change this to a real email address you can check.
const testRecipient = 'test@example.com'; 
const testSubject = 'Local SendGrid Test';
const testTextBody = 'This is a test email sent from a local Node.js script.';
const testHtmlBody = '<h1>Local SendGrid Test</h1><p>If you can see this, the local email test was successful.</p>';


async function run() {
  if (!process.env.SENDGRID_API_KEY) {
    console.error('Error: SENDGRID_API_KEY is not set.');
    console.log('Please set this environment variable in the root .env file.');
    return;
  }
  if (!process.env.SENDGRID_FROM_EMAIL) {
    console.error('Error: SENDGRID_FROM_EMAIL is not set.');
     console.log('Please set this environment variable in the root .env file. It must be a verified sender in SendGrid.');
    return;
  }

  console.log(`Attempting to send a test email to ${testRecipient}...`);

  // The `sendEmail` function now gets the sender from process.env.SENDGRID_FROM_EMAIL automatically.
  const result = await sendEmail(
    testRecipient,
    testSubject,
    testTextBody,
    testHtmlBody
  );

  if (result.success) {
    console.log(`✅ Email sent successfully! Log ID: ${result.logId}`);
  } else {
    console.error(`❌ Failed to send email. Log ID: ${result.logId}`);
    console.error(`Error: ${result.error}`);
  }
}

run();
