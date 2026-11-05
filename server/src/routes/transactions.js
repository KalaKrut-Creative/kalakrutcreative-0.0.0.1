require('dotenv').config();
const express = require('express');
// DEFINITIVE FIX: Import all required enums from the Prisma client
const { PrismaClient, TransactionType, TicketStatus, MarketplaceItemStatus, OrderStatus, UserRole, UrgentBookingStatus, RosterSubscriptionStatus } = require('@prisma/client');
const notificationService = require('../services/notificationService.js');
const { sendEmail } = require('../utils/email.js');
const { requireAuth, requireRole } = require('../middleware.js');
const crypto = require('crypto');

const router = express.Router();
const prismaClient = new PrismaClient();
const PLATFORM_FEE_PERCENT = 5;

const ensureFallbackUser = (req, res, next) => {
    if (!req.user && process.env.USE_HARDCODED_USER === 'true') {
        req.user = { id: 'cmtwl7qb300005n83zn4rq9cb', role: 'ADMIN' }; 
        req.userId = 'cmtwl7qb300005n83zn4rq9cb';
        console.log('[AUTH_FIX] Applied consistent hardcoded fallback user to transaction route.');
    }
    next();
};

const getPlatformSettlementDetails = () => ({
  walletAddress: process.env.PLATFORM_WALLET_ADDRESS || 'PLATFORM_WALLET_ADDRESS_PLACEHOLDER',
  bankAccountName: process.env.PLATFORM_BANK_ACCOUNT_NAME || 'PLATFORM_BANK_ACCOUNT_NAME_PLACEHOLDER',
  bankAccountNumber: process.env.PLATFORM_BANK_ACCOUNT_NUMBER || 'PLATFORM_BANK_ACCOUNT_NUMBER_PLACEHOLDER',
  bankRoutingOrSwift: process.env.PLATFORM_BANK_ROUTING_OR_SWIFT || 'PLATFORM_BANK_ROUTING_OR_SWIFT_PLACEHOLDER',
});

const getPayPalBaseUrl = () =>
  process.env.PAYPAL_API_BASE_URL ||
  'https://api-m.sandbox.paypal.com';

const getPayPalAccessToken = async () => {
  const clientId = process.env.PAYPAL_CLIENT_ID?.trim();
  const clientSecret = process.env.PAYPAL_SECRET?.trim();

  if (!clientId || !clientSecret) {
    console.error('[PAYPAL_ERROR] FATAL: PayPal client ID or secret is missing or empty in environment variables.');
    throw new Error('PayPal service is not configured on the server.');
  }

  const auth = Buffer.from(`${clientId}:${clientSecret}`).toString('base64');
  const url = `${getPayPalBaseUrl()}/v1/oauth2/token`;
  
  const tokenResponse = await fetch(url, {
    method: 'POST',
    headers: {
      Authorization: `Basic ${auth}`,
      'Content-Type': 'application/x-www-form-urlencoded',
    },
    body: 'grant_type=client_credentials',
  });

  const responseBodyText = await tokenResponse.text();

  if (!tokenResponse.ok) {
    let errorDetails = 'Could not authenticate with PayPal.';
    try {
        const errorJson = JSON.parse(responseBodyText);
        if (errorJson && errorJson.error_description) {
            errorDetails = errorJson.error_description;
        }
    } catch(e) {
        console.warn('[PAYPAL_WARN] PayPal error response was not valid JSON.');
    }
    
    if (tokenResponse.status === 401) {
        console.error(`[PAYPAL_ERROR] Authentication failed (401). Please verify that PAYPAL_CLIENT_ID and PAYPAL_SECRET are correct in your .env file.`);
        throw new Error(`PayPal authentication failed. Please check server credentials.`);
    }

    console.error(`[PAYPAL_ERROR] Failed to get access token. Status: ${tokenResponse.status}. Details: ${errorDetails}.`);
    throw new Error(`PayPal authentication failed: ${errorDetails}`);
  }

  try {
    const tokenData = JSON.parse(responseBodyText);
    return tokenData.access_token;
  } catch (e) {
    console.error('[PAYPAL_ERROR] Failed to parse successful JSON response from PayPal.', e);
    throw new Error('Could not process the response from PayPal.');
  }
};

