const { getPrisma } = require('../db');
const { sendEmail } = require('../utils/email.js');

const prisma = getPrisma();

const getRoleSpecificTips = (role) => {
    const roleName = String(role).toUpperCase();
    switch (roleName) {
        case 'ARTIST':
             return "<li><strong>Artist Tip:</strong> Make sure your profile is complete and verified to appear in search results and start collaborating.</li>";
        case 'VENUE':
            return "<li><strong>Venue Tip:</strong> Use the 'Services Hub' to find certified Lead Generation tools to fill your calendar.</li>";
        case 'SERVICE_PROVIDER':
            return "<li><strong>Service Provider Tip:</strong> Be sure to list your services and set your rates in the 'Services Hub' to get discovered by artists and venues.</li>";
        case 'ORGANIZER':
            return "<li><strong>Organizer Tip:</strong> Start planning your next event using our 'Event Management' tools to coordinate with artists and venues seamlessly.</li>";
        case 'SPONSOR':
            return "<li><strong>Sponsor Tip:</strong> Check the 'DAO Governance' tab to vote on which artists receive community grants.</li>";
        case 'REVELLER':
            return "<li><strong>Reveller Tip:</strong> Subscribe to the 'Community Pro' plan to get early access to tickets and exclusive content.</li>";
        default:
            return "<li><strong>Getting Started:</strong> Explore the platform to discover new music, events, and collaboration opportunities.</li>";
    }
}

/**
 * Sends a welcome email to a newly approved user with a link to set their password.
 * @param {object} user The user object from Prisma.
 * @param {string} setPasswordLink The unique link for the user to set their password.
 * @returns {Promise<object>} A promise that resolves to the result from the sendEmail utility.
 */
const sendWelcomeEmail = async (user, setPasswordLink) => {
    const emailTemplate = await prisma.emailTemplate.findUnique({
        where: { type: 'ACCOUNT_ACTIVATION' },
    });

    const fallbackText = `Welcome, ${user.name}! Your request to join KalaKrut as a/an ${String(user.role).toLowerCase().replace('_', ' ')} has been approved. To get started, please set a password for your account by visiting the following link. This link is valid for the next 24 hours. ${setPasswordLink}`;

    if (!emailTemplate) {
        console.error('ACCOUNT_ACTIVATION email template not found. Sending plain text email.');
        return await sendEmail(user.email, 'Welcome to KalaKrut!', fallbackText, fallbackText);
    }

    const subject = emailTemplate.subject;
    const roleSpecificTips = getRoleSpecificTips(user.role);
    let html = emailTemplate.body;

    html = html.replace(/{{name}}/g, user.name);
    html = html.replace(/{{role}}/g, String(user.role).toLowerCase().replace('_', ' '));
    html = html.replace(/{{link}}/g, setPasswordLink);
    html = html.replace(/{{resetLink}}/g, setPasswordLink); // Fallback for templates using resetLink
    html = html.replace(/{{roleSpecificTips}}/g, roleSpecificTips);

    return await sendEmail(user.email, subject, fallbackText, html);
};

/**
 * Sends a notification to a user whose join request has been denied.
 * @param {object} joinRequest The join request object from Prisma.
 * @returns {Promise<object>} A promise that resolves to the result from the sendEmail utility.
 */
const sendDenialEmail = async (joinRequest) => {
    const emailTemplate = await prisma.emailTemplate.findUnique({
        where: { type: 'ACCOUNT_DENIAL' },
    });

    const subject = 'Update on your KalaKrut Join Request';
    const fallbackText = `Hi ${joinRequest.name},\n\nThank you for your interest in joining KalaKrut. After careful review, we've decided not to move forward with your request at this time.\n\nWe appreciate you taking the time to apply.\n\nRegards,\nThe KalaKrut Team`;

    if (!emailTemplate) {
        console.warn('ACCOUNT_DENIAL email template not found. Sending plain text email.');
        return await sendEmail(joinRequest.email, subject, fallbackText, `<p>${fallbackText.replace(/\n/g, '<br>')}</p>`);
    }

    const templateSubject = emailTemplate.subject.replace(/{{name}}/g, joinRequest.name);
    let html = emailTemplate.body.replace(/{{name}}/g, joinRequest.name);

    return await sendEmail(joinRequest.email, templateSubject, fallbackText, html);
};

module.exports = {
    sendWelcomeEmail,
    sendDenialEmail,
};
