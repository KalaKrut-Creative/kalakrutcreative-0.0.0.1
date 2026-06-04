const express = require('express');
const { PrismaClient, TransactionType } = require('@prisma/client');
const { sendEmail } = require('../utils/email.js');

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
    throw new Error('PayPal credentials are not configured.');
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
    const errorText = await tokenResponse.text();
    throw new Error(`Failed to get PayPal token: ${errorText}`);
  }

  const tokenData = await tokenResponse.json();
  return tokenData.access_token;
};

// Middleware for basic validation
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
 *     summary: Retrieve a list of all fiat transactions
 *     description: Fetches all fiat transactions from the database, ordered by most recent.
 *     tags:
 *       - Fiat Transactions
 *     responses:
 *       200:
 *         description: A list of fiat transactions.
 *         content:
 *           application/json:
 *             schema:
 *               type: array
 *               items:
 *                 $ref: '#/components/schemas/FiatTransaction'
 *       500:
 *         description: Server error.
 */
router.get('/', async (req, res) => {
  try {
    const transactions = await prismaClient.fiatTransaction.findMany({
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
 *     summary: Create a new fiat transaction
 *     description: Adds a new fiat transaction to the database. This endpoint will be used by payment gateways like PayPal or Stripe in the future.
 *     tags:
 *       - Fiat Transactions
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
 *               amount:
 *                 type: number
 *                 description: The transaction amount.
 *               currency:
 *                 type: string
 *                 description: The currency code (e.g., 'USD').
 *               description:
 *                 type: string
 *                 description: A brief description of the transaction.
 *               type:
 *                 $ref: '#/components/schemas/TransactionType'
 *               status:
 *                 $ref: '#/components/schemas/TransactionStatus'
 *               referenceId:
 *                 type: string
 *                 description: The external ID from a payment provider (e.g., PayPal transaction ID).
 *               notes:
 *                 type: string
 *                 description: Internal notes for the transaction.
 *               userId:
 *                 type: string
 *                 description: The ID of the user associated with this transaction.
 *     responses:
 *       201:
 *         description: The created fiat transaction.
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/FiatTransaction'
 *       400:
 *         description: Bad request, invalid or missing data.
 *       500:
 *         description: Server error.
 */
router.post('/', validateTransaction, async (req, res) => {
  try {
    const { amount, currency, description, type, status, referenceId, notes, userId } = req.body;

    const newTransaction = await prismaClient.fiatTransaction.create({
      data: {
        amount: parseFloat(amount),
        currency,
        description,
        type,
        status,
        referenceId,
        notes,
        userId,
      },
    });
    res.status(201).json(newTransaction);
  } catch (error) {
    console.error("Failed to create fiat transaction:", error);
    res.status(500).json({ error: 'Failed to create fiat transaction' });
  }
});

router.post('/paypal/create-order', async (req, res) => {
  const { amount, currency = 'USD', description = 'KalaKrut Payment', userId } = req.body;
  const amountNum = parseFloat(amount);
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
          custom_id: JSON.stringify({
            userId: userId || null,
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
      // SURGICAL CHANGE: Extract the detailed error from PayPal's response.
      const errorMessage = orderData?.details?.[0]?.description || orderData?.message || 'Failed to create PayPal order.';
      console.error('PayPal API error during order creation:', JSON.stringify(orderData, null, 2));
      // Return the detailed error to the client.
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
    // This block catches server-side errors (e.g., network issues, credential problems).
    console.error('Server-side error during PayPal order creation:', error);
    const errorMessage = error?.message || 'Internal server error during order creation.';
    return res.status(500).json({ error: errorMessage });
  }
});

router.post('/paypal/capture-order', async (req, res) => {
  const { orderId, description = 'KalaKrut Fiat Payment', userId } = req.body;
  if (!orderId) {
    return res.status(400).json({ error: 'orderId is required.' });
  }

  let user = null;

  try {
    if (userId) {
        user = await prismaClient.user.findUnique({ where: { id: userId } });
    }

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

    const capture = captureData?.purchase_units?.[0]?.payments?.captures?.[0];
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
        userId,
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

    if (user && user.email) {
        const subject = 'Your Transaction Failed';
        const text = `Hello ${user.name}, we\'re sorry, but your recent transaction for \"${description}\" could not be completed. Please try again or contact support if the issue persists.`;
        const html = `<p>Hello ${user.name},</p><p>We\'re sorry, but your recent transaction for \"${description}\" could not be completed. Please try again or contact support if the issue persists.</p>`;
        await sendEmail(user.email, subject, text, html);
    }
    
    const errorMessage = error?.message || 'Internal server error during order capture.';
    return res.status(500).json({ error: errorMessage });
  }
});

module.exports = router;