const validateTransaction = (req, res, next) => {
  const { amount, currency, description, type } = req.body;
  if (!amount || !currency || !description || !type) {
    return res.status(400).json({ success: false, error: 'Missing required fields: amount, currency, description, type' });
  }
  if (isNaN(parseFloat(amount))) {
      return res.status(400).json({ success: false, error: 'Amount must be a valid number.' });
  }
  if (!Object.values(TransactionType).includes(type)) {
      return res.status(400).json({ success: false, error: `Invalid transaction type: ${type}` });
  }
  next();
};

/**
 * @swagger
 * /api/fiat-transactions:
 *   get:
 *     summary: Retrieve a list of fiat transactions
 *     description: Fetches fiat transactions from the database. Admins can see all transactions, while regular users can only see their own. Requires authentication.
 *     tags:
 *       - Fiat Transactions
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: A list of fiat transactions.
 */
router.get('/', requireAuth, async (req, res) => {
  try {
    const whereClause = {};
    if (req.user.role !== 'ADMIN' && req.user.role !== 'SYSTEM_ADMIN_LIVE') {
      whereClause.userId = req.user.id;
    }
    const transactions = await prismaClient.fiatTransaction.findMany({ where: whereClause, orderBy: { createdAt: 'desc' } });
    res.status(200).json(transactions);
  } catch (error) {
    console.error("Failed to fetch fiat transactions:", error);
    res.status(500).json({ success: false, error: 'Failed to fetch fiat transactions' });
  }
});

/**
 * @swagger
 * /api/fiat-transactions:
 *   post:
 *     summary: Create a new fiat transaction (manual)
 *     description: Adds a new fiat transaction to the database, automatically assigning it to the authenticated user. Requires authentication.
 *     tags:
 *       - Fiat Transactions
 *     security:
 *       - bearerAuth: []
 *     requestBody: { required: true, content: { 'application/json': { schema: { $ref: '#/components/schemas/FiatTransaction' } } } }
 *     responses:
 *       201:
 *         description: The created fiat transaction.
 */
router.post('/', requireAuth, validateTransaction, async (req, res) => {
  try {
    const { amount, currency, description, type, status, referenceId, notes } = req.body;
    const newTransaction = await prismaClient.fiatTransaction.create({
      data: { amount: parseFloat(amount), currency, description, type, status, referenceId, notes, userId: req.user.id },
    });
    res.status(201).json(newTransaction);
  } catch (error) {
    console.error("Failed to create fiat transaction:", error);
    res.status(500).json({ success: false, error: 'Failed to create fiat transaction' });
  }
});

/**
 * @swagger
 * /api/fiat-transactions/paypal/create-order:
 *   post:
 *     summary: Create a PayPal order for various purchase types
 *     description: Initiates a payment with PayPal for tickets, marketplace items, or generic payments.
 *     tags: [Fiat Transactions]
 *     security: [bearerAuth: []]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               amount: { type: 'number' }
 *               currency: { type: 'string', default: 'USD' }
 *               description: { type: 'string' }
 *               eventId: { type: 'string', description: 'ID of the event for ticket purchases.' }
 *               marketplaceItemId: { type: 'string', description: 'ID of the marketplace item for purchase.' }
 *               quantity: { type: 'integer', description: 'Number of items to purchase.' }
 *               rosterSubscription: { type: 'boolean' }
 *               urgentBookingId: { type: 'string', description: 'ID of the urgent booking request.' }
 *     responses:
 *       200:
 *         description: PayPal order created successfully.
 */
