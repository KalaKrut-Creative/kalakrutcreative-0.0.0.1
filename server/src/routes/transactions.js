const express = require('express');
const { PrismaClient, TransactionType } = require('@prisma/client');
const { sendEmail } = require('../utils/email.js');
const { requireAuth, requireRole } = require('../middleware.js');

const router = express.Router();
const prismaClient = new PrismaClient();
const PLATFORM_FEE_PERCENT = 5;

const getPlatformSettlementDetails = () => ({
  walletAddress: process.env.PLATFORM_WALLET_ADDRESS || 'PLATFORM_WALLET_ADDRESS_PLACEHOLDER',
  bankAccountName: process.env.PLATFORM_BANK_ACCOUNT_NAME || 'PLATFORM_BANK_ACCOUNT_NAME_PLACEHOLDER',
  bankAccountNumber: process.env.PLATFORM_BANK_ACCOUNT_NUMBER || 'PLATFORM_BANK_ACCOUNT_NUMBER_PLACEHOLDER',
  bankRoutingOrSwift: process.env.PLATFORM_BANK_ROUTING_OR_SWIFT || 'PLATFORM_BANK_ROUTING_OR_SWIFT_PLACEHOLDER',
});

const getPayPalBaseUrl = () =>
  process.env.PAYPAL_API_BASE_URL ||
  process.env.PAYPAL_SANDBOX_URL ||
  'https://api-m.sandbox.paypal.com';

