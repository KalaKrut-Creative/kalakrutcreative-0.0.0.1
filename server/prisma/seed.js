const { PrismaClient, MarketplaceItemStatus } = require('@prisma/client');
const prisma = new PrismaClient();

async function main() {
    console.log('Starting the seeding process...');

    const templates = [
        {
            name: 'Welcome & Account Activation',
            type: 'ACCOUNT_ACTIVATION',
            subject: 'Welcome to KalaKrut! Your Account is Ready.',
            body: `
             <div style="font-family: Arial, sans-serif; color: #333; line-height: 1.6;">
                 <div style="max-width: 600px; margin: 20px auto; padding: 20px; border: 1px solid #ddd; border-radius: 8px;">
                     <h1 style="color: #444; text-align: center;">Welcome to KalaKrut, {{name}}!</h1>
                     <p>We are thrilled to have you join our community. Your request to join as a/an <strong>{{role}}</strong> has been approved.</p>
                     <p>You can now log in to your account using the email and password you provided during registration.</p>
                     <div style="text-align: center; margin: 30px 0;">
                         <a href="{{link}}" style="background-color: #007bff; color: white; padding: 12px 25px; text-decoration: none; border-radius: 5px; font-size: 16px;">Log in to Your Account</a>
                     </div>
                     <p>If the button doesn't work, you can copy and paste the following link into your browser:</p>
                     <p style="word-break: break-all; text-align: center; font-size: 12px;"><a href="{{link}}">{{link}}</a></p>
                     <hr style="border: none; border-top: 1px solid #eee; margin: 20px 0;" />
                     <p style="font-size: 12px; color: #999; text-align: center;">If you did not request to join KalaKrut, please ignore this email.</p>
                 </div>
             </div>
            `
        },
        {
            name: 'Join Request Denied',
            type: 'JOIN_REQUEST_DENIED',
            subject: 'Update on your KalaKrut Join Request',
            body: `
            <div style="font-family: Arial, sans-serif; color: #333; line-height: 1.6;">
                <div style="max-width: 600px; margin: 20px auto; padding: 20px; border: 1px solid #ddd; border-radius: 8px;">
                    <h1 style="color: #444; text-align: center;">Join Request Update</h1>
                    <p>Hello {{name}},</p>
                    <p>Thank you for your interest in joining KalaKrut. After careful review, we regret to inform you that your recent join request has been denied. This could be due to incomplete information, a mismatch with our current needs, or other verification issues.</p>
                    <p>You are welcome to submit a new request in the future if you believe there has been an error.</p>
                    <p>Thank you for your understanding.</p>
                    <hr style="border: none; border-top: 1px solid #eee; margin: 20px 0;" />
                    <p style="font-size: 12px; color: #999; text-align: center;">The KalaKrut Team</p>
                </div>
            </div>
            `
        },
       /*{
            name: 'Password Reset',
            type: 'PASSWORD_RESET',
            subject: 'Your KalaKrut Password Reset Request',
            body: `
            <div style="font-family: Arial, sans-serif; color: #333; line-height: 1.6;">
                <div style="max-width: 600px; margin: 20px auto; padding: 20px; border: 1px solid #ddd; border-radius: 8px;">
                    <h1 style="color: #444; text-align: center;">Password Reset Request</h1>
                    <p>Hello {{name}},</p>
                    <p>We received a request to reset the password for your KalaKrut account. Please click the button below to choose a new password. This link is valid for the next hour.</p>
                    <div style="text-align: center; margin: 30px 0;">
                        <a href="{{resetLink}}" style="background-color: #007bff; color: white; padding: 12px 25px; text-decoration: none; border-radius: 5px; font-size: 16px;">Reset Your Password</a>
                    </div>
                    <p>If the button doesn't work, you can copy and paste the following link into your browser:</p>
                    <p style="word-break: break-all; text-align: center; font-size: 12px;"><a href="{{resetLink}}">{{resetLink}}</a></p>
                    <hr style="border: none; border-top: 1px solid #eee; margin: 20px 0;" />
                    <p style="font-size: 12px; color: #999; text-align: center;">If you did not request a password reset, please ignore this email.</p>
                </div>
            </div>
            `
        },*/
        {
            name: 'Proposal Submission Confirmation',
            type: 'PROPOSAL_SUBMISSION',
            subject: 'Your Proposal Has Been Submitted',
            body: `
            <div style="font-family: Arial, sans-serif; color: #333; line-height: 1.6;">
                <div style="max-width: 600px; margin: 20px auto; padding: 20px; border: 1px solid #ddd; border-radius: 8px;">
                    <h1 style="color: #444; text-align: center;">Proposal Submitted</h1>
                    <p>Hello {{name}},</p>
                    <p>Thank you for submitting your proposal, "{{proposalTitle}}". We have received it and will review it shortly.</p>
                    <p>You can view your proposal status here: <a href="{{proposalLink}}">View Proposal</a></p>
                    <hr style="border: none; border-top: 1px solid #eee; margin: 20px 0;" />
                    <p style="font-size: 12px; color: #999; text-align: center;">KalaKrut Team</p>
                </div>
            </div>
            `
        },
        {
            name: 'Admin: New Collab Proposal Alert',
            type: 'ADMIN_NEW_PROPOSAL_ALERT',
            subject: 'New Collaboration Proposal Submitted: {{proposalTitle}}',
            body: `
            <div style="font-family: Arial, sans-serif; color: #333; line-height: 1.6;">
                <div style="max-width: 600px; margin: 20px auto; padding: 20px; border: 1px solid #ddd; border-radius: 8px;">
                    <h1 style="color: #444; text-align: center;">New Proposal for Review</h1>
                    <p>Hello Admin,</p>
                    <p>A new collaboration proposal, <strong>"{{proposalTitle}}"</strong>, has been submitted by <strong>{{proposerName}}</strong> and requires your approval.</p>
                    <p>Please review the details and approve or reject it from the admin dashboard.</p>
                    <div style="text-align: center; margin: 30px 0;">
                        <a href="{{proposalLink}}" style="background-color: #007bff; color: white; padding: 12px 25px; text-decoration: none; border-radius: 5px; font-size: 16px;">Review Proposal</a>
                    </div>
                    <hr style="border: none; border-top: 1px solid #eee; margin: 20px 0;" />
                    <p style="font-size: 12px; color: #999; text-align: center;">KalaKrut Platform</p>
                </div>
            </div>
            `
        },
        {
            name: 'Collab Proposal Ready for Review',
            type: 'PROPOSAL_READY_FOR_REVIEW',
            subject: 'A New Proposal from {{proposerName}} is Ready for Your Review',
            body: `
            <div style="font-family: Arial, sans-serif; color: #333; line-height: 1.6;">
                <div style="max-width: 600px; margin: 20px auto; padding: 20px; border: 1px solid #ddd; border-radius: 8px;">
                    <h1 style="color: #444; text-align: center;">New Collaboration Proposal</h1>
                    <p>Hello {{recipientName}},</p>
                    <p>You have received a new collaboration proposal, <strong>"{{proposalTitle}}"</strong>, from <strong>{{proposerName}}</strong>. It has been approved by our admin and is now ready for your review.</p>
                    <p>Please review the proposal terms and accept or reject it.</p>
                    <div style="text-align: center; margin: 30px 0;">
                        <a href="{{proposalLink}}" style="background-color: #28a745; color: white; padding: 12px 25px; text-decoration: none; border-radius: 5px; font-size: 16px;">View and Respond</a>
                    </div>
                    <hr style="border: none; border-top: 1px solid #eee; margin: 20px 0;" />
                    <p style="font-size: 12px; color: #999; text-align: center;">KalaKrut Platform</p>
                </div>
            </div>
            `
        },
        {
            name: 'Collab Proposal Updated by Proposer',
            type: 'PROPOSAL_UPDATED_BY_PROPOSER',
            subject: 'The proposal "{{proposalTitle}}" has been updated',
            body: `
            <div style="font-family: Arial, sans-serif; color: #333; line-height: 1.6;">
                <div style="max-width: 600px; margin: 20px auto; padding: 20px; border: 1px solid #ddd; border-radius: 8px;">
                    <h1 style="color: #444; text-align: center;">Proposal Updated</h1>
                    <p>Hello {{recipientName}},</p>
                    <p><strong>{{proposerName}}</strong> has updated the proposal, <strong>"{{proposalTitle}}"</strong>. Please review the changes and respond.</p>
                    <div style="text-align: center; margin: 30px 0;">
                        <a href="{{proposalLink}}" style="background-color: #ffc107; color: black; padding: 12px 25px; text-decoration: none; border-radius: 5px; font-size: 16px;">Review Changes</a>
                    </div>
                    <hr style="border: none; border-top: 1px solid #eee; margin: 20px 0;" />
                    <p style="font-size: 12px; color: #999; text-align: center;">KalaKrut Platform</p>
                </div>
            </div>
            `
        },
        {
            name: 'Collab Proposal Accepted by Recipient',
            type: 'PROPOSAL_ACCEPTED_BY_RECIPIENT',
            subject: 'Good News! Your Proposal "{{proposalTitle}}" was Accepted!',
            body: `
            <div style="font-family: Arial, sans-serif; color: #333; line-height: 1.6;">
                <div style="max-width: 600px; margin: 20px auto; padding: 20px; border: 1px solid #ddd; border-radius: 8px;">
                    <h1 style="color: #444; text-align: center;">Proposal Accepted!</h1>
                    <p>Hello {{proposerName}},</p>
                    <p>Great news! <strong>{{recipientName}}</strong> has accepted your proposal, <strong>"{{proposalTitle}}"</strong>.</p>
                    <p>The next step is to fund the escrow to begin the collaboration. Please go to the proposal page to complete this action.</p>
                    <div style="text-align: center; margin: 30px 0;">
                        <a href="{{proposalLink}}" style="background-color: #ffc107; color: black; padding: 12px 25px; text-decoration: none; border-radius: 5px; font-size: 16px;">Fund Escrow Now</a>
                    </div>
                    <hr style="border: none; border-top: 1px solid #eee; margin: 20px 0;" />
                    <p style="font-size: 12px; color: #999; text-align: center;">KalaKrut Platform</p>
                </div>
            </div>
            `
        },
        {
            name: 'Collab Proposal Rejected by Recipient',
            type: 'PROPOSAL_REJECTED_BY_RECIPIENT',
            subject: 'Update on Your Proposal: "{{proposalTitle}}"',
            body: `
            <div style="font-family: Arial, sans-serif; color: #333; line-height: 1.6;">
                <div style="max-width: 600px; margin: 20px auto; padding: 20px; border: 1px solid #ddd; border-radius: 8px;">
                    <h1 style="color: #444; text-align: center;">Proposal Update</h1>
                    <p>Hello {{proposerName}},</p>
                    <p>We are writing to inform you that <strong>{{recipientName}}</strong> has chosen to reject your proposal, <strong>"{{proposalTitle}}"</strong>.</p>
                    <p>We encourage you to connect with other members of the community for future collaborations.</p>
                     <hr style="border: none; border-top: 1px solid #eee; margin: 20px 0;" />
                    <p style="font-size: 12px; color: #999; text-align: center;">KalaKrut Platform</p>
                </div>
            </div>
            `
        },
        {
            name: 'Escrow has been Funded',
            type: 'ESCROW_FUNDED',
            subject: 'Action Required: Escrow has been Funded for "{{proposalTitle}}"',
            body: `
            <div style="font-family: Arial, sans-serif; color: #333; line-height: 1.6;">
                <div style="max-width: 600px; margin: 20px auto; padding: 20px; border: 1px solid #ddd; border-radius: 8px;">
                    <h1 style="color: #444; text-align: center;">Escrow Funded!</h1>
                    <p>Hello {{recipientName}},</p>
                    <p><strong>{{proposerName}}</strong> has funded the escrow for the proposal, <strong>"{{proposalTitle}}"</strong>, with the amount of <strong>{{amount}}</strong>.</p>
                    <p>This confirms that the funds are secured. You may now begin work as outlined in the agreement. Once the work is complete, the proposer will release the payment to you.</p>
                    <hr style="border: none; border-top: 1px solid #eee; margin: 20px 0;" />
                    <p style="font-size: 12px; color: #999; text-align: center;">KalaKrut Platform</p>
                </div>
            </div>
            `
        },
        {
            name: 'Payment has been Released',
            type: 'PAYMENT_RELEASED',
            subject: 'Payment Released! Funds for "{{proposalTitle}}" are on the way',
            body: `
            <div style="font-family: Arial, sans-serif; color: #333; line-height: 1.6;">
                <div style="max-width: 600px; margin: 20px auto; padding: 20px; border: 1px solid #ddd; border-radius: 8px;">
                    <h1 style="color: #444; text-align: center;">Payment Released!</h1>
                    <p>Hello {{recipientName}},</p>
                    <p><strong>{{proposerName}}</strong> has marked the proposal, <strong>"{{proposalTitle}}"</strong>, as complete and has released the payment of <strong>{{amount}}</strong> from escrow.</p>
                    <p>The funds should be reflected in your account shortly. Congratulations on a successful collaboration!</p>
                    <hr style="border: none; border-top: 1px solid #eee; margin: 20px 0;" />
                    <p style="font-size: 12px; color: #999; text-align: center;">KalaKrut Platform</p>
                </div>
            </div>
            `
        },
        {
            name: 'Urgent Booking Submitted',
            type: 'URGENT_BOOKING_SUBMITTED',
            subject: 'Your Urgent Booking Request for {{artistName}} is confirmed!',
            body: `
            <div style="font-family: Arial, sans-serif; color: #333; line-height: 1.6;">
                <div style="max-width: 600px; margin: 20px auto; padding: 20px; border: 1px solid #ddd; border-radius: 8px;">
                    <h1 style="color: #444; text-align: center;">Urgent Booking Submitted</h1>
                    <p>Hello {{requesterName}},</p>
                    <p>Thank you for submitting your urgent booking request for <strong>{{artistName}}</strong>. We have notified the artist, and your payment has been processed.</p>
                    <p>You will be notified once the artist accepts or declines the request. You can view the request details on your dashboard.</p>
                    <hr style="border: none; border-top: 1px solid #eee; margin: 20px 0;" />
                    <p style="font-size: 12px; color: #999; text-align: center;">KalaKrut Team</p>
                </div>
            </div>
            `
        },
        {
            name: 'Urgent Booking Request Received',
            type: 'URGENT_BOOKING_REQUEST_RECEIVED',
            subject: 'New Urgent Booking Request from {{requesterName}}',
            body: `
            <div style="font-family: Arial, sans-serif; color: #333; line-height: 1.6;">
                <div style="max-width: 600px; margin: 20px auto; padding: 20px; border: 1px solid #ddd; border-radius: 8px;">
                    <h1 style="color: #444; text-align: center;">New Urgent Booking Request</h1>
                    <p>Hello {{artistName}},</p>
                    <p>You have received a new urgent booking request from <strong>{{requesterName}}</strong>.</p>
                    <p>Please review the details and respond within 24 hours.</p>
                    <div style="text-align: center; margin: 30px 0;">
                        <a href="{{bookingLink}}" style="background-color: #ffc107; color: black; padding: 12px 25px; text-decoration: none; border-radius: 5px; font-size: 16px;">View Request</a>
                    </div>
                    <hr style="border: none; border-top: 1px solid #eee; margin: 20px 0;" />
                    <p style="font-size: 12px; color: #999; text-align: center;">KalaKrut Team</p>
                </div>
            </div>
            `
        },
        {
            name: 'Urgent Booking Approved',
            type: 'URGENT_BOOKING_APPROVED',
            subject: 'Your Urgent Booking for {{artistName}} is Approved!',
            body: `
            <div style="font-family: Arial, sans-serif; color: #333; line-height: 1.6;">
                <div style="max-width: 600px; margin: 20px auto; padding: 20px; border: 1px solid #ddd; border-radius: 8px;">
                    <h1 style="color: #444; text-align: center;">Urgent Booking Approved</h1>
                    <p>Hello {{requesterName}},</p>
                    <p>Great news! Your urgent booking request for <strong>{{artistName}}</strong> for the event <strong>"{{eventName}}"</strong> has been approved.</p>
                    <p>You can view the booking details on your dashboard: <a href="{{bookingLink}}">View Booking</a></p>
                    <hr style="border: none; border-top: 1px solid #eee; margin: 20px 0;" />
                    <p style="font-size: 12px; color: #999; text-align: center;">KalaKrut Team</p>
                </div>
            </div>
            `
        },
        {
            name: 'Urgent Booking Rejected',
            type: 'URGENT_BOOKING_REJECTED',
            subject: 'Update on Your Urgent Booking for {{artistName}}',
            body: `
            <div style="font-family: Arial, sans-serif; color: #333; line-height: 1.6;">
                <div style="max-width: 600px; margin: 20px auto; padding: 20px; border: 1px solid #ddd; border-radius: 8px;">
                    <h1 style="color: #444; text-align: center;">Urgent Booking Update</h1>
                    <p>Hello {{requesterName}},</p>
                    <p>We're writing to inform you that your urgent booking request for <strong>{{artistName}}</strong> for the event <strong>"{{eventName}}"</strong> has been declined by the artist.</p>
                    <p>We understand this is disappointing. Please check your dashboard for more details. Your payment has been refunded.</p>
                    <p>You can view the booking details here: <a href="{{bookingLink}}">View Booking</a></p>
                    <hr style="border: none; border-top: 1px solid #eee; margin: 20px 0;" />
                    <p style="font-size: 12px; color: #999; text-align: center;">KalaKrut Team</p>
                </div>
            </div>
            `
        },
        {
            name: 'Urgent Booking: Work Submitted',
            type: 'URGENT_BOOKING_WORK_SUBMITTED',
            subject: 'Action Required: Work Submitted for Urgent Booking: {{eventName}}',
            body: `
            <div style="font-family: Arial, sans-serif; color: #333; line-height: 1.6;">
                <div style="max-width: 600px; margin: 20px auto; padding: 20px; border: 1px solid #ddd; border-radius: 8px;">
                    <h1 style="color: #444; text-align: center;">Work Submitted for Review</h1>
                    <p>Hello {{proposerName}},</p>
                    <p>The artist, <strong>{{recipientName}}</strong>, has submitted their work for the urgent booking: <strong>"{{eventName}}"</strong>.</p>
                    <p>Please review the submitted materials and release the payment from the booking details page.</p>
                    <div style="text-align: center; margin: 30px 0;">
                        <a href="{{bookingLink}}" style="background-color: #ffc107; color: black; padding: 12px 25px; text-decoration: none; border-radius: 5px; font-size: 16px;">Review Work Now</a>
                    </div>
                    <hr style="border: none; border-top: 1px solid #eee; margin: 20px 0;" />
                    <p style="font-size: 12px; color: #999; text-align: center;">KalaKrut Team</p>
                </div>
            </div>
            `
        },
        {
            name: 'Urgent Booking: Completed & Paid',
            type: 'URGENT_BOOKING_COMPLETED',
            subject: 'Your Urgent Booking for "{{eventName}}" is Complete!',
            body: `
            <div style="font-family: Arial, sans-serif; color: #333; line-height: 1.6;">
                <div style="max-width: 600px; margin: 20px auto; padding: 20px; border: 1px solid #ddd; border-radius: 8px;">
                    <h1 style="color: #28a745; text-align: center;">Booking Completed!</h1>
                    <p>Hello {{artistName}} and {{proposerName}},</p>
                    <p>The urgent booking for the event <strong>"{{eventName}}"</strong> is now complete.</p>
                    <p>The payment of <strong>{{amount}}</strong> has been released to <strong>{{artistName}}</strong>. This collaboration is officially concluded.</p>
                    <p>We hope it was a successful event for everyone involved!</p>
                    <hr style="border: none; border-top: 1px solid #eee; margin: 20px 0;" />
                    <p style="font-size: 12px; color: #999; text-align: center;">The KalaKrut Team</p>
                </div>
            </div>
            `
        },
        {
            name: 'DAO Proposal Submitted',
            type: 'DAO_PROPOSAL_SUBMITTED',
            subject: 'Your DAO Proposal "{{proposalTitle}}" has been submitted',
            body: `
            <div style="font-family: Arial, sans-serif; color: #333; line-height: 1.6;">
                <div style="max-width: 600px; margin: 20px auto; padding: 20px; border: 1px solid #ddd; border-radius: 8px;">
                    <h1 style="color: #444; text-align: center;">DAO Proposal Submitted</h1>
                    <p>Hello {{proposerName}},</p>
                    <p>Your DAO proposal, <strong>"{{proposalTitle}}"</strong>, has been successfully submitted and is now open for voting.</p>
                    <p>You can track its progress and view member votes here: <a href="{{proposalLink}}">View DAO Proposal</a></p>
                    <hr style="border: none; border-top: 1px solid #eee; margin: 20px 0;" />
                    <p style="font-size: 12px; color: #999; text-align: center;">The KalaKrut DAO</p>
                </div>
            </div>
            `
        },
        {
            name: 'DAO Proposal Result',
            type: 'DAO_PROPOSAL_RESULT',
            subject: 'DAO Proposal Update: "{{proposalTitle}}" has been {{status}}',
            body: `
            <div style="font-family: Arial, sans-serif; color: #333; line-height: 1.6;">
                <div style="max-width: 600px; margin: 20px auto; padding: 20px; border: 1px solid #ddd; border-radius: 8px;">
                    <h1 style="color: #444; text-align: center;">DAO Proposal Result</h1>
                    <p>Hello, member,</p>
                    <p>The voting period for the DAO proposal <strong>"{{proposalTitle}}"</strong> has concluded. The proposal has been <strong>{{status}}</strong>.</p>
                    <p>You can view the final results and rationale here: <a href="{{proposalLink}}">View Proposal Results</a></p>
                    <hr style="border: none; border-top: 1px solid #eee; margin: 20px 0;" />
                    <p style="font-size: 12px; color: #999; text-align: center;">The KalaKrut DAO</p>
                </div>
            </div>
            `
        },
        {
            name: 'LeadGeniusAI Subscription Success',
            type: 'LEADGENIUSAI_SUBSCRIPTION_SUCCESS',
            subject: 'Welcome to LeadGeniusAI! Your Subscription is Active',
            body: `
            <div style="font-family: Arial, sans-serif; color: #333; line-height: 1.6;">
                <div style="max-width: 600px; margin: 20px auto; padding: 20px; border: 1px solid #ddd; border-radius: 8px;">
                    <h1 style="color: #444; text-align: center;">LeadGeniusAI Subscription Activated</h1>
                    <p>Hello {{name}},</p>
                    <p>Your subscription to <strong>LeadGeniusAI</strong> is now active. You can now access advanced AI-powered lead generation tools to grow your network.</p>
                    <p><strong>Transaction ID:</strong> {{transactionId}}</p>
                    <p><strong>Next Billing Date:</strong> {{nextBillingDate}}</p>
                    <p>Thank you for your payment. Start discovering new opportunities today!</p>
                    <hr style="border: none; border-top: 1px solid #eee; margin: 20px 0;" />
                    <p style="font-size: 12px; color: #999; text-align: center;">KalaKrut Team</p>
                </div>
            </div>
            `
        },
        {
            name: 'Roster Subscription Success',
            type: 'ROSTER_SUBSCRIPTION_SUCCESS',
            subject: 'You are now on the KalaKrut Roster!',
            body: `
            <div style="font-family: Arial, sans-serif; color: #333; line-height: 1.6;">
                <div style="max-width: 600px; margin: 20px auto; padding: 20px; border: 1px solid #ddd; border-radius: 8px;">
                    <h1 style="color: #444; text-align: center;">Roster Subscription Activated</h1>
                    <p>Hello {{name}},</p>
                    <p>Congratulations! Your <strong>KalaKrut Roster</strong> subscription is now active. You are now listed and discoverable by event organizers and collaborators on our platform.</p>
                    <p><strong>Transaction ID:</strong> {{transactionId}}</p>
                    <p><strong>Next Billing Date:</strong> {{nextBillingDate}}</p>
                    <p>Make sure your profile is up-to-date to attract the best opportunities.</p>
                    <hr style="border: none; border-top: 1px solid #eee; margin: 20px 0;" />
                    <p style="font-size: 12px; color: #999; text-align: center;">KalaKrut Team</p>
                </div>
            </div>
            `
        },
        {
            name: 'DAO Membership Activated',
            type: 'DAO_MEMBERSHIP_SUCCESS',
            subject: 'Welcome to the KalaKrut DAO!',
            body: `
            <div style="font-family: Arial, sans-serif; color: #333; line-height: 1.6;">
                <div style="max-width: 600px; margin: 20px auto; padding: 20px; border: 1px solid #ddd; border-radius: 8px;">
                    <h1 style="color: #444; text-align: center;">DAO Membership Activated</h1>
                    <p>Hello {{name}},</p>
                    <p>Your subscription for <strong>DAO Membership</strong> has been confirmed. Welcome to the KalaKrut Decentralized Autonomous Organization!</p>
                    <p>You can now participate in governance, vote on proposals, and help shape the future of the KalaKrut ecosystem.</p>
                    <p><strong>Transaction ID:</strong> {{transactionId}}</p>
                    <p><strong>Next Billing Date:</strong> {{nextBillingDate}}</p>
                    <hr style="border: none; border-top: 1px solid #eee; margin: 20px 0;" />
                    <p style="font-size: 12px; color: #999; text-align: center;">The KalaKrut DAO</p>
                </div>
            </div>
            `
        },
        {
            name: 'One-Time Payment Success (PayPal)',
            type: 'PAYPAL_PAYMENT_SUCCESS',
            subject: 'Your Payment to KalaKrut was Successful (Receipt: #{{paypalOrderId}})',
            body: `
            <div style="font-family: Arial, sans-serif; color: #333; line-height: 1.6;">
                <div style="max-width: 600px; margin: 20px auto; padding: 20px; border: 1px solid #ddd; border-radius: 8px;">
                    <h1 style="color: #444; text-align: center;">Payment Receipt</h1>
                    <p>Hello {{name}},</p>
                    <p>We've received your payment. Thank you!</p>
                    <p><strong>Payment for:</strong> {{itemDescription}}</p>
                    <p><strong>Amount:</strong> {{amount}}</p>
                    <p><strong>PayPal Order ID:</strong> {{paypalOrderId}}</p>
                    <hr style="border: none; border-top: 1px solid #eee; margin: 20px 0;" />
                    <p style="font-size: 12px; color: #999; text-align: center;">KalaKrut Team</p>
                </div>
            </div>
            `
        },
        {
            name: 'PayPal Payment Failure',
            type: 'PAYPAL_PAYMENT_FAILURE',
            subject: 'Your KalaKrut Payment Failed',
            body: `
            <div style="font-family: Arial, sans-serif; color: #333; line-height: 1.6;">
                <div style="max-width: 600px; margin: 20px auto; padding: 20px; border: 1px solid #ddd; border-radius: 8px;">
                    <h1 style="color: #d9534f; text-align: center;">Payment Failed</h1>
                    <p>Hello {{name}},</p>
                    <p>We're sorry, but we were unable to process your recent payment for <strong>{{itemDescription}}</strong>.</p>
                    <p>Please try again. If the problem persists, we recommend contacting your payment provider or our support team for assistance.</p>
                    <hr style="border: none; border-top: 1px solid #eee; margin: 20px 0;" />
                    <p style="font-size: 12px; color: #999; text-align: center;">KalaKrut Team</p>
                </div>
            </div>
            `
        },
        {
            name: 'Wallet Transaction Confirmed',
            type: 'WALLET_TRANSACTION_CONFIRMED',
            subject: 'Blockchain Transaction Confirmed: {{transactionType}}',
            body: `
            <div style="font-family: Arial, sans-serif; color: #333; line-height: 1.6;">
                <div style="max-width: 600px; margin: 20px auto; padding: 20px; border: 1px solid #ddd; border-radius: 8px;">
                    <h1 style="color: #444; text-align: center;">Blockchain Transaction Confirmed</h1>
                    <p>Hello {{name}},</p>
                    <p>Your on-chain transaction for <strong>{{transactionType}}</strong> has been successfully confirmed on the blockchain.</p>
                    <p><strong>Transaction Hash:</strong> <a href="{{explorerLink}}">{{transactionHash}}</a></p>
                    <p>This may take a few moments to reflect in your account wallet history.</p>
                    <hr style="border: none; border-top: 1px solid #eee; margin: 20px 0;" />
                    <p style="font-size: 12px; color: #999; text-align: center;">KalaKrut Team</p>
                </div>
            </div>
            `
        },
        {
            name: 'Event Created Confirmation',
            type: 'EVENT_CREATED',
            subject: 'Your New Event "{{eventName}}" has been Created!',
            body: `
            <div style="font-family: Arial, sans-serif; color: #333; line-height: 1.6;">
                <div style="max-width: 600px; margin: 20px auto; padding: 20px; border: 1px solid #ddd; border-radius: 8px;">
                    <h1 style="color: #444; text-align: center;">Event Created!</h1>
                    <p>Hello {{userName}},</p>
                    <p>Your new event, <strong>"{{eventName}}"</strong>, has been successfully created on KalaKrut.</p>
                    <p>You can now manage your event, create tickets, and start promoting it to the community.</p>
                    <p><strong>Event Link:</strong> <a href="{{eventLink}}">View Your Event</a></p>
                    <hr style="border: none; border-top: 1px solid #eee; margin: 20px 0;" />
                    <p style="font-size: 12px; color: #999; text-align: center;">KalaKrut Team</p>
                </div>
            </div>
            `
        },
        {
            name: 'Event Ticket Purchase Confirmation',
            type: 'EVENT_TICKET_PURCHASED',
            subject: 'Your Ticket for {{eventName}} is Confirmed!',
            body: `
            <div style="font-family: Arial, sans-serif; color: #333; line-height: 1.6;">
                <div style="max-width: 600px; margin: 20px auto; padding: 20px; border: 1px solid #ddd; border-radius: 8px;">
                    <h1 style="color: #444; text-align: center;">Ticket Confirmed!</h1>
                    <p>Hello {{userName}},</p>
                    <p>Thank you for your purchase! You now have a ticket for the event: <strong>"{{eventName}}"</strong>.</p>
                    <p>Your ticket details can be found in your account dashboard. Please present this confirmation (or the ticket in your digital wallet) at the event.</p>
                    <p><strong>Ticket ID:</strong> {{ticketId}}</p>
                    <p><strong>Event Link:</strong> <a href="{{eventLink}}">View Event Details</a></p>
                    <hr style="border: none; border-top: 1px solid #eee; margin: 20px 0;" />
                    <p style="font-size: 12px; color: #999; text-align: center;">KalaKrut Team</p>
                </div>
            </div>
            `
        },
        {
            name: 'Event Ticket Sold Notification',
            type: 'EVENT_TICKET_SOLD',
            subject: 'You Sold a Ticket for {{eventName}}!',
            body: `
            <div style="font-family: Arial, sans-serif; color: #333; line-height: 1.6;">
                <div style="max-width: 600px; margin: 20px auto; padding: 20px; border: 1px solid #ddd; border-radius: 8px;">
                    <h1 style="color: #444; text-align: center;">New Ticket Sale!</h1>
                    <p>Hello {{organizerName}},</p>
                    <p>Great news! A ticket has just been sold for your event: <strong>"{{eventName}}"</strong>.</p>
                    <p><strong>Buyer:</strong> {{buyerName}}</p>
                    <p>You can view your event dashboard for updated attendance and sales information.</p>
                    <hr style="border: none; border-top: 1px solid #eee; margin: 20px 0;" />
                    <p style="font-size: 12px; color: #999; text-align: center;">KalaKrut Team</p>
                </div>
            </div>
            `
        },
        {
            name: 'NFT Minted Confirmation',
            type: 'NFT_MINTED',
            subject: 'Congratulations! Your NFT has been Minted.',
            body: `
            <div style="font-family: Arial, sans-serif; color: #333; line-height: 1.6;">
                <div style="max-width: 600px; margin: 20px auto; padding: 20px; border: 1px solid #ddd; border-radius: 8px;">
                    <h1 style="color: #444; text-align: center;">NFT Minted!</h1>
                    <p>Hello {{userName}},</p>
                    <p>Congratulations! Your new NFT, <strong>"{{nftName}}"</strong>, has been successfully minted to the blockchain.</p>
                    <p>You can view your new NFT in your wallet and on the KalaKrut marketplace.</p>
                    <p><strong>Transaction Hash:</strong> <a href="{{transactionLink}}">{{transactionHash}}</a></p>
                    <hr style="border: none; border-top: 1px solid #eee; margin: 20px 0;" />
                    <p style="font-size: 12px; color: #999; text-align: center;">KalaKrut Team</p>
                </div>
            </div>
            `
        },
        {
            name: 'NFT Transfer Notification',
            type: 'NFT_TRANSFER',
            subject: 'An NFT has been Transferred to Your Wallet',
            body: `
            <div style="font-family: Arial, sans-serif; color: #333; line-height: 1.6;">
                <div style="max-width: 600px; margin: 20px auto; padding: 20px; border: 1px solid #ddd; border-radius: 8px;">
                    <h1 style="color: #444; text-align: center;">NFT Transfer</h1>
                    <p>Hello {{userName}},</p>
                    <p>An NFT, <strong>"{{nftName}}"</strong>, has been successfully transferred to your wallet from {{senderName}}.</p>
                    <p>You can view the NFT in your KalaKrut portfolio.</p>
                    <p><strong>Transaction Hash:</strong> <a href="{{transactionLink}}">{{transactionHash}}</a></p>
                    <hr style="border: none; border-top: 1px solid #eee; margin: 20px 0;" />
                    <p style="font-size: 12px; color: #999; text-align: center;">KalaKrut Team</p>
                </div>
            </div>
            `
        },
        {
            name: 'Contract Factory Created',
            type: 'CONTRACT_FACTORY_CREATED',
            subject: 'New Contract Factory "{{factoryName}}" Created',
            body: `
            <div style="font-family: Arial, sans-serif; color: #333; line-height: 1.6;">
                <div style="max-width: 600px; margin: 20px auto; padding: 20px; border: 1px solid #ddd; border-radius: 8px;">
                    <h1 style="color: #444; text-align: center;">New Contract Factory</h1>
                    <p>A new contract factory, <strong>"{{factoryName}}"</strong>, has been created and is now available for use.</p>
                    <p><strong>Description:</strong> {{factoryDescription}}</p>
                    <hr style="border: none; border-top: 1px solid #eee; margin: 20px 0;" />
                    <p style="font-size: 12px; color: #999; text-align: center;">KalaKrut Admin</p>
                </div>
            </div>
            `
        },
        {
            name: 'Smart Contract Deployed',
            type: 'SMART_CONTRACT_DEPLOYED',
            subject: 'New Smart Contract "{{contractName}}" Deployed',
            body: `
            <div style="font-family: Arial, sans-serif; color: #333; line-height: 1.6;">
                <div style="max-width: 600px; margin: 20px auto; padding: 20px; border: 1px solid #ddd; border-radius: 8px;">
                    <h1 style="color: #444; text-align: center;">Smart Contract Deployed</h1>
                    <p>A new smart contract, <strong>"{{contractName}}"</strong>, has been successfully deployed to the blockchain.</p>
                    <p><strong>Address:</strong> {{contractAddress}}</p>
                    <p><strong>Version:</strong> {{contractVersion}}</p>
                    <p><strong>Based on Factory:</strong> {{factoryName}}</p>
                    <hr style="border: none; border-top: 1px solid #eee; margin: 20px 0;" />
                    <p style="font-size: 12px; color: #999; text-align: center;">KalaKrut Admin</p>
                </div>
            </div>
            `
        },
        {
            name: 'Marketplace Item Submitted',
            type: 'MARKETPLACE_ITEM_SUBMITTED',
            subject: 'Your Item "{{itemName}}" has been Submitted for Review',
            body: `
            <div style="font-family: Arial, sans-serif; color: #333; line-height: 1.6;">
                <div style="max-width: 600px; margin: 20px auto; padding: 20px; border: 1px solid #ddd; border-radius: 8px;">
                    <h1 style="color: #444; text-align: center;">Item Submitted for Review</h1>
                    <p>Hello {{sellerName}},</p>
                    <p>Thank you for submitting your item, <strong>"{{itemName}}"</strong>, to the KalaKrut Marketplace. Our team will review it shortly.</p>
                    <p>You will be notified once the review is complete.</p>
                    <hr style="border: none; border-top: 1px solid #eee; margin: 20px 0;" />
                    <p style="font-size: 12px; color: #999; text-align: center;">KalaKrut Team</p>
                </div>
            </div>
            `
        },
        {
            name: 'Marketplace Item Awaiting Approval',
            type: 'MARKETPLACE_ITEM_FOR_APPROVAL',
            subject: 'New Marketplace Item "{{itemName}}" Awaiting Approval',
            body: `
            <div style="font-family: Arial, sans-serif; color: #333; line-height: 1.6;">
                <div style="max-width: 600px; margin: 20px auto; padding: 20px; border: 1px solid #ddd; border-radius: 8px;">
                    <h1 style="color: #444; text-align: center;">New Item for Approval</h1>
                    <p>Hello Admin,</p>
                    <p>A new item, <strong>"{{itemName}}"</strong>, has been submitted by {{sellerName}} and is awaiting your approval.</p>
                    <p>Please review the item and take action from the admin dashboard.</p>
                    <p><strong>Item Link:</strong> <a href="{{itemLink}}">Review Item</a></p>
                    <hr style="border: none; border-top: 1px solid #eee; margin: 20px 0;" />
                    <p style="font-size: 12px; color: #999; text-align: center;">KalaKrut Marketplace</p>
                </div>
            </div>
            `
        },
        {
            name: 'Marketplace Item Approved',
            type: 'MARKETPLACE_ITEM_APPROVED',
            subject: 'Congratulations! Your Item "{{itemName}}" is Now Live',
            body: `
            <div style="font-family: Arial, sans-serif; color: #333; line-height: 1.6;">
                <div style="max-width: 600px; margin: 20px auto; padding: 20px; border: 1px solid #ddd; border-radius: 8px;">
                    <h1 style="color: #444; text-align: center;">Item Approved!</h1>
                    <p>Hello {{sellerName}},</p>
                    <p>Great news! Your item, <strong>"{{itemName}}"</strong>, has been approved and is now live on the KalaKrut Marketplace.</p>
                    <p><strong>Listing Link:</strong> <a href="{{itemLink}}">View Your Listing</a></p>
                    <hr style="border: none; border-top: 1px solid #eee; margin: 20px 0;" />
                    <p style="font-size: 12px; color: #999; text-align: center;">KalaKrut Team</p>
                </div>
            </div>
            `
        },
        {
            name: 'Marketplace Item Rejected',
            type: 'MARKETPLACE_ITEM_REJECTED',
            subject: 'Update on Your Marketplace Item "{{itemName}}"',
            body: `
            <div style="font-family: Arial, sans-serif; color: #333; line-height: 1.6;">
                <div style="max-width: 600px; margin: 20px auto; padding: 20px; border: 1px solid #ddd; border-radius: 8px;">
                    <h1 style="color: #d9534f; text-align: center;">Item Submission Update</h1>
                    <p>Hello {{sellerName}},</p>
                    <p>Thank you for your submission. After careful review, we have decided not to approve your item, <strong>"{{itemName}}"</strong>, at this time.</p>
                    <p><strong>Reason:</strong> {{rejectionReason}}</p>
                    <p>Please review our guidelines and feel free to submit again.</p>
                    <hr style="border: none; border-top: 1px solid #eee; margin: 20px 0;" />
                    <p style="font-size: 12px; color: #999; text-align: center;">KalaKrut Team</p>
                </div>
            </div>
            `
        },
        {
            name: 'Marketplace Purchase Confirmation (Buyer)',
            type: 'MARKETPLACE_PURCHASE_BUYER',
            subject: 'Your purchase of {{itemName}} is complete!',
            body: `
             <div style="font-family: Arial, sans-serif; color: #333; line-height: 1.6;">
                 <div style="max-width: 600px; margin: 20px auto; padding: 20px; border: 1px solid #ddd; border-radius: 8px;">
                     <h1 style="color: #444; text-align: center;">Purchase Complete!</h1>
                     <p>Hello {{buyerName}},</p>
                     <p>Congratulations! You have successfully purchased <strong>{{itemName}}</strong> for <strong>{{itemPrice}}</strong>.</p>
                     <p>The seller, <strong>{{sellerName}}</strong> ({{sellerEmail}}), has been notified and will be in touch with you shortly regarding the next steps.</p>
                     <p>You can view your order details in your account dashboard.</p>
                     <p>Thank you for using our marketplace.</p>
                     <hr style="border: none; border-top: 1px solid #eee; margin: 20px 0;" />
                     <p style="font-size: 12px; color: #999; text-align: center;">KalaKrut Team</p>
                 </div>
             </div>
            `
        },
        {
            name: 'Marketplace Item Sold (Seller)',
            type: 'MARKETPLACE_SALE_SELLER',
            subject: 'You have sold your item: {{itemName}}!',
            body: `
             <div style="font-family: Arial, sans-serif; color: #333; line-height: 1.6;">
                 <div style="max-width: 600px; margin: 20px auto; padding: 20px; border: 1px solid #ddd; border-radius: 8px;">
                     <h1 style="color: #444; text-align: center;">Item Sold!</h1>
                     <p>Hello {{sellerName}},</p>
                     <p>Great news! Your item, <strong>{{itemName}}</strong>, has been sold for <strong>{{itemPrice}}</strong>.</p>
                     <p>The buyer, <strong>{{buyerName}}</strong> ({{buyerEmail}}), has completed the payment.</p>
                     <p>Please get in touch with the buyer as soon as possible to arrange for delivery or fulfillment.</p>
                     <hr style="border: none; border-top: 1px solid #eee; margin: 20px 0;" />
                     <p style="font-size: 12px; color: #999; text-align: center;">KalaKrut Team</p>
                 </div>
             </div>
            `
        }
    ];

    for (const template of templates) {
        await prisma.emailTemplate.upsert({
            where: { type: template.type },
            update: {
                name: template.name,
                subject: template.subject,
                body: template.body,
            },
            create: {
                name: template.name,
                type: template.type,
                subject: template.subject,
                body: template.body,
            },
        });
        console.log(`Upserted template: ${template.name}`);
    }

    // Create a test user
    console.log("Creating a test user...");
    const adminUser = await prisma.user.upsert({
        where: { email: 'kalakrutconceptminers@gmail.com' },
        update: {
          avatar: 'https://i.pravatar.cc/50?u=seller4'
        },
        create: {
            email: 'kalakrutconceptminers@gmail.com',
            name: 'KalaKrut Concept Miners',
            status: 'ACTIVE',
            role: 'ADMIN',
            avatar: 'https://i.pravatar.cc/50?u=seller4'
        },
    });
    console.log("Test user created.");

    const marketplaceItems = [
      {
        id: 'clg1x1fma0000wucg3j3q7b1z',
        title: 'Cyberpunk Guitar (Limited Ed.)',
        description: 'A one-of-a-kind, custom-built guitar with neon inlays and a built-in pre-amp. Only 10 were ever made.',
        price: 800,
        currency: 'USDC',
        type: 'Instrument',
        image: 'https://placehold.co/800x600/1e1e1e/ffffff/png?text=Cyberpunk+Guitar',
        status: MarketplaceItemStatus.APPROVED,
        quantity: 1,
        condition: 'New',
        isAuction: false,
      },
      {
        id: 'clg1x2h9d0001wucg3j3q7b2a',
        title: 'KalaKrut Founders NFT #42',
        description: 'A rare NFT from the genesis collection. Holder benefits include governance rights and a share of platform fees.',
        price: 10,
        currency: 'ETH',
        type: 'NFT',
        image: 'https://placehold.co/800x600/1e1e1e/ffffff/png?text=Founders+NFT+%2342',
        status: MarketplaceItemStatus.APPROVED,
        quantity: 1,
        condition: 'Digital',
        isAuction: true,
      },
      {
        id: 'clg1x3k2c0002wucg3j3q7b3b',
        title: 'Signed "Chromatic Dreams" Vinyl',
        description: 'Limited edition vinyl record of the album "Chromatic Dreams" by The Virtualists, signed by the full band.',
        price: 95,
        currency: 'USD',
        type: 'Physical Art',
        image: 'https://placehold.co/800x600/1e1e1e/ffffff/png?text=Signed+Vinyl',
        status: MarketplaceItemStatus.APPROVED,
        quantity: 25,
        condition: 'New',
        isAuction: false,
      },
      {
        id: 'clg1x4m5d0003wucg3j3q7b4c',
        title: 'Backstage Pass: SYNTHETICA Live',
        description: 'Exclusive backstage pass for the SYNTHETICA concert. Meet the artists and get a behind-the-scenes look.',
        price: 1.2,
        currency: 'ETH',
        type: 'Ticket',
        image: 'https://placehold.co/800x600/1e1e1e/ffffff/png?text=Backstage+Pass',
        status: MarketplaceItemStatus.SOLD,
        quantity: 0,
        condition: 'Digital',
        isAuction: false,
      },
    ];

    console.log('Seeding marketplace items...');
    for (const item of marketplaceItems) {
      await prisma.marketplaceItem.upsert({
        where: { id: item.id },
        update: {
            ...item,
            sellerId: adminUser.id,
        },
        create: {
            ...item,
            sellerId: adminUser.id,
        },
      });
      console.log(`Upserted item: ${item.title}`);
    }

    console.log('Seeding process finished.');
}

main()
    .catch((e) => {
        console.error('An error occurred during seeding:', e);
        process.exit(1);
    })
    .finally(async () => {
        await prisma.$disconnect();
    });