router.post('/paypal/create-order', ensureFallbackUser, requireAuth, async (req, res) => {
  try {
    const { amount, currency = 'USD', description, eventId, quantity, marketplaceItemId, rosterSubscription, urgentBookingId } = req.body;
    const userId = req.user.id;
    const amountNum = parseFloat(amount);

    const finalMerchantEmail = process.env.PAYPAL_MERCHANT_EMAIL?.trim();

    if (!finalMerchantEmail) {
      console.error('[SERVER_CONFIG_ERROR] FATAL: The primary PAYPAL_MERCHANT_EMAIL is not configured.');
      return res.status(500).json({ success: false, error: 'Server payment configuration is critically incomplete.' });
    }

    if (process.env.PAYPAL_ENABLE_PLATFORM_FEES === 'true' && !process.env.PLATFORM_PAYPAL_EMAIL?.trim()) {
      console.error('[SERVER_CONFIG_ERROR] PayPal platform fees are enabled, but PLATFORM_PAYPAL_EMAIL is not set.');
      return res.status(500).json({ success: false, error: 'Server payment configuration is incomplete.' });
    }
    if (Number.isNaN(amountNum) || amountNum <= 0) {
      return res.status(400).json({ success: false, error: 'A valid amount is required.' });
    }

    if (marketplaceItemId && typeof marketplaceItemId === 'string' && marketplaceItemId.length > 0) {
      const item = await prismaClient.marketplaceItem.findUnique({ where: { id: marketplaceItemId } });

      if (!item) return res.status(404).json({ success: false, error: 'Marketplace item not found.' });
      if (item.status !== MarketplaceItemStatus.APPROVED) return res.status(400).json({ success: false, error: 'This item is not approved for sale.' });
      if (item.quantity < (quantity || 1)) return res.status(400).json({ success: false, error: 'Insufficient item quantity available.' });
    }

    if (eventId && quantity) {
        const event = await prismaClient.event.findUnique({ where: { id: eventId }, select: { totalTickets: true } });
        if (!event) return res.status(404).json({ success: false, error: 'Event not found.' });
        if (event.totalTickets < quantity) return res.status(400).json({ success: false, error: 'Insufficient tickets available.' });
    }

    const accessToken = await getPayPalAccessToken();
    const total = amountNum.toFixed(2);
    const platformFee = ((amountNum * PLATFORM_FEE_PERCENT) / 100).toFixed(2);
    const creatorNet = (amountNum - Number(platformFee)).toFixed(2);

    const referenceData = {
      userId,
      eventId,
      quantity,
      marketplaceItemId,
      platformFeePercent: PLATFORM_FEE_PERCENT,
      creatorNet,
      rosterSubscription: rosterSubscription || false,
      urgentBookingId: urgentBookingId || null,
    };

    const orderPayload = {
      intent: 'CAPTURE',
      purchase_units: [
        {
          description: description || 'KalaKrut Payment',
          amount: { currency_code: currency, value: total },
          payee: { email_address: finalMerchantEmail },
          reference_id: JSON.stringify(referenceData),
        },
      ],
      application_context: { shipping_preference: 'NO_SHIPPING' },
    };

    if (process.env.PAYPAL_ENABLE_PLATFORM_FEES === 'true' && marketplaceItemId) {
      orderPayload.purchase_units[0].payment_instruction = {
          disbursement_mode: "INSTANT",
          platform_fees: [{
              amount: { currency_code: currency, value: platformFee },
              payee: { email_address: process.env.PLATFORM_PAYPAL_EMAIL.trim() }
          }]
      };
    }

    const orderResponse = await fetch(`${getPayPalBaseUrl()}/v2/checkout/orders`, { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${accessToken}` }, body: JSON.stringify(orderPayload) });
    const orderData = await orderResponse.json();

    if (!orderResponse.ok) {
      console.error('[PAYPAL_CREATE_ORDER_API_ERROR] Failed to create PayPal order. API response:', JSON.stringify(orderData, null, 2));
      return res.status(500).json({ success: false, error: orderData?.details?.[0]?.description || orderData?.message || 'Failed to create PayPal order.', details: orderData });
    }
    
    return res.status(200).json({ success: true, orderId: orderData.id, platformFeePercent: PLATFORM_FEE_PERCENT, platformFee, creatorNet, settlement: getPlatformSettlementDetails() });
  
  } catch (error) {
    console.error(`[PAYPAL_CREATE_ORDER_EXCEPTION] An unexpected error occurred: ${error.message}`);
    return res.status(500).json({ success: false, error: 'An internal server error occurred while initiating the PayPal transaction.' });
  }
});

/**
 * @swagger
 * /api/fiat-transactions/paypal/capture-order:
 *   post:
 *     summary: Capture a PayPal order and create assets
 *     description: Finalizes payment. Creates EventTickets or a MarketplaceOrder based on the transaction context.
 *     tags: [Fiat Transactions]
 *     security: [bearerAuth: []]
 *     requestBody:
 *       required: true
 *       content: { application/json: { schema: { properties: { orderId: { type: 'string' } } } } }
 *     responses:
 *       200:
 *         description: Describes the result of the capture operation, which can be either a success or a handled failure.
 *         content:
 *           application/json:
 *             schema:
 *               oneOf:
 *                 - $ref: '#/components/schemas/CaptureSuccess'
 *                 - $ref: '#/components/schemas/CaptureError'
 */
router.post('/paypal/capture-order', ensureFallbackUser, requireAuth, async (req, res) => {
  const { orderId, description = 'KalaKrut Fiat Payment', paypalOrderId, marketplaceOrderId } = req.body;
  const buyer = req.user;

  if (paypalOrderId && marketplaceOrderId) {
    try {
      const orderForValidation = await prismaClient.marketplaceOrder.findUnique({
        where: { id: marketplaceOrderId },
        select: { quantity: true, itemId: true, status: true, buyerId: true },
      });

      if (!orderForValidation) {
        return res.status(404).json({ success: false, error: 'Marketplace order not found.' });
      }
      if (orderForValidation.buyerId !== buyer.id) {
        return res.status(403).json({ success: false, error: 'You are not authorized to pay for this order.' });
      }
      if (orderForValidation.status !== OrderStatus.PAYMENT_PENDING) {
        return res.status(400).json({ success: false, error: `This order is not pending payment. Its status is ${orderForValidation.status}.` });
      }

      const accessToken = await getPayPalAccessToken();
      const captureResponse = await fetch(`${getPayPalBaseUrl()}/v2/checkout/orders/${paypalOrderId}/capture`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${accessToken}` },
        body: JSON.stringify({}),
      });
      const captureData = await captureResponse.json();

      if (!captureResponse.ok) {
        await prismaClient.marketplaceOrder.update({
          where: { id: marketplaceOrderId },
          data: { status: OrderStatus.FAILED },
        });
        return res.status(200).json({ success: false, error: captureData?.details?.[0]?.description || 'Failed to capture PayPal payment.' });
      }

      const capture = captureData?.purchase_units?.[0]?.payments?.captures?.[0];
      if (!capture) {
        throw new Error('Could not retrieve capture details from PayPal response.');
      }

      const result = await prismaClient.$transaction(async (prisma) => {
        const updatedOrder = await prisma.marketplaceOrder.update({
          where: { id: marketplaceOrderId },
          data: { status: OrderStatus.COMPLETED },
          include: { item: { include: { seller: true } }, transaction: true },
        });

        await prisma.fiatTransaction.update({
          where: { id: updatedOrder.transactionId },
          data: {
            status: 'COMPLETED',
            referenceId: capture.id,
            notes: `Payment completed via PayPal. Capture ID: ${capture.id}`,
          },
        });

        const item = await prisma.marketplaceItem.findUnique({ where: { id: updatedOrder.itemId } });
        if (item && item.quantity <= 0) {
          await prisma.marketplaceItem.update({
            where: { id: item.id },
            data: { status: MarketplaceItemStatus.SOLD },
          });
        }
        return { marketplaceOrder: updatedOrder, seller: updatedOrder.item.seller };
      });

      try {
        if (result.marketplaceOrder && result.seller) {
          await notificationService.sendMarketplacePurchaseToBuyer(buyer, result.seller, result.marketplaceOrder);
          await notificationService.sendMarketplaceSaleToSeller(result.seller, buyer, result.marketplaceOrder);
        }
      } catch (notificationError) {
        console.error('PayPal capture-order: Notification failed after successful transaction:', notificationError);
      }

      return res.status(200).json({ success: true, marketplaceOrder: result.marketplaceOrder });

    } catch (error) {
      const errorMessage = error.message || 'An unexpected error occurred during order capture.';
      console.error('[PAYPAL_CAPTURE_ORDER_ERROR]', errorMessage);
      return res.status(500).json({ success: false, error: errorMessage });
    }
  }
  
  if (!orderId) {
    return res.status(400).json({ success: false, error: 'orderId is required.' });
  }

  try {
    const accessToken = await getPayPalAccessToken();
    const captureResponse = await fetch(`${getPayPalBaseUrl()}/v2/checkout/orders/${orderId}/capture`, { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${accessToken}` }, body: JSON.stringify({}) });
    const captureData = await captureResponse.json();
    
    if (!captureResponse.ok) {
      return res.status(200).json({ success: false, error: captureData?.details?.[0]?.description || captureData?.message || 'Failed to capture PayPal payment.' });
    }

    const purchaseUnit = captureData?.purchase_units?.[0];
    const capture = purchaseUnit?.payments?.captures?.[0];

    if (!purchaseUnit || typeof purchaseUnit.reference_id !== 'string' || purchaseUnit.reference_id.length === 0) {
        console.error(`[PAYPAL_CAPTURE_ERROR] Critical: Missing or invalid reference_id in PayPal response for order ${orderId}. Full purchase unit:`, JSON.stringify(purchaseUnit, null, 2));
        throw new Error('Could not process transaction due to missing or invalid custom data from PayPal.');
    }

    const customData = JSON.parse(purchaseUnit.reference_id);
    const { userId: originalUserId, eventId, quantity, marketplaceItemId, platformFeePercent, rosterSubscription, urgentBookingId } = customData;
    
    let authorizedUserId = req.user?.id;

    if (authorizedUserId && originalUserId && authorizedUserId !== originalUserId) {
        console.warn(`[AUTH_MISMATCH] Authenticated user (${authorizedUserId}) differs from transaction initiator (${originalUserId}). Using authenticated user.`);
    }

    if (!authorizedUserId && originalUserId) {
        console.warn(`[AUTH_FALLBACK] No authenticated user in session. Falling back to original user ID from transaction reference: ${originalUserId}`);
        authorizedUserId = originalUserId;
    }
    
    if (!authorizedUserId) {
        console.error(`[TRANSACTION_ERROR] Could not determine a user for transaction ${orderId}. No user in session and no original user ID in reference.`);
        return res.status(400).json({ success: false, error: 'Could not identify a user for this transaction. Please ensure you are logged in and try again.' });
    }
    
    let userExists = await prismaClient.user.findUnique({ where: { id: authorizedUserId } });
    if (!userExists) {
        console.warn(`[TRANSACTION_WARN] User with ID (${authorizedUserId}) not found. This can happen if the user's session expired or if they were not logged in.`);
        if (process.env.USE_HARDCODED_USER === 'true' && authorizedUserId === 'cmtwl7qb300005n83zn4rq9cb') {
            console.warn(`[TRANSACTION_RECOVERY] The missing user is the hardcoded fallback user. Attempting to attribute transaction to the system treasury account.`);
            const treasuryUser = await prismaClient.user.findFirst({
                where: { role: 'SYSTEM_ADMIN_LIVE' },
            });

            if (treasuryUser) {
                authorizedUserId = treasuryUser.id;
                userExists = treasuryUser; 
                console.log(`[TRANSACTION_RECOVERY] Successfully re-attributed transaction ${orderId} to treasury user ${authorizedUserId}.`);
            } else {
                console.error(`[TRANSACTION_ERROR] CRITICAL: Could not find system treasury account to recover from non-existent fallback user. Transaction ${orderId} has failed.`);
                return res.status(500).json({ success: false, error: 'A critical server configuration error occurred. The system treasury account is missing.' });
            }
        }
    }

    if (!userExists) {
        console.error(`[TRANSACTION_ERROR] After all fallbacks, user with ID (${authorizedUserId}) not found in the database. Cannot process transaction ${orderId}.`);
        return res.status(404).json({ success: false, error: `User account for this transaction not found. Please contact support.` });
    }
    
    const amountValue = parseFloat(capture?.amount?.value || 0);
    const currency = capture?.amount?.currency_code || 'USD';
    const calculatedPlatformFee = (amountValue * (platformFeePercent || 0)) / 100;

    const result = await prismaClient.$transaction(async (prisma) => {
      let tickets = [];
      let marketplaceOrder = null;
      let seller = null;
      let savedTx = null;
      let bookingForReturn = null;

      if (marketplaceItemId && quantity > 0) {
        const item = await prisma.marketplaceItem.findUnique({ where: { id: marketplaceItemId }, include: { seller: true } });

        if (item && item.quantity >= quantity && item.status === MarketplaceItemStatus.APPROVED) {
            seller = item.seller;

            marketplaceOrder = await prisma.marketplaceOrder.create({
                data: {
                    status: OrderStatus.COMPLETED,
                    quantity: quantity,
                    priceAtPurchase: item.price,
                    item: { connect: { id: marketplaceItemId } },
                    buyer: { connect: { id: authorizedUserId } },
                    transaction: { 
                        create: {
                            amount: amountValue,
                            currency: currency,
                            description: purchaseUnit.description || description,
                            type: TransactionType.INCOME,
                            status: 'COMPLETED',
                            referenceId: capture?.id || orderId,
                            notes: `Platform fee ${platformFeePercent || 0}% = ${calculatedPlatformFee.toFixed(2)} ${currency}.`,
                            userId: authorizedUserId,
                        }
                    }
                },
                include: { item: true, transaction: true }
            });

            savedTx = marketplaceOrder.transaction;

            const newQuantity = item.quantity - quantity;
            await prisma.marketplaceItem.update({ where: { id: marketplaceItemId }, data: { quantity: newQuantity, status: newQuantity === 0 ? MarketplaceItemStatus.SOLD : item.status } });
        } else {
            if (!item) throw new Error('Marketplace item not found during transaction.');
            if (item.quantity < quantity) throw new Error('Insufficient item quantity during transaction.');
            if (item.status !== MarketplaceItemStatus.APPROVED) throw new Error('Item not for sale during transaction.');
            throw new Error('Could not complete marketplace purchase due to an unknown item error.');
        }
      } else {
        savedTx = await prisma.fiatTransaction.create({
            data: {
                amount: amountValue,
                currency: currency,
                description: purchaseUnit.description || description,
                type: TransactionType.INCOME,
                status: 'COMPLETED',
                referenceId: capture?.id || orderId,
                notes: `Platform fee ${platformFeePercent || 0}% = ${calculatedPlatformFee.toFixed(2)} ${currency}.`,
                userId: authorizedUserId,
            }
        });
      }

      if (rosterSubscription) {
        const now = new Date();
        const expiryDate = new Date(new Date().setMonth(now.getMonth() + 1));

        await prisma.rosterSubscription.upsert({
            where: { userId: authorizedUserId },
            update: { status: RosterSubscriptionStatus.ACTIVE, startDate: now, expiryDate: expiryDate, transactionId: savedTx.id },
            create: { userId: authorizedUserId, status: RosterSubscriptionStatus.ACTIVE, startDate: now, expiryDate: expiryDate, transactionId: savedTx.id },
        });

        const userToUpdate = await prisma.user.findUnique({ where: { id: authorizedUserId } });
        const privilegedRoles = [UserRole.ARTIST, UserRole.ADMIN, UserRole.SYSTEM_ADMIN_LIVE, UserRole.REVELLER, UserRole.SERVICE_PROVIDER, UserRole.VENUE, UserRole.ORGANIZER, UserRole.SPONSOR];
        if (userToUpdate && !privilegedRoles.includes(userToUpdate.role)) {
            await prisma.user.update({
                where: { id: authorizedUserId },
                data: { role: UserRole.REVELLER },
            });
        }
      }

      if (urgentBookingId) {
          const booking = await prisma.urgentBooking.findUnique({ 
              where: { id: urgentBookingId },
              include: { user: true, artist: true },
          });
          if (!booking) throw new Error(`Urgent booking with ID ${urgentBookingId} not found.`);
          if (booking.status !== UrgentBookingStatus.DRAFT) throw new Error(`Urgent booking ${urgentBookingId} must be in DRAFT status to be submitted with payment.`);

          bookingForReturn = await prisma.urgentBooking.update({
              where: { id: urgentBookingId },
              data: {
                  status: UrgentBookingStatus.PENDING_ACCEPTANCE,
                  transactionId: savedTx.id
              }
          });

          await notificationService.sendUrgentBookingRequest(booking.artist, booking.user, booking);
      }

      if (eventId && quantity > 0) {
        const event = await prisma.event.findUnique({ where: { id: eventId }, select: { totalTickets: true } });
        if (!event || event.totalTickets < quantity) throw new Error('InsufficientTickets');
        for (let i = 0; i < quantity; i++) {
          const redeemCode = crypto.randomBytes(16).toString('hex');
          const redeemCodeHash = crypto.createHash('sha256').update(redeemCode).digest('hex');
          const newTicket = await prisma.eventTicket.create({ data: { eventId, ownerId: authorizedUserId, status: TicketStatus.ISSUED, purchaseReferenceId: savedTx.id, redeemCodeHash } });
          tickets.push({ ...newTicket, redeemCode });
        }
        await prisma.event.update({ where: { id: eventId }, data: { totalTickets: { decrement: quantity } } });
      }
      
      return { transaction: savedTx, tickets, marketplaceOrder, seller, booking: bookingForReturn };
    });

    try {
        const userForNotification = await prismaClient.user.findUnique({ where: { id: authorizedUserId } });
        if (result.marketplaceOrder && result.seller && result.marketplaceOrder.item) {
            await notificationService.sendMarketplacePurchaseToBuyer(buyer, result.seller, result.marketplaceOrder);
            await notificationService.sendMarketplaceSaleToSeller(result.seller, buyer, result.marketplaceOrder);
        } else if (rosterSubscription) {
            if (userForNotification) {
                await notificationService.sendRosterSubscriptionSuccess(userForNotification);
            }
        } else if (result.booking && userForNotification) {
             await sendEmail(userForNotification.email, 'Your Urgent Booking is Submitted', `Hello ${userForNotification.name}, your urgent booking payment for \"${result.transaction.description}\" was successful. The request is now pending acceptance by the artist.`);
        } else if (buyer && buyer.email) {
            await sendEmail(buyer.email, 'Your Transaction was Successful', `Hello ${buyer.name}, your transaction of ${result.transaction.amount} ${result.transaction.currency} for \"${result.transaction.description}\" was successful.`);
        }
    } catch (notificationError) {
        console.error('PayPal capture-order: Notification failed after successful transaction:', notificationError);
    }

    const plainTransaction = { ...result.transaction };
    const plainTickets = result.tickets.map(t => ({ ...t }));
    const plainMarketplaceOrder = result.marketplaceOrder
      ? {
          ...result.marketplaceOrder,
          item: result.marketplaceOrder.item ? { ...result.marketplaceOrder.item } : null,
        }
      : null;

    return res.status(200).json({ success: true, transaction: plainTransaction, tickets: plainTickets, marketplaceOrder: plainMarketplaceOrder, urgentBooking: result.booking });

  } catch (error) {
    const errorMessage = error.message || 'An unexpected error occurred during order capture.';
    console.error('[PAYPAL_CAPTURE_ORDER_ERROR]', errorMessage);

    try {
        if (buyer && buyer.email) {
            await sendEmail(buyer.email, 'Your Transaction Failed', `Hello ${buyer.name}, we\'re sorry, but your recent transaction for \"${description}\" could not be completed.`);
        }
    } catch (errorEmail) {
        console.error('Failed to send transaction failure email:', errorEmail);
    }
    
    return res.status(200).json({ success: false, error: errorMessage });
  }
});

module.exports = router;