const getPayPalAccessToken = async () => {
  const clientId = process.env.PAYPAL_CLIENT_ID;
  const clientSecret = process.env.PAYPAL_SECRET;

  if (!clientId || !clientSecret) {
    throw new Error('PayPal credentials are not configured in environment variables.');
  }

  const auth = Buffer.from(`${clientId}:${clientSecret}`).toString('base64');
  const tokenResponse = await fetch(`${getPayPalBaseUrl()}/v1/oauth2/token`, {
    method: 'POST',
    headers: {
      Authorization: `Basic ${auth}`,
      'Content-Type': 'application/x-www-form-urlencoded',
    },
    body: 'grant_type=client_credentials',
  });

  if (!tokenResponse.ok) {
    const errorBody = await tokenResponse.text();
    console.error('PayPal Token API Error Response:', errorBody);
    throw new Error(`Failed to get PayPal token. Status: ${tokenResponse.status}. Body: ${errorBody}`);
  }

  const tokenData = await tokenResponse.json();
  return tokenData.access_token;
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
 *       401:
 *         description: Authentication required.
 *       500:
 *         description: Server error.
 */
router.get('/', requireAuth, async (req, res) => {
  try {
    const whereClause = {};
    if (req.user.role !== 'ADMIN' && req.user.role !== 'SYSTEM_ADMIN_LIVE') {
      whereClause.userId = req.user.id;
    }

    const transactions = await prismaClient.fiatTransaction.findMany({
      where: whereClause,
      orderBy: {
        createdAt: 'desc',
      },
    });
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
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - amount
 *               - currency
 *               - description
 *               - type
 *             properties:
 *               amount: { type: 'number' }
 *               currency: { type: 'string' }
 *               description: { type: 'string' }
 *               type: { $ref: '#/components/schemas/TransactionType' }
 *               status: { type: 'string' }
 *               referenceId: { type: 'string' }
 *               notes: { type: 'string' }
 *     responses:
 *       201:
 *         description: The created fiat transaction.
 *       400:
 *         description: Bad request or missing fields.
 *       401:
 *         description: Authentication required.
 *       500:
 *         description: Server error.
 */
router.post('/', requireAuth, validateTransaction, async (req, res) => {
  try {
    const { amount, currency, description, type, status, referenceId, notes } = req.body;
    
    const newTransaction = await prismaClient.fiatTransaction.create({
      data: {
        amount: parseFloat(amount),
        currency,
        description,
        type,
        status,
        referenceId,
        notes,
        userId: req.user.id,
      },
    });
    res.status(201).json(newTransaction);
  } catch (error) {
    console.error("Failed to create fiat transaction:", error);
    res.status(500).json({ error: 'Failed to create fiat transaction' });
  }
});

router.post('/paypal/create-order', async (req, res) => {
  const { amount, currency = 'USD', description = 'KalaKrut Payment' } = req.body;
  const userId = req.user ? req.user.id : null;

  const amountNum = parseFloat(amount);
  const merchantEmail = process.env.PAYPAL_MERCHANT_EMAIL;
  const platformPayPalEmail = process.env.PLATFORM_PAYPAL_EMAIL;

  if (!merchantEmail || !platformPayPalEmail) {
    console.error('CRITICAL: PAYPAL_MERCHANT_EMAIL or PLATFORM_PAYPAL_EMAIL environment variable is not set.');
    return res.status(500).json({ 
      error: 'PayPal payment processing is not configured on the server.', 
      details: 'A required PayPal email address is missing in the server configuration.'
    });
  }

  if (Number.isNaN(amountNum) || amountNum <= 0) {
    return res.status(400).json({ error: 'A valid amount is required.' });
  }

  try {
    const accessToken = await getPayPalAccessToken();
    const total = amountNum.toFixed(2);
    const platformFee = ((amountNum * PLATFORM_FEE_PERCENT) / 100).toFixed(2);
    const creatorNet = (amountNum - Number(platformFee)).toFixed(2);

    const orderPayload = {
      intent: 'CAPTURE',
      purchase_units: [
        {
          description,
          amount: {
            currency_code: currency,
            value: total,
          },
          payee: {
            email_address: merchantEmail,
          },
          payment_instruction: {
            disbursement_mode: "INSTANT",
            platform_fees: [
              {
                amount: {
                  currency_code: currency,
                  value: platformFee,
                },
                payee: {
                  email_address: platformPayPalEmail,
                },
              },
            ],
          },
          custom_id: JSON.stringify({
            userId,
            platformFeePercent: PLATFORM_FEE_PERCENT,
            creatorNet,
          }),
        },
      ],
      application_context: {
        shipping_preference: 'NO_SHIPPING',
      },
    };

    const orderResponse = await fetch(`${getPayPalBaseUrl()}/v2/checkout/orders`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${accessToken}`,
      },
      body: JSON.stringify(orderPayload),
    });

    const orderData = await orderResponse.json();
    if (!orderResponse.ok) {
      const errorMessage = orderData?.details?.[0]?.description || orderData?.message || 'Failed to create PayPal order.';
      console.error('PayPal API error during order creation:', JSON.stringify(orderData, null, 2));
      return res.status(orderResponse.status).json({ error: errorMessage, details: orderData });
    }

    return res.status(200).json({
      orderId: orderData.id,
      platformFeePercent: PLATFORM_FEE_PERCENT,
      platformFee,
      creatorNet,
      settlement: getPlatformSettlementDetails(),
    });
  } catch (error) {
    console.error('Server-side error during PayPal order creation:', { message: error.message, fullError: error });
    const errorMessage = error?.message || 'Internal server error during order creation.';
    return res.status(500).json({ error: 'Failed to initiate PayPal transaction.', details: errorMessage });
  }
});

router.post('/paypal/capture-order', async (req, res) => {
  const { orderId, description = 'KalaKrut Fiat Payment' } = req.body;
  if (!orderId) {
    return res.status(400).json({ error: 'orderId is required.' });
  }

  let userForEmail = null;
  let customData = {};

  try {
    const accessToken = await getPayPalAccessToken();
    const captureResponse = await fetch(`${getPayPalBaseUrl()}/v2/checkout/orders/${orderId}/capture`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${accessToken}`,
      },
    });
    const captureData = await captureResponse.json();

    if (!captureResponse.ok) {
      const errorMessage = captureData?.details?.[0]?.description || captureData?.message || 'Failed to capture PayPal order.';
      console.error('PayPal API error during order capture:', JSON.stringify(captureData, null, 2));
      throw new Error(errorMessage);
    }

    const purchaseUnit = captureData?.purchase_units?.[0];
    const capture = purchaseUnit?.payments?.captures?.[0];
    
    if(purchaseUnit?.custom_id) {
        try {
            customData = JSON.parse(purchaseUnit.custom_id);
        } catch(e) {
            console.error("Failed to parse custom_id from PayPal capture", e);
            // Do not proceed if metadata is invalid
            throw new Error('Invalid order metadata.');
        }
    }
    
    // SECURED: Ownership check for non-anonymous orders.
    const orderUserId = customData.userId;
    if (orderUserId && (!req.user || req.user.id !== orderUserId)) {
        console.warn(`SECURITY ALERT: User ${req.user?.id || '(anonymous)'} attempted to capture a PayPal order belonging to user ${orderUserId}.`);
        return res.status(403).json({ error: 'Forbidden. You are not authorized to capture this order.' });
    }
    
    let user = null;
    if (orderUserId) {
        user = await prismaClient.user.findUnique({ where: { id: orderUserId } });
    }
    userForEmail = user;

    const amountValue = parseFloat(capture?.amount?.value || 0);
    const currency = capture?.amount?.currency_code || 'USD';
    const platformFee = (amountValue * PLATFORM_FEE_PERCENT) / 100;

    const savedTx = await prismaClient.fiatTransaction.create({
      data: {
        amount: amountValue,
        currency,
        description,
        type: TransactionType.INCOME,
        status: 'COMPLETED',
        referenceId: capture?.id || orderId,
        notes: `Platform fee ${PLATFORM_FEE_PERCENT}% = ${platformFee.toFixed(2)} ${currency}.`,
        userId: user ? user.id : null,
      },
    });

    if (user && user.email) {
        const subject = 'Your Transaction was Successful';
        const text = `Hello ${user.name}, your transaction of ${amountValue} ${currency} for \"${description}\" was successful. Transaction ID: ${savedTx.referenceId}`;
        const html = `<p>Hello ${user.name},</p><p>Your transaction of <strong>${amountValue} ${currency}</strong> for \"${description}\" was successful.</p><p>Transaction ID: <strong>${savedTx.referenceId}</strong></p>`;
        await sendEmail(user.email, subject, text, html);
    }

    return res.status(200).json({
      success: true,
      transaction: savedTx,
    });
  } catch (error) {
    console.error('PayPal capture-order error:', error);

    if (userForEmail && userForEmail.email) {
        const subject = 'Your Transaction Failed';
        const text = `Hello ${userForEmail.name}, we\'re sorry, but your recent transaction for \"${description}\" could not be completed. Please try again or contact support if the issue persists.`;
        const html = `<p>Hello ${userForEmail.name},</p><p>We\'re sorry, but your recent transaction for \"${description}\" could not be completed. Please try again or contact support if the issue persists.</p>`;
        await sendEmail(userForEmail.email, subject, text, html);
    }
    
    const errorMessage = error?.message || 'Internal server error during order capture.';
    return res.status(500).json({ error: errorMessage });
  }
});

module.exports = router;
