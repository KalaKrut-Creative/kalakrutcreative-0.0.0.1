const sgMail = require('@sendgrid/mail');

// Only set the API key if it's available.
if (process.env.SENDGRID_API_KEY) {
  sgMail.setApiKey(process.env.SENDGRID_API_KEY);
} else {
  console.warn('SENDGRID_API_KEY not found. Email sending will be disabled.');
}

async function sendEmail(to, from, subject, text, html) {
  // Check for the API key before trying to send an email.
  if (!process.env.SENDGRID_API_KEY) {
    console.error('Email not sent. SENDGRID_API_KEY is not configured.');
    return { success: false, error: 'SendGrid API Key not configured.' };
  }

  const msg = {
    to,
    from,
    subject,
    text,
    html,
  };

  console.log('Attempting to send email with the following details:');
  console.log(`To: ${to}`);
  console.log(`From: ${from}`);
  console.log(`Subject: ${subject}`);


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
