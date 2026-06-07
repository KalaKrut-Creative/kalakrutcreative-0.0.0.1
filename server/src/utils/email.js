const sgMail = require('@sendgrid/mail');
const { EmailStatus } = require('@prisma/client');
const { getPrisma } = require('../db');
const prisma = getPrisma();

// Initialize SendGrid
if (process.env.SENDGRID_API_KEY) {
  sgMail.setApiKey(process.env.SENDGRID_API_KEY);
} else {
  console.warn('SENDGRID_API_KEY not found. Email sending will be disabled.');
}

/**
 * Safely parses the sender details from an environment variable.
 * Example format: "Your Name <name@example.com>"
 * @param {string} fromEnvVar The environment variable string.
 * @returns {{name: string, email: string} | null}
 */
function parseSender(fromEnvVar) {
    if (!fromEnvVar) return null;
    const match = fromEnvVar.match(/(?:\"([^\"]+)\"|([^<\s]+))?\s*<([^>]+)>/);
    if (match) {
        const name = match[1] || match[2] || '';
        const email = match[3];
        return { name: name.trim(), email: email.trim() };
    } 
    // If no name is specified, assume the whole string is the email
    if (fromEnvVar.includes('@')) {
        return { name: '', email: fromEnvVar.trim() };
    }
    return null;
}


/**
 * Strips HTML tags to create a plain text version of an email body.
 * @param {string} html The HTML string.
 * @returns {string} The plain text string.
 */
function htmlToText(html) {
  return html ? String(html).replace(/<[^>]+>/gm, '') : '';
}

/**
 * Interpolates a template string with given data.
 * Replaces {{key}} with data.key.
 * @param {string} templateString The template string.
 * @param {object} data The data to interpolate.
 * @returns {string} The interpolated string.
 */
function interpolate(templateString, data) {
  if (!data) return templateString;
  return templateString.replace(/{{(\w+)}}/g, (_placeholder, key) => {
    return data.hasOwnProperty(key) ? data[key] : ''; // Default to empty string
  });
}

/**
 * Sends an email using a template from the database.
 * @param {string} recipient The email address of the recipient.
 * @param {string} emailType The 'type' of the email template to use.
 * @param {object} data The data to interpolate into the template's subject and body.
 * @returns {Promise<{success: boolean, error?: string, logId?: number}>} The result of the send operation.
 */
async function sendTemplatedEmail(recipient, emailType, data) {
  let logId;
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
    const text = htmlToText(html);

    // This will create the log and return the id
    const result = await sendEmail(recipient, subject, text, html, { emailType });
    logId = result.logId;
    return { ...result, logId };

  } catch (error) {
    console.error(`Failed to send templated email of type "${emailType}" to ${recipient}:`, error);
    // If an error happened before logging, logId will be undefined.
    return { success: false, error: 'Failed to process and send templated email.', logId };
  }
}

/**
 * Sends an email and logs the attempt.
 * @param {string} to Recipient email address.
 * @param {string} subject Email subject.
 * @param {string} text Plain text body.
 * @param {string} html HTML body.
 * @param {object} [options] Optional parameters.
 * @param {string} [options.emailType] The type of email template being sent.
 * @param {number} [options.retries=3] Number of retry attempts.
 * @returns {Promise<{success: boolean, error?: string, logId: number}>} The result of the send operation.
 */
async function sendEmail(to, subject, text, html, { emailType, retries = 3 } = {}) {
  const from = parseSender(process.env.SENDGRID_FROM_EMAIL);
  
  if (!from) {
    const errorMsg = 'SENDGRID_FROM_EMAIL is not configured or is in an invalid format.';
    console.error(errorMsg);
    return { success: false, error: errorMsg, logId: null };
  }

  const emailLog = await prisma.emailLog.create({
    data: {
      recipient: to,
      sender: from.email,
      subject: subject,
      emailType: emailType, // Log the template type
      status: EmailStatus.PENDING, // Use the enum
    },
  });
  const logId = emailLog.id;

  if (!process.env.SENDGRID_API_KEY) {
    const errorMsg = 'SendGrid API Key not configured. Email sending is disabled.';
    await prisma.emailLog.update({
      where: { id: logId },
      data: { status: EmailStatus.FAILED, error: errorMsg }, // Use the enum
    });
    console.error(`Email to ${to} not sent. ${errorMsg}`);
    return { success: false, error: errorMsg, logId };
  }

  const msg = {
    to,
    from: from, // Use the object from parseSender
    subject,
    text,
    html,
  };

  for (let i = 0; i < retries; i++) {
    try {
      await sgMail.send(msg);
      console.log(`Email sent successfully to ${to} (Log ID: ${logId})`);
      await prisma.emailLog.update({
        where: { id: logId },
        data: { 
          status: EmailStatus.SENT, // Use the enum
          sentAt: new Date(),
        },
      });
      return { success: true, logId };
    } catch (error) {
      console.error(`Attempt ${i + 1} to send email to ${to} failed (Log ID: ${logId}):`, error.message);
      if (i === retries - 1) {
        let providerMessage = 'Email provider rejected the request.';
        if (error.response?.body?.errors) {
            providerMessage = error.response.body.errors.map(e => e.message).join('; ');
        }
        console.error(`All retries failed for email to ${to}. Provider response: ${providerMessage} (Log ID: ${logId})`);
        
        await prisma.emailLog.update({
          where: { id: logId },
          data: { status: EmailStatus.FAILED, error: providerMessage }, // Use the enum
        });
        return { success: false, error: providerMessage, logId };
      }
      await new Promise(res => setTimeout(res, 1000 * (i + 1)));
    }
  }
}

module.exports = { sendEmail, sendTemplatedEmail };