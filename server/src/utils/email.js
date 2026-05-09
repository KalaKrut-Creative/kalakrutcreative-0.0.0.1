const sgMail = require('@sendgrid/mail');
const { getPrisma } = require('../db');

const prisma = getPrisma();

// Only set the API key if it's available.
if (process.env.SENDGRID_API_KEY) {
  sgMail.setApiKey(process.env.SENDGRID_API_KEY);
} else {
  console.warn('SENDGRID_API_KEY not found. Email sending will be disabled.');
}

/**
 * A simple string interpolation function to replace placeholders like {{key}}
 * with values from the data object.
 * @param {string} templateString The string containing placeholders.
 * @param {object} data The object with keys matching the placeholders.
 * @returns {string} The interpolated string.
 */
function interpolate(templateString, data) {
  if (!data) return templateString;
  return templateString.replace(/{{(\w+)}}/g, (placeholder, key) => {
    return data[key] !== undefined ? data[key] : placeholder;
  });
}

/**
 * Sends an email using a template from the database.
 * @param {string} recipient The email address of the recipient.
 * @param {string} emailType The 'type' of the email template to use.
 * @param {object} data The data to interpolate into the template's subject and body.
 * @returns {Promise<{success: boolean, error?: string}>} The result of the send operation.
 */
async function sendTemplatedEmail(recipient, emailType, data) {
  try {
    const template = await prisma.emailTemplate.findUnique({
      where: { type: emailType },
    });

    if (!template) {
      console.error(`Email template with type "${emailType}" not found.`);
      return { success: false, error: `Template "${emailType}" not found.` };
    }

    const subject = interpolate(template.subject, data);
    const html = interpolate(template.body, data);

    // For the plain text version, we can strip HTML tags or create a simpler version.
    // For now, we'll pass an empty string and rely on the HTML body.
    const text = ''; 

    return await sendEmail(recipient, subject, text, html);
  } catch (error) {
    console.error(`Failed to send templated email of type "${emailType}" to ${recipient}:`, error);
    return { success: false, error: 'Failed to process and send templated email.' };
  }
}

async function sendEmail(to, subject, text, html, retries = 3) {
  const fromAddress = process.env.SENDGRID_FROM_EMAIL || '\"KalaKrut <kalakrutcreative+1@outlook.com>\"';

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

module.exports = { sendEmail, sendTemplatedEmail };
