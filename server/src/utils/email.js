const sgMail = require('@sendgrid/mail');
const { getPrisma } = require('../db');

const prisma = getPrisma();

// Only set the API key if it's available.
if (process.env.SENDGRID_API_KEY) {
  sgMail.setApiKey(process.env.SENDGRID_API_KEY);
} else {
  console.warn('SENDGRID_API_KEY not found. Email sending will be disabled.');
}

async function sendEmail(to, subject, text, html, retries = 3) {
  const fromAddress = process.env.SENDGRID_FROM_EMAIL || '"KalaKrut <kalakrutconceptminers@gmail.com>"';

  // Log the email attempt to the database
  const emailLog = await prisma.emailLog.create({
    data: {
      recipient: to,
      subject: subject,
      status: 'PENDING',
    },
  });

  // Check for the API key before trying to send an email.
  if (!process.env.SENDGRID_API_KEY) {
    const errorMsg = 'SendGrid API Key not configured.';
    console.error(`Email not sent. ${errorMsg}`);
    await prisma.emailLog.update({
      where: { id: emailLog.id },
      data: { status: 'FAILED', error: errorMsg },
    });
    return { success: false, error: errorMsg };
  }

  const msg = {
    to,
    from: fromAddress,
    subject,
    text,
    html,
  };

  for (let i = 0; i < retries; i++) {
    try {
      await sgMail.send(msg);
      console.log('Email sent successfully');
      await prisma.emailLog.update({
        where: { id: emailLog.id },
        data: { status: 'SENT' },
      });
      return { success: true };
    } catch (error) {
      console.error(`Attempt ${i + 1} failed:`, error?.message || error);
      if (i === retries - 1) {
        console.error('All retries failed. Email not sent.');
        if (error.response) {
          console.error(error.response.body);
        }
        const providerMessage = error?.response?.body?.errors?.[0]?.message || 'Email provider rejected request.';
        await prisma.emailLog.update({
          where: { id: emailLog.id },
          data: { status: 'FAILED', error: providerMessage },
        });
        return { success: false, error: providerMessage };
      }
      // Wait for a short period before retrying
      await new Promise(res => setTimeout(res, 1000 * (i + 1)));
    }
  }
}

module.exports = { sendEmail };
