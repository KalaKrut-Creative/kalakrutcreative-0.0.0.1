const { sendTemplatedEmail } = require('../utils/email');

/**
 * A centralized service for sending all transactional emails.
 * Each function is a lightweight wrapper around the sendTemplatedEmail utility,
 * ensuring that all emails are sent and logged consistently.
 */
const notificationService = {

    // --- Account Management ---

    sendWelcomeEmail(user, setPasswordLink) {
        return sendTemplatedEmail('ACCOUNT_ACTIVATION', user.email, {
            name: user.name,
            role: String(user.role || '').toLowerCase().replace(/_/g, ' '),
            link: setPasswordLink,
        });
    },

    sendDenialEmail(joinRequest) {
        return sendTemplatedEmail('JOIN_REQUEST_DENIED', joinRequest.email, {
            name: joinRequest.name,
        });
    },

    sendPasswordResetEmail(user, resetLink) {
        return sendTemplatedEmail('PASSWORD_RESET', user.email, {
            name: user.name,
            resetLink,
        });
    },

    // --- Proposals ---

    sendProposalSubmissionConfirmation(user, proposal) {
        return sendTemplatedEmail('PROPOSAL_SUBMISSION', user.email, {
            name: user.name,
            proposalTitle: proposal.title,
            proposalLink: `${process.env.FRONTEND_URL}/proposals/${proposal.id}`,
        });
    },

    sendProposalApproved(user, proposal) {
        return sendTemplatedEmail('PROPOSAL_APPROVED', user.email, {
            name: user.name,
            proposalTitle: proposal.title,
            proposalLink: `${process.env.FRONTEND_URL}/proposals/${proposal.id}`,
        });
    },

    sendProposalRejected(user, proposal) {
        return sendTemplatedEmail('PROPOSAL_REJECTED', user.email, {
            name: user.name,
            proposalTitle: proposal.title,
            proposalLink: `${process.env.FRONTEND_URL}/proposals/${proposal.id}`,
        });
    },

    // --- Bookings ---

    sendUrgentBookingSubmitted(requester, artist) {
        return sendTemplatedEmail('URGENT_BOOKING_SUBMITTED', requester.email, {
            requesterName: requester.name,
            artistName: artist.name,
        });
    },

    sendUrgentBookingRequestReceived(artist, requester, booking) {
        return sendTemplatedEmail('URGENT_BOOKING_REQUEST_RECEIVED', artist.email, {
            artistName: artist.name,
            requesterName: requester.name,
            bookingLink: `${process.env.FRONTEND_URL}/bookings/${booking.id}`,
        });
    },

    sendUrgentBookingApproved(requester, booking) {
        return sendTemplatedEmail('URGENT_BOOKING_APPROVED', requester.email, {
            requesterName: requester.name,
            artistName: booking.artistName,
            eventName: booking.eventType,
            bookingLink: `${process.env.FRONTEND_URL}/bookings/${booking.id}`,
        });
    },

    sendUrgentBookingRejected(requester, booking) {
        return sendTemplatedEmail('URGENT_BOOKING_REJECTED', requester.email, {
            requesterName: requester.name,
            artistName: booking.artistName,
            eventName: booking.eventType,
            bookingLink: `${process.env.FRONTEND_URL}/bookings/${booking.id}`,
        });
    },

    // --- DAO ---

    sendDaoProposalSubmitted(user, proposal) {
        return sendTemplatedEmail('DAO_PROPOSAL_SUBMITTED', user.email, {
            proposerName: user.name,
            proposalTitle: proposal.title,
            proposalLink: `${process.env.FRONTEND_URL}/dao/proposals/${proposal.id}`,
        });
    },

    sendDaoProposalResult(user, proposal) {
        return sendTemplatedEmail('DAO_PROPOSAL_RESULT', user.email, {
            status: proposal.status, // e.g., 'EXECUTED', 'DEFEATED'
            proposalTitle: proposal.title,
            proposalLink: `${process.env.FRONTEND_URL}/dao/proposals/${proposal.id}`,
        });
    },

    // --- Subscriptions & Payments ---

    sendLeadGeniusAiSubscriptionSuccess(user, details) {
        return sendTemplatedEmail('LEADGENIUSAI_SUBSCRIPTION_SUCCESS', user.email, {
            name: user.name,
            transactionId: details.transactionId,
            nextBillingDate: details.nextBillingDate,
        });
    },

    sendRosterSubscriptionSuccess(user, details) {
        return sendTemplatedEmail('ROSTER_SUBSCRIPTION_SUCCESS', user.email, {
            name: user.name,
            transactionId: details.transactionId,
            nextBillingDate: details.nextBillingDate,
        });
    },

    sendDaoMembershipSuccess(user, details) {
        return sendTemplatedEmail('DAO_MEMBERSHIP_SUCCESS', user.email, {
            name: user.name,
            transactionId: details.transactionId,
            nextBillingDate: details.nextBillingDate,
        });
    },

    sendPaypalPaymentSuccess(user, paymentDetails) {
        return sendTemplatedEmail('PAYPAL_PAYMENT_SUCCESS', user.email, {
            name: user.name,
            itemDescription: paymentDetails.itemDescription,
            amount: paymentDetails.amount,
            paypalOrderId: paymentDetails.paypalOrderId,
        });
    },

    sendWalletTransactionConfirmed(user, txDetails) {
        return sendTemplatedEmail('WALLET_TRANSACTION_CONFIRMED', user.email, {
            name: user.name,
            transactionType: txDetails.type,
            transactionHash: txDetails.hash,
            explorerLink: `${process.env.BLOCKCHAIN_EXPLORER_URL}/tx/${txDetails.hash}`,
        });
    },

    // --- Marketplace ---

    sendMarketplaceItemSubmitted(seller, item) {
        return sendTemplatedEmail('MARKETPLACE_ITEM_SUBMITTED', seller.email, {
            sellerName: seller.name,
            itemName: item.title,
        });
    },

    sendMarketplaceItemForApproval(admin, seller, item) {
        return sendTemplatedEmail('MARKETPLACE_ITEM_FOR_APPROVAL', admin.email, {
            sellerName: seller.name,
            itemName: item.title,
            itemLink: `${process.env.FRONTEND_URL}/admin/marketplace/${item.id}`,
        });
    },

    sendMarketplaceItemApproved(seller, item) {
        return sendTemplatedEmail('MARKETPLACE_ITEM_APPROVED', seller.email, {
            sellerName: seller.name,
            itemName: item.title,
            itemLink: `${process.env.FRONTEND_URL}/marketplace/${item.id}`,
        });
    },

    sendMarketplaceItemRejected(seller, item, rejectionReason) {
        return sendTemplatedEmail('MARKETPLACE_ITEM_REJECTED', seller.email, {
            sellerName: seller.name,
            itemName: item.title,
            rejectionReason: rejectionReason,
        });
    },

    // --- Events & Tickets ---

    sendEventCreated(user, event) {
        return sendTemplatedEmail('EVENT_CREATED', user.email, {
            userName: user.name,
            eventName: event.name,
            eventLink: `${process.env.FRONTEND_URL}/events/${event.id}`,
        });
    },

    sendEventTicketPurchased(buyer, ticket, event) {
        return sendTemplatedEmail('EVENT_TICKET_PURCHASED', buyer.email, {
            userName: buyer.name,
            eventName: event.name,
            ticketId: ticket.id,
            eventLink: `${process.env.FRONTEND_URL}/events/${event.id}`,
        });
    },

    sendEventTicketSold(organizer, buyer, event) {
        return sendTemplatedEmail('EVENT_TICKET_SOLD', organizer.email, {
            organizerName: organizer.name,
            buyerName: buyer.name,
            eventName: event.name,
        });
    },

    // --- NFTs ---

    sendNftMinted(user, nft) {
        return sendTemplatedEmail('NFT_MINTED', user.email, {
            userName: user.name,
            nftName: nft.name,
            transactionHash: nft.txHash,
            transactionLink: `${process.env.BLOCKCHAIN_EXPLORER_URL}/tx/${nft.txHash}`,
        });
    },

    sendNftTransfer(recipient, sender, nft) {
        return sendTemplatedEmail('NFT_TRANSFER', recipient.email, {
            userName: recipient.name,
            senderName: sender.name,
            nftName: nft.name,
            transactionHash: nft.txHash,
            transactionLink: `${process.env.BLOCKCHAIN_EXPLORER_URL}/tx/${nft.txHash}`,
        });
    },

    // --- Smart Contracts ---

    sendContractFactoryCreated(admin, factory) {
        return sendTemplatedEmail('CONTRACT_FACTORY_CREATED', admin.email, {
            factoryName: factory.name,
            factoryDescription: factory.description,
        });
    },

    sendSmartContractDeployed(admin, contract, factory) {
        return sendTemplatedEmail('SMART_CONTRACT_DEPLOYED', admin.email, {
            contractName: contract.name,
            contractAddress: contract.address,
            contractVersion: contract.version,
            factoryName: factory.name,
        });
    },

};

module.exports = notificationService;
