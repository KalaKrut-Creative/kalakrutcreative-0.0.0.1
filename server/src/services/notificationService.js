const { sendTemplatedEmail } = require('../utils/email');

/**
 * A centralized service for sending all transactional emails.
 * Each function is a lightweight wrapper around the sendTemplatedEmail utility,
 * ensuring that all emails are sent and logged consistently.
 */
const notificationService = {

    // --- Account Management ---

    sendWelcomeEmail(user, setPasswordLink) {
        return sendTemplatedEmail(user.email, 'ACCOUNT_ACTIVATION', {
            name: user.name,
            role: String(user.role || '').toLowerCase().replace(/_/g, ' '),
            link: setPasswordLink,
        });
    },

    sendDenialEmail(joinRequest) {
        return sendTemplatedEmail(joinRequest.email, 'JOIN_REQUEST_DENIED', {
            name: joinRequest.name,
        });
    },

    sendPasswordResetEmail(user, resetLink) {
        return sendTemplatedEmail(user.email, 'PASSWORD_RESET', {
            name: user.name,
            resetLink,
        });
    },

    // --- Proposals ---

    sendProposalSubmissionConfirmation(user, proposal) {
        return sendTemplatedEmail(user.email, 'PROPOSAL_SUBMISSION', {
            name: user.name,
            proposalTitle: proposal.title,
            proposalLink: `${process.env.FRONTEND_URL}/proposals/${proposal.id}`,
        });
    },

    sendProposalApproved(user, proposal) {
        return sendTemplatedEmail(user.email, 'PROPOSAL_APPROVED', {
            name: user.name,
            proposalTitle: proposal.title,
            proposalLink: `${process.env.FRONTEND_URL}/proposals/${proposal.id}`,
        });
    },

    sendProposalRejected(user, proposal) {
        return sendTemplatedEmail(user.email, 'PROPOSAL_REJECTED', {
            name: user.name,
            proposalTitle: proposal.title,
            proposalLink: `${process.env.FRONTEND_URL}/proposals/${proposal.id}`,
        });
    },

    // --- Bookings ---

    sendUrgentBookingSubmitted(requester, artist) {
        return sendTemplatedEmail(requester.email, 'URGENT_BOOKING_SUBMITTED', {
            requesterName: requester.name,
            artistName: artist.name,
        });
    },

    sendUrgentBookingRequestReceived(artist, requester, booking) {
        return sendTemplatedEmail(artist.email, 'URGENT_BOOKING_REQUEST_RECEIVED', {
            artistName: artist.name,
            requesterName: requester.name,
            bookingLink: `${process.env.FRONTEND_URL}/bookings/${booking.id}`,
        });
    },

    sendUrgentBookingApproved(requester, booking) {
        return sendTemplatedEmail(requester.email, 'URGENT_BOOKING_APPROVED', {
            requesterName: requester.name,
            artistName: booking.artistName,
            eventName: booking.eventType,
            bookingLink: `${process.env.FRONTEND_URL}/bookings/${booking.id}`,
        });
    },

    sendUrgentBookingRejected(requester, booking) {
        return sendTemplatedEmail(requester.email, 'URGENT_BOOKING_REJECTED', {
            requesterName: requester.name,
            artistName: booking.artistName,
            eventName: booking.eventType,
            bookingLink: `${process.env.FRONTEND_URL}/bookings/${booking.id}`,
        });
    },

    // --- DAO ---

    sendDaoProposalSubmitted(user, proposal) {
        return sendTemplatedEmail(user.email, 'DAO_PROPOSAL_SUBMITTED', {
            proposerName: user.name,
            proposalTitle: proposal.title,
            proposalLink: `${process.env.FRONTEND_URL}/dao/proposals/${proposal.id}`,
        });
    },

    sendDaoProposalResult(user, proposal) {
        return sendTemplatedEmail(user.email, 'DAO_PROPOSAL_RESULT', {
            status: proposal.status, // e.g., 'EXECUTED', 'DEFEATED'
            proposalTitle: proposal.title,
            proposalLink: `${process.env.FRONTEND_URL}/dao/proposals/${proposal.id}`,
        });
    },

    // --- Subscriptions & Payments ---

    sendLeadGeniusAiSubscriptionSuccess(user, details) {
        return sendTemplatedEmail(user.email, 'LEADGENIUSAI_SUBSCRIPTION_SUCCESS', {
            name: user.name,
            transactionId: details.transactionId,
            nextBillingDate: details.nextBillingDate,
        });
    },

    sendRosterSubscriptionSuccess(user, details) {
        return sendTemplatedEmail(user.email, 'ROSTER_SUBSCRIPTION_SUCCESS', {
            name: user.name,
            transactionId: details.transactionId,
            nextBillingDate: details.nextBillingDate,
        });
    },

    sendDaoMembershipSuccess(user, details) {
        return sendTemplatedEmail(user.email, 'DAO_MEMBERSHIP_SUCCESS', {
            name: user.name,
            transactionId: details.transactionId,
            nextBillingDate: details.nextBillingDate,
        });
    },

    sendPaypalPaymentSuccess(user, paymentDetails) {
        return sendTemplatedEmail(user.email, 'PAYPAL_PAYMENT_SUCCESS', {
            name: user.name,
            itemDescription: paymentDetails.itemDescription,
            amount: paymentDetails.amount,
            paypalOrderId: paymentDetails.paypalOrderId,
        });
    },

    sendWalletTransactionConfirmed(user, txDetails) {
        return sendTemplatedEmail(user.email, 'WALLET_TRANSACTION_CONFIRMED', {
            name: user.name,
            transactionType: txDetails.type,
            transactionHash: txDetails.hash,
            explorerLink: `${process.env.BLOCKCHAIN_EXPLORER_URL}/tx/${txDetails.hash}`,
        });
    },

    // --- Marketplace ---

    sendMarketplaceItemSubmitted(seller, item) {
        return sendTemplatedEmail(seller.email, 'MARKETPLACE_ITEM_SUBMITTED', {
            sellerName: seller.name,
            itemName: item.title,
        });
    },

    sendMarketplaceItemForApproval(admin, seller, item) {
        return sendTemplatedEmail(admin.email, 'MARKETPLACE_ITEM_FOR_APPROVAL', {
            sellerName: seller.name,
            itemName: item.title,
            itemLink: `${process.env.FRONTEND_URL}/admin/marketplace/${item.id}`,
        });
    },

    sendMarketplaceItemApproved(seller, item) {
        return sendTemplatedEmail(seller.email, 'MARKETPLACE_ITEM_APPROVED', {
            sellerName: seller.name,
            itemName: item.title,
            itemLink: `${process.env.FRONTEND_URL}/marketplace/${item.id}`,
        });
    },

    sendMarketplaceItemRejected(seller, item, rejectionReason) {
        return sendTemplatedEmail(seller.email, 'MARKETPLACE_ITEM_REJECTED', {
            sellerName: seller.name,
            itemName: item.title,
            rejectionReason: rejectionReason,
        });
    },

    // --- Events & Tickets ---

    sendEventCreated(user, event) {
        return sendTemplatedEmail(user.email, 'EVENT_CREATED', {
            userName: user.name,
            eventName: event.name,
            eventLink: `${process.env.FRONTEND_URL}/events/${event.id}`,
        });
    },

    sendEventTicketPurchased(buyer, ticket, event) {
        return sendTemplatedEmail(buyer.email, 'EVENT_TICKET_PURCHASED', {
            userName: buyer.name,
            eventName: event.name,
            ticketId: ticket.id,
            eventLink: `${process.env.FRONTEND_URL}/events/${event.id}`,
        });
    },

    sendEventTicketSold(organizer, buyer, event) {
        return sendTemplatedEmail(organizer.email, 'EVENT_TICKET_SOLD', {
            organizerName: organizer.name,
            buyerName: buyer.name,
            eventName: event.name,
        });
    },

    // --- NFTs ---

    sendNftMinted(user, nft) {
        return sendTemplated.Email(user.email, 'NFT_MINTED', {
            userName: user.name,
            nftName: nft.name,
            transactionHash: nft.txHash,
            transactionLink: `${process.env.BLOCKCHAIN_EXPLORER_URL}/tx/${nft.txHash}`,
        });
    },

    sendNftTransfer(recipient, sender, nft) {
        return sendTemplatedEmail(recipient.email, 'NFT_TRANSFER', {
            userName: recipient.name,
            senderName: sender.name,
            nftName: nft.name,
            transactionHash: nft.txHash,
            transactionLink: `${process.env.BLOCKCHAIN_EXPLORER_URL}/tx/${nft.txHash}`,
        });
    },

    // --- Smart Contracts ---

    sendContractFactoryCreated(admin, factory) {
        return sendTemplatedEmail(admin.email, 'CONTRACT_FACTORY_CREATED', {
            factoryName: factory.name,
            factoryDescription: factory.description,
        });
    },

    sendSmartContractDeployed(admin, contract, factory) {
        return sendTemplatedEmail(admin.email, 'SMART_CONTRACT_DEPLOYED', {
            contractName: contract.name,
            contractAddress: contract.address,
            contractVersion: contract.version,
            factoryName: factory.name,
        });
    },

};

module.exports = notificationService;
