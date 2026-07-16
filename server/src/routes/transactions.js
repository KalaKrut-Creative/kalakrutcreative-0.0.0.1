const express = require('express');
// SURGICAL: Add new enums for marketplace logic
const { PrismaClient, TransactionType, TicketStatus, MarketplaceItemStatus, OrderStatus } = require('@prisma/client');
const { sendEmail } = require('../utils/email.js');
const { requireAuth, requireRole } = require('../middleware.js');
const crypto = require('crypto');

const router = express.Router();
const prismaClient = new PrismaClient();
const PLATFORM_FEE_PERCENT = 5;

// --- PRESERVED HELPER FUNCTIONS ---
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
  const clientId = process.env.PAYPAL_CLIENT_ID;
  const clientSecret = process.env.PAYPAL_SECRET;

  if (!clientId || !clientSecret) {
    console.error('[PAYPAL_ERROR] Missing PayPal credentials in .env file.');
    throw new Error('PayPal credentials are not configured in environment variables.');
  }

  const auth = Buffer.from(`${clientId}:${clientSecret}`).toString('base64');
  console.log('[PAYPAL_DIAGNOSTIC] Attempting to get PayPal access token.');

  const tokenResponse = await fetch(`${getPayPalBaseUrl()}/v1/oauth2/token`, {
    method: 'POST',
    headers: {
      Authorization: `Basic ${auth}`,
      'Content-Type': 'application/x-www-form-urlencoded',
    },
    body: 'grant_type=client_credentials',
  });

  // +++ START DETAILED PAYPAL RESPONSE LOGGING +++
  const responseBodyText = await tokenResponse.text();
  console.log(`[PAYPAL_DIAGNOSTIC] Token response status: ${tokenResponse.status}`);
  console.log(`[PAYPAL_DIAGNOSTIC] Token response body: ${responseBodyText}`);
  // +++ END DETAILED PAYPAL RESPONSE LOGGING +++

  if (!tokenResponse.ok) {
    throw new Error(`Failed to get PayPal token. Status: ${tokenResponse.status}. Body: ${responseBodyText}`);
  }

  try {
    const tokenData = JSON.parse(responseBodyText);
    console.log('[PAYPAL_DIAGNOSTIC] Successfully parsed PayPal token.');
    return tokenData.access_token;
  } catch (e) {
    console.error('[PAYPAL_ERROR] Failed to parse JSON from PayPal response.', e);
    throw new Error('Could not parse the JSON response from PayPal.');
  }
};

const validateTransaction = (req, res, next) => {
  const { amount, currency, description, type } = req.body;
  if (!amount || !currency || !description || !type) {
    return res.status(400).json({ error: 'Missing required fields: amount, currency, description, type' });
  }
  if (isNaN(parseFloat(amount))) {
      return res.status(400).json({ error: 'Amount must be a valid number.' });
  }
  if (!Object.values(TransactionType).includes(type)) {
      return res.status(400).json({ error: `Invalid transaction type: ${type}` });
  }
  next();
};

// --- PRESERVED MANUAL TRANSACTION ROUTES ---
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
    res.json(transactions);
  } catch (error) {
    console.error("Failed to fetch fiat transactions:", error);
    res.status(500).json({ error: 'Failed to fetch fiat transactions' });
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
    res.status(500).json({ error: 'Failed to create fiat transaction' });
  }
});

// --- ENHANCED PAYPAL ROUTES ---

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
 *               // SURGICAL ADDITION: New optional fields for different purchase types
 *               eventId: { type: 'string', description: 'ID of the event for ticket purchases.' }
 *               marketplaceItemId: { type: 'string', description: 'ID of the marketplace item for purchase.' }
 *               quantity: { type: 'integer', description: 'Number of items to purchase.' }
 *     responses:
 *       200:
 *         description: PayPal order created successfully.
 */
