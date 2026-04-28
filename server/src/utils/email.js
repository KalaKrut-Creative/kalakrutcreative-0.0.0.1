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

  const fromAddress = from || process.env.SENDGRID_FROM_EMAIL;
  if (!fromAddress) {
    console.error('Email not sent. Sender address is not configured.');
    return { success: false, error: 'Sender email not configured.' };
  }

  const msg = {
    to,
    from: fromAddress,
    subject,
    text,
    html,
  };

  console.log('Attempting to send email with the following details:');
  console.log(`To: ${to}`);
  console.log(`From: ${fromAddress}`);
  console.log(`Subject: ${subject}`);


  try {
    await sgMail.send(msg);
    console.log('Email sent successfully');
    return { success: true };
  } catch (error) {
    console.error('Error sending email:', error?.message || error);
    if (error.response) {
      console.error(error.response.body);
    }
    const providerMessage = error?.response?.body?.errors?.[0]?.message;
    return { success: false, error: providerMessage || 'Email provider rejected request.' };
  }
}

module.exports = { sendEmail };
