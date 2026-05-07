
const prisma = require('../db.js').getPrisma();
const { sendEmail } = require('../utils/email');

// A robust function to get an email template by its type, with fallback.
const getEmailTemplate = async (templateType, fallbackSubject, fallbackTextGenerator) => {
    try {
        const template = await prisma.emailTemplate.findUnique({
            where: { type: templateType },
        });
        if (template) {
            // Return a structured object with both subject and body
            return {
                subject: template.subject,
                body: template.body
            };
        }
    } catch (error) {
        console.error(`Error fetching email template of type '${templateType}':`, error);
    }
    // Fallback if the template is not found or there's an error
    return {
        subject: fallbackSubject,
        body: fallbackTextGenerator(), // The body here is plain text
    };
};


const notificationService = {
    /**
     * Sends a welcome email to a newly approved user with a link to set their password.
     * @param {object} user The user object from Prisma.
     * @param {string} setPasswordLink The unique link for the user to set their password.
     * @returns {Promise<object>} A promise that resolves to the result from the sendEmail utility.
     */
     sendWelcomeEmail: async (user, setPasswordLink) => {
        const fallbackSubject = `Welcome to KalaKrut, ${user.name}!`;
        const fallbackText = () => 
            `Welcome, ${user.name}! Your request to join KalaKrut as a/an ${String(user.role).toLowerCase().replace('_', ' ')} has been approved. To get started, please set a password for your account by visiting the following link. This link is valid for the next 24 hours: ${setPasswordLink}`;

        const template = await getEmailTemplate('ACCOUNT_ACTIVATION', fallbackSubject, fallbackText);
        
        const htmlBody = template.body
            .replace(/{{name}}/g, user.name)
            .replace(/{{role}}/g, String(user.role).toLowerCase().replace('_', ' '))
            .replace(/{{link}}/g, setPasswordLink);

        const textBody = fallbackText(); // Always generate the plain text for the text part of the email

        try {
            const result = await sendEmail(
                user.email,                         // to
                process.env.SENDGRID_FROM_EMAIL,    // from
                template.subject,                   // subject
                textBody,                           // text
                htmlBody                            // html
            );
            await prisma.emailLog.create({
                data: {
                    recipient: user.email,
                    subject: template.subject,
                    status: 'SENT',
                },
            });
            return { success: true, ...result };
        } catch (error) {
            console.error(`Failed to send welcome email to ${user.email}:`, error);
            const errorMessage = error.response ? JSON.stringify(error.response.body) : error.message;

            await prisma.emailLog.create({
                data: {
                    recipient: user.email,
                    subject: template.subject,
                    status: 'FAILED',
                    error: errorMessage,
                },
            });
            return { success: false, error: `Email could not be sent. Reason: ${errorMessage}` };
        }
    },

    /**
     * Sends a denial email to a user whose join request has been denied.
     * @param {object} joinRequest The join request object from Prisma.
     * @returns {Promise<object>} A promise that resolves to the result from the sendEmail utility.
     */
    sendDenialEmail: async (joinRequest) => {
        const fallbackSubject = 'Update on your KalaKrut Join Request';
        const fallbackText = () => 
            `Hello ${joinRequest.name},\n\nThank you for your interest in joining KalaKrut. After careful review, we regret to inform you that your recent join request has been denied. This could be due to incomplete information, a mismatch with our current needs, or other verification issues. You are welcome to submit a new request in the future if you believe there has been an error.\n\nThank you for your understanding.\n\nThe KalaKrut Team`;

        const template = await getEmailTemplate('JOIN_REQUEST_DENIED', fallbackSubject, fallbackText);
        
        const htmlBody = template.body.replace(/{{name}}/g, joinRequest.name);
        const textBody = fallbackText();

        try {
            const result = await sendEmail(
                joinRequest.email,                  // to
                process.env.SENDGRID_FROM_EMAIL,    // from
                template.subject,                   // subject
                textBody,                           // text
                htmlBody                            // html
            );
            await prisma.emailLog.create({
                data: {
                    recipient: joinRequest.email,
                    subject: template.subject,
                    status: 'SENT',
                },
            });
            return { success: true, ...result };
        } catch (error) {
            console.error(`Failed to send denial email to ${joinRequest.email}:`, error);
            const errorMessage = error.response ? JSON.stringify(error.response.body) : error.message;
            await prisma.emailLog.create({
                data: {
                    recipient: joinRequest.email,
                    subject: template.subject,
                    status: 'FAILED',
                    error: errorMessage,
                },
            });
            return { success: false, error: `Email could not be sent. Reason: ${errorMessage}` };
        }
    },
};

module.exports = notificationService;