router.post('/paypal/create-order', requireAuth, async (req, res) => {
  // SURGICAL ADDITION: Add marketplaceItemId to destructuring
  const { amount, currency = 'USD', description, eventId, quantity, marketplaceItemId } = req.body;
  const userId = req.user.id;
  // ... (rest of the preserved code)
  const amountNum = parseFloat(amount);
  const merchantEmail = process.env.PAYPAL_MERCHANT_EMAIL;
  const platformPayPalEmail = process.env.PLATFORM_PAYPAL_EMAIL;

  if (!merchantEmail || !platformPayPalEmail) {
    return res.status(500).json({ error: 'PayPal payment processing is not configured on the server.' });
  }
  if (Number.isNaN(amountNum) || amountNum <= 0) {
    return res.status(400).json({ error: 'A valid amount is required.' });
  }

  try {
    const accessToken = await getPayPalAccessToken();

    // PRESERVED: Ticket validation logic
    if (eventId && quantity) {
        const event = await prismaClient.event.findUnique({ where: { id: eventId }, select: { totalTickets: true } });
        if (!event) return res.status(404).json({ error: 'Event not found.' });
        if (event.totalTickets < quantity) return res.status(400).json({ error: 'Insufficient tickets available.' });
    }

    // SURGICAL ADDITION: Marketplace item validation logic
    if (marketplaceItemId && quantity) {
        const item = await prismaClient.marketplaceItem.findUnique({ where: { id: marketplaceItemId } });
        if (!item) return res.status(404).json({ error: 'Marketplace item not found.' });
        if (item.status !== MarketplaceItemStatus.APPROVED) return res.status(400).json({ error: 'Item is not approved for sale.' });
        if (item.quantity < quantity) return res.status(400).json({ error: 'Insufficient quantity available.' });
    }

    const total = amountNum.toFixed(2);
    const platformFee = ((amountNum * PLATFORM_FEE_PERCENT) / 100).toFixed(2);
    const creatorNet = (amountNum - Number(platformFee)).toFixed(2);

    const orderPayload = {
      intent: 'CAPTURE',
      purchase_units: [
        {
          description: description || 'KalaKrut Payment',
          amount: { currency_code: currency, value: total },
          payee: { email_address: merchantEmail },
          payment_instruction: { disbursement_mode: "INSTANT", platform_fees: [{ amount: { currency_code: currency, value: platformFee }, payee: { email_address: platformPayPalEmail } }] },
          // SURGICAL MODIFICATION: Add purchase context to custom_id
          custom_id: JSON.stringify({
            userId,
            eventId,
            quantity,
            marketplaceItemId, // Added this field
            platformFeePercent: PLATFORM_FEE_PERCENT,
            creatorNet,
          }),
        },
      ],
      application_context: { shipping_preference: 'NO_SHIPPING' },
    };

    const orderResponse = await fetch(`${getPayPalBaseUrl()}/v2/checkout/orders`, { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${accessToken}` }, body: JSON.stringify(orderPayload) });
    const orderData = await orderResponse.json();
    if (!orderResponse.ok) {
      return res.status(orderResponse.status).json({ error: orderData?.details?.[0]?.description || orderData?.message, details: orderData });
    }
    return res.status(200).json({ orderId: orderData.id, platformFeePercent: PLATFORM_FEE_PERCENT, platformFee, creatorNet, settlement: getPlatformSettlementDetails() });
  } catch (error) {
    return res.status(500).json({ error: 'Failed to initiate PayPal transaction.', details: error.message });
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
 *         description: Successfully captured payment.
 *         content:
 *           application/json:
 *             schema:
 *               properties:
 *                 success: { type: 'boolean' }
 *                 transaction: { $ref: '#/components/schemas/FiatTransaction' }
 *                 // SURGICAL ADDITION: New optional response fields
 *                 tickets: { type: 'array', items: { $ref: '#/components/schemas/EventTicket' } }
 *                 marketplaceOrder: { $ref: '#/components/schemas/MarketplaceOrder' }
 */
router.post('/paypal/capture-order', requireAuth, async (req, res) => {
  const { orderId, description = 'KalaKrut Fiat Payment' } = req.body;
  if (!orderId) return res.status(400).json({ error: 'orderId is required.' });

  let userForEmail = null;

  try {
    const accessToken = await getPayPalAccessToken();
    const captureResponse = await fetch(`${getPayPalBaseUrl()}/v2/checkout/orders/${orderId}/capture`, { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${accessToken}` } });
    const captureData = await captureResponse.json();
    if (!captureResponse.ok) throw new Error(captureData?.details?.[0]?.description || captureData?.message);

    const purchaseUnit = captureData?.purchase_units?.[0];
    const capture = purchaseUnit?.payments?.captures?.[0];
    const customData = JSON.parse(purchaseUnit.custom_id);
    // SURGICAL ADDITION: Extract marketplaceItemId
    const { userId, eventId, quantity, marketplaceItemId } = customData;

    if (userId && req.user.id !== userId) {
        return res.status(403).json({ error: 'Forbidden. You are not authorized to capture this order.' });
    }
    
    // PRESERVED: Critical platform fee calculation logic
    const amountValue = parseFloat(capture?.amount?.value || 0);
    const currency = capture?.amount?.currency_code || 'USD';
    const platformFee = (amountValue * PLATFORM_FEE_PERCENT) / 100;

    // --- ATOMIC TRANSACTION LOGIC --- //
    const result = await prismaClient.$transaction(async (prisma) => {
      let tickets = [];
      let marketplaceOrder = null;

      // SURGICAL ADDITION: Logic to handle marketplace purchases
      if (marketplaceItemId && quantity > 0) {
        const item = await prisma.marketplaceItem.findUnique({ where: { id: marketplaceItemId }, select: { quantity: true, price: true } });
        if (!item || item.quantity < quantity) throw new Error('InsufficientQuantity');

        marketplaceOrder = await prisma.marketplaceOrder.create({
            data: { itemId: marketplaceItemId, buyerId: userId, status: OrderStatus.COMPLETED, quantity: quantity, priceAtPurchase: item.price }
        });

        await prisma.marketplaceItem.update({ where: { id: marketplaceItemId }, data: { quantity: { decrement: quantity } } });
      }

      // Create the FiatTransaction, linking it to the order if one was created
      const savedTx = await prisma.fiatTransaction.create({
        data: {
          amount: amountValue,
          currency: currency,
          description: purchaseUnit.description || description,
          type: TransactionType.INCOME,
          status: 'COMPLETED',
          referenceId: capture?.id || orderId,
          notes: `Platform fee ${PLATFORM_FEE_PERCENT}% = ${platformFee.toFixed(2)} ${currency}.`,
          userId: userId,
          marketplaceOrderId: marketplaceOrder ? marketplaceOrder.id : null, // Conditional link
        },
      });

      // PRESERVED: Logic to handle ticket purchases
      if (eventId && quantity > 0) {
        const event = await prisma.event.findUnique({ where: { id: eventId }, select: { totalTickets: true } });
        if (!event || event.totalTickets < quantity) throw new Error('InsufficientTickets');

        for (let i = 0; i < quantity; i++) {
          const redeemCode = crypto.randomBytes(16).toString('hex');
          const redeemCodeHash = crypto.createHash('sha256').update(redeemCode).digest('hex');
          const newTicket = await prisma.eventTicket.create({ data: { eventId, ownerId: userId, status: TicketStatus.ISSUED, purchaseReferenceId: savedTx.id, redeemCodeHash } });
          tickets.push({ ...newTicket, redeemCode });
        }

        await prisma.event.update({ where: { id: eventId }, data: { totalTickets: { decrement: quantity } } });
      }
      
      return { transaction: savedTx, tickets, marketplaceOrder };
    });

    // PRESERVED: Email notification logic
    if (userId) userForEmail = await prismaClient.user.findUnique({ where: { id: userId } });
    if (userForEmail && userForEmail.email) {
        await sendEmail(userForEmail.email, 'Your Transaction was Successful', `Hello ${userForEmail.name}, your transaction of ${result.transaction.amount} ${result.transaction.currency} for \"${result.transaction.description}\" was successful.`);
    }

    // SURGICAL ADDITION: Return new marketplaceOrder object in response
    return res.status(200).json({ success: true, transaction: result.transaction, tickets: result.tickets, marketplaceOrder: result.marketplaceOrder });

  } catch (error) {
    // SURGICAL ADDITION: Handle new error type
    if (error.message === 'InsufficientTickets' || error.message === 'InsufficientQuantity') {
      return res.status(400).json({ error: 'Not enough items available to complete the purchase.' });
    }
    console.error('PayPal capture-order error:', error);

    // PRESERVED: Failure email logic
    if (userForEmail && userForEmail.email) {
        await sendEmail(userForEmail.email, 'Your Transaction Failed', `Hello ${userForEmail.name}, we\'re sorry, but your recent transaction for \"${description}\" could not be completed.`);
    }
    
    return res.status(500).json({ error: error.message || 'Internal server error during order capture.' });
  }
});

module.exports = router;
