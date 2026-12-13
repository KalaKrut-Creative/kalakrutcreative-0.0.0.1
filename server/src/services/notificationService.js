const { sendTemplatedEmail } = require('../utils/email');
const { getPrisma } = require('../db.js'); // Added for DB access
const crypto = require('crypto'); // Added for token generation

const prisma = getPrisma();

/**
 * A centralized service for sending all transactional emails.
 */
const notificationService = {

    // --- GENERIC NOTIFICATION ---
    async sendNotification(userId, message, type = 'info') {
        try {
            const user = await prisma.user.findUnique({ where: { id: userId } });
            if (!user) {
                console.error(`[Generic Notification] User not found for ID: ${userId}`);
                return;
            }

            // Using a new, very generic email template 'GENERIC_NOTIFICATION'
            return sendTemplatedEmail(user.email, 'GENERIC_NOTIFICATION', {
                name: user.name,
                message: message,
            }, user.id);

        } catch (error) {
            console.error(`[Generic Notification] Failed to send notification to user ${userId}:`, error);
        }
    },

    // --- Account Management ---

    // RETAINED for new user activation/welcome emails as per user instruction.
    sendWelcomeEmail(user, setPasswordLink) {
        return sendTemplatedEmail(user.email, 'ACCOUNT_ACTIVATION', {
            name: user.name,
            role: String(user.role || '').toLowerCase().replace(/_/g, ' '),
            link: setPasswordLink,
        }, user.id);
    },

    sendDenialEmail(joinRequest) {
        return sendTemplatedEmail(joinRequest.email, 'JOIN_REQUEST_DENIED', {
            name: joinRequest.name,
        });
    },

    /*
    // DEACTIVATED as per user request. New flow handles password changes in-app.
    sendPasswordResetEmail(user, resetLink) {
        return sendTemplatedEmail(user.email, 'PASSWORD_RESET', {
            name: user.name,
            resetLink,
        }, user.id);
    },
    */

    async retryEmail(logId) {
        console.log(`[Retry] Attempting to retry email for log ID: ${logId}`);
        const originalLog = await prisma.emailLog.findUnique({
            where: { id: logId },
        });

        if (!originalLog) {
            console.error(`[Retry Failed] EmailLog with ID: ${logId} not found.`);
            return { success: false, error: 'Email log not found.' };
        }

        // RETAINED because it's linked to the welcome/activation email.
        if (originalLog.emailType === 'ACCOUNT_ACTIVATION') {
            console.log(`[Retry] Detected special case: ACCOUNT_ACTIVATION for ${originalLog.recipient}`);
            const user = await prisma.user.findUnique({ where: { email: originalLog.recipient } });
            if (!user) {
                console.error(`[Retry Failed] User ${originalLog.recipient} not found for welcome email retry.`);
                return { success: false, error: 'Original user not found.' };
            }

            const token = crypto.randomBytes(32).toString('hex');
            const hashedToken = crypto.createHash('sha256').update(token).digest('hex');
            const expiration = new Date();
            expiration.setHours(expiration.getHours() + 24);

            await prisma.passwordResetToken.create({
                data: {
                    identifier: user.email,
                    token: hashedToken,
                    expires: expiration,
                },
            });
            console.log(`[Retry] Created new password reset token for ${user.email}`);

            const setPasswordLink = `${process.env.FRONTEND_URL}/auth/set-password?token=${token}&email=${encodeURIComponent(user.email)}`;
            
            return this.sendWelcomeEmail(user, setPasswordLink);
        }

        console.log(`[Retry] Processing generic retry for email type: ${originalLog.emailType}`);
        
        const recipient = originalLog.recipient;
        const emailType = originalLog.emailType;
        const templateData = originalLog.templateData || {};
        const userId = originalLog.userId;

        const result = await sendTemplatedEmail(recipient, emailType, templateData, userId);

        return result;
    },

    // --- Proposals ---

    sendProposalSubmissionConfirmation(user, proposal) {
        return sendTemplatedEmail(user.email, 'PROPOSAL_SUBMISSION', {
            name: user.name,
            proposalTitle: proposal.eventName,
            proposalLink: `${process.env.FRONTEND_URL}/proposals/${proposal.id}`,
        }, user.id);
    },

    sendProposalApproved(user, proposal) {
        return sendTemplatedEmail(user.email, 'PROPOSAL_APPROVED', {
            name: user.name,
            proposalTitle: proposal.title,
            proposalLink: `${process.env.FRONTEND_URL}/proposals/${proposal.id}`,
        }, user.id);
    },

    sendProposalRejected(user, proposal) {
        return sendTemplatedEmail(user.email, 'PROPOSAL_REJECTED', {
            name: user.name,
            proposalTitle: proposal.title,
            proposalLink: `${process.env.FRONTEND_URL}/proposals/${proposal.id}`,
        }, user.id);
    },

    // --- ADDITIVE & SURGICAL FIX: NEW COLLAB PROPOSAL WORKFLOW NOTIFICATIONS ---

    async sendAdminNewProposalAlert(proposal) {
        const admin = await prisma.user.findUnique({ where: { email: 'bhoominpandya@gmail.com' } });
        if (!admin) {
            console.error('CRITICAL: Admin user bhoominpandya@gmail.com not found for new proposal alert.');
            // Fallback to environment variable or default, but log this critical failure.
            const fallbackEmail = process.env.ADMIN_EMAIL || 'admin@kalakrut.com';
            return sendTemplatedEmail(fallbackEmail, 'ADMIN_NEW_PROPOSAL_ALERT', {
                proposalTitle: proposal.eventName,
                proposerName: proposal.proposer.name,
                proposalLink: `${process.env.FRONTEND_URL}/proposals/${proposal.id}`,
            });
        }
        return sendTemplatedEmail(admin.email, 'ADMIN_NEW_PROPOSAL_ALERT', {
            proposalTitle: proposal.eventName,
            proposerName: proposal.proposer.name,
            proposalLink: `${process.env.FRONTEND_URL}/proposals/${proposal.id}`,
        }, admin.id);
    },

    sendProposalReadyForReview(recipient, proposer, proposal) {
        return sendTemplatedEmail(recipient.email, 'PROPOSAL_READY_FOR_REVIEW', {
            recipientName: recipient.name,
            proposerName: proposer.name,
            proposalTitle: proposal.eventName,
            proposalLink: `${process.env.FRONTEND_URL}/proposals/${proposal.id}`,
        }, recipient.id);
    },

    sendProposalUpdateNotification(recipient, proposer, proposal) {
        return sendTemplatedEmail(recipient.email, 'PROPOSAL_UPDATED_BY_PROPOSER', {
            recipientName: recipient.name,
            proposerName: proposer.name,
            proposalTitle: proposal.eventName,
            proposalLink: `${process.env.FRONTEND_URL}/proposals/${proposal.id}`,
        }, recipient.id);
    },

    sendProposalAcceptedByRecipient(proposer, recipient, proposal) {
        return sendTemplatedEmail(proposer.email, 'PROPOSAL_ACCEPTED_BY_RECIPIENT', {
            proposerName: proposer.name,
            recipientName: recipient.name,
            proposalTitle: proposal.eventName,
            proposalLink: `${process.env.FRONTEND_URL}/proposals/${proposal.id}`,
        }, proposer.id);
    },

    sendProposalRejectedByRecipient(proposer, recipient, proposal) {
        return sendTemplatedEmail(proposer.email, 'PROPOSAL_REJECTED_BY_RECIPIENT', {
            proposerName: proposer.name,
            recipientName: recipient.name,
            proposalTitle: proposal.eventName,
        }, proposer.id);
    },

    sendEscrowFunded(recipient, proposer, proposal) {
        return sendTemplatedEmail(recipient.email, 'ESCROW_FUNDED', {
            recipientName: recipient.name,
            proposerName: proposer.name,
            proposalTitle: proposal.eventName,
            amount: proposal.escrow.amount.toString(),
        }, recipient.id);
    },

    sendWorkSubmitted(proposer, recipient, proposal) {
        return sendTemplatedEmail(proposer.email, 'WORK_SUBMITTED', {
            proposerName: proposer.name,
            recipientName: recipient.name,
            proposalTitle: proposal.eventName,
            proposalLink: `${process.env.FRONTEND_URL}/proposals/${proposal.id}`,
        }, proposer.id);
    },

    sendPaymentReleased(recipient, proposer, proposal) {
        return sendTemplatedEmail(recipient.email, 'PAYMENT_RELEASED', {
            recipientName: recipient.name,
            proposerName: proposer.name,
            proposalTitle: proposal.eventName,
            amount: proposal.escrow.amount.toString(),
        }, recipient.id);
    },

    // --- Urgent Bookings ---

    sendUrgentBookingSubmitted(requester, recipient) {
        return sendTemplatedEmail(requester.email, 'URGENT_BOOKING_SUBMITTED', {
            requesterName: requester.name,
            recipientName: recipient.name,
        }, requester.id);
    },

    sendUrgentBookingRequestReceived(recipient, requester, booking) {
        return sendTemplatedEmail(recipient.email, 'URGENT_BOOKING_REQUEST_RECEIVED', {
            recipientName: recipient.name,
            requesterName: requester.name,
            bookingLink: `${process.env.FRONTEND_URL}/bookings/${booking.id}`,
        }, recipient.id);
    },

    sendUrgentBookingApproved(requester, booking) {
        return sendTemplatedEmail(requester.email, 'URGENT_BOOKING_APPROVED', {
            requesterName: requester.name,
            artistName: booking.artistName,
            eventName: booking.eventName,
            bookingLink: `${process.env.FRONTEND_URL}/bookings/${booking.id}`,
        }, requester.id);
    },

    sendUrgentBookingRejected(requester, booking) {
        return sendTemplatedEmail(requester.email, 'URGENT_BOOKING_REJECTED', {
            requesterName: requester.name,
            artistName: booking.artistName,
            eventName: booking.eventName,
            bookingLink: `${process.env.FRONTEND_URL}/bookings/${booking.id}`,
        }, requester.id);
    },

    sendUrgentBookingWorkSubmitted(proposer, recipient, booking) {
        return sendTemplatedEmail(proposer.email, 'URGENT_BOOKING_WORK_SUBMITTED', {
            proposerName: proposer.name,
            recipientName: recipient.name,
            eventName: booking.eventName,
            bookingLink: `${process.env.FRONTEND_URL}/bookings/${booking.id}`,
        }, proposer.id);
    },
    
    sendUrgentBookingCompleted(recipient, proposer, booking) {
        const amountPaid = (booking.budget * 0.95).toFixed(2); // 5% fee
        return sendTemplatedEmail(recipient.email, 'URGENT_BOOKING_COMPLETED', {
            recipientName: recipient.name,
            proposerName: proposer.name,
            eventName: booking.eventName,
            amount: amountPaid,
        }, recipient.id);
    },

    // --- DAO Proposals ---

    sendDaoProposalSubmitted(user, proposal) {
        return sendTemplatedEmail(user.email, 'DAO_PROPOSAL_SUBMITTED', {
            proposerName: user.name,
            proposalTitle: proposal.title,
            proposalLink: `${process.env.FRONTEND_URL}/dao/proposals/${proposal.id}`,
        }, user.id);
    },

    sendDaoProposalResult(user, proposal) {
        return sendTemplatedEmail(user.email, 'DAO_PROPOSAL_RESULT', {
            status: proposal.status,
            proposalTitle: proposal.title,
            proposalLink: `${process.env.FRONTEND_URL}/dao/proposals/${proposal.id}`,
        }, user.id);
    },

    // --- Subscriptions & Payments ---

    sendLeadGeniusAiSubscriptionSuccess(user, details) {
        return sendTemplatedEmail(user.email, 'LEADGENIUSAI_SUBSCRIPTION_SUCCESS', {
            name: user.name,
            transactionId: details.transactionId,
            nextBillingDate: details.nextBillingDate,
        }, user.id);
    },

    sendRosterSubscriptionSuccess(user, details) {
        return sendTemplatedEmail(user.email, 'ROSTER_SUBSCRIPTION_SUCCESS', {
            name: user.name,
            transactionId: details.transactionId,
            nextBillingDate: details.nextBillingDate,
        }, user.id);
    },

    sendDaoMembershipSuccess(user, details) {
        return sendTemplatedEmail(user.email, 'DAO_MEMBERSHIP_SUCCESS', {
            name: user.name,
            transactionId: details.transactionId,
            nextBillingDate: details.nextBillingDate,
        }, user.id);
    },

    sendPaypalPaymentSuccess(user, paymentDetails) {
        return sendTemplatedEmail(user.email, 'PAYPAL_PAYMENT_SUCCESS', {
            name: user.name,
            itemDescription: paymentDetails.itemDescription,
            amount: paymentDetails.amount,
            paypalOrderId: paymentDetails.paypalOrderId,
        }, user.id);
    },

    sendWalletTransactionConfirmed(user, txDetails) {
        return sendTemplatedEmail(user.email, 'WALLET_TRANSACTION_CONFIRMED', {
            name: user.name,
            transactionType: txDetails.type,
            transactionHash: txDetails.hash,
            explorerLink: `${process.env.BLOCKCHAIN_EXPLORER_URL}/tx/${txDetails.hash}`,
        }, user.id);
    },

    // --- Marketplace Listing Notifications ---

    sendMarketplaceItemSubmitted(seller, item) {
        return sendTemplatedEmail(seller.email, 'MARKETPLACE_ITEM_SUBMITTED', {
            sellerName: seller.name,
            itemName: item.title,
        }, seller.id);
    },

    sendMarketplaceItemForApproval(admin, seller, item) {
        return sendTemplatedEmail(admin.email, 'MARKETPLACE_ITEM_FOR_APPROVAL', {
            sellerName: seller.name,
            itemName: item.title,
            itemLink: `${process.env.FRONTEND_URL}/admin/marketplace/${item.id}`,
        }, admin.id);
    },

    sendMarketplaceItemApproved(seller, item) {
        return sendTemplatedEmail(seller.email, 'MARKETPLACE_ITEM_APPROVED', {
            sellerName: seller.name,
            itemName: item.title,
            itemLink: `${process.env.FRONTEND_URL}/marketplace/${item.id}`,
        }, seller.id);
    },

    sendMarketplaceItemRejected(seller, item, rejectionReason) {
        return sendTemplatedEmail(seller.email, 'MARKETPLACE_ITEM_REJECTED', {
            sellerName: seller.name,
            itemName: item.title,
            rejectionReason: rejectionReason,
        }, seller.id);
    },

    // --- Marketplace Purchase Notifications (NEW) ---

    sendMarketplacePurchaseToBuyer(buyer, seller, order) {
        return sendTemplatedEmail(buyer.email, 'MARKETPLACE_PURCHASE_BUYER', {
            buyerName: buyer.name,
            itemName: order.item.title, // DEFINITIVE FIX: Corrected syntax error from 'order.item..title'
            itemPrice: `${order.priceAtPurchase} ${order.item.currency}`,
            sellerName: seller.name,
            sellerEmail: seller.email,
        }, buyer.id);
    },

    sendMarketplaceSaleToSeller(seller, buyer, order) {
        return sendTemplatedEmail(seller.email, 'MARKETPLACE_SALE_SELLER', {
            sellerName: seller.name,
            itemName: order.item.title,
            itemPrice: `${order.priceAtPurchase} ${order.item.currency}`,
            buyerName: buyer.name,
            buyerEmail: buyer.email,
        }, seller.id);
    },

    // --- Other Notifications ---

    sendEventCreated(user, event) {
        return sendTemplatedEmail(user.email, 'EVENT_CREATED', {
            userName: user.name,
            eventName: event.name,
            eventLink: `${process.env.FRONTEND_URL}/events/${event.id}`,
        }, user.id);
    },

    sendEventTicketPurchased(buyer, ticket, event) {
        return sendTemplatedEmail(buyer.email, 'EVENT_TICKET_PURCHASED', {
            userName: buyer.name,
            eventName: event.name,
            ticketId: ticket.id,
            eventLink: `${process.env.FRONTEND_URL}/events/${event.id}`,
        }, buyer.id);
    },

    sendEventTicketSold(organizer, buyer, event) {
        return sendTemplatedEmail(organizer.email, 'EVENT_TICKET_SOLD', {
            organizerName: organizer.name,
            buyerName: buyer.name,
            eventName: event.name,
        }, organizer.id);
    },

    sendNftMinted(user, nft) {
        return sendTemplatedEmail(user.email, 'NFT_MINTED', {
            userName: user.name,
            nftName: nft.name,
            transactionHash: nft.txHash,
            transactionLink: `${process.env.BLOCKCHAIN_EXPLORER_URL}/tx/${nft.txHash}`,
        }, user.id);
    },

    sendNftTransfer(recipient, sender, nft) {
        return sendTemplatedEmail(recipient.email, 'NFT_TRANSFER', {
            userName: recipient.name,
            senderName: sender.name,
            nftName: nft.name,
            transactionHash: nft.txHash,
            transactionLink: `${process.env.BLOCKCHAIN_EXPLORER_URL}/tx/${nft.txHash}`,
        }, recipient.id);
    },

    sendContractFactoryCreated(admin, factory) {
        return sendTemplatedEmail(admin.email, 'CONTRACT_FACTORY_CREATED', {
            factoryName: factory.name,
            factoryDescription: factory.description,
        }, admin.id);
    },

    sendSmartContractDeployed(admin, contract, factory) {
        return sendTemplatedEmail(admin.email, 'SMART_CONTRACT_DEPLOYED', {
            contractName: contract.name,
            contractAddress: contract.address,
            contractVersion: contract.version,
            factoryName: factory.name,
        }, admin.id);
    },
};

module.exports = notificationService;
