const paypal = require('@paypal/payouts-sdk');

// Sets up the PayPal environment. Uses Sandbox for development, can be switched to Live.
function environment() {
    const clientId = process.env.PAYPAL_CLIENT_ID;
    const clientSecret = process.env.PAYPAL_SECRET;

    if (!clientId || !clientSecret) {
        console.error("FATAL: PayPal client ID or secret is not set in environment variables.");
        throw new Error("PayPal credentials are not configured.");
    }

    // Using the SandboxEnvironment for testing purposes.
    return new paypal.core.SandboxEnvironment(clientId, clientSecret);
}

// Returns an HTTP client for making API calls.
function client() {
    return new paypal.core.PayPalHttpClient(environment());
}

/**
 * Creates and executes a PayPal payout to a single recipient.
 * @param {string} recipientEmail The recipient's PayPal email address.
 * @param {string} amount The amount to pay (e.g., "100.00").
 * @param {string} currency The currency code (e.g., "USD").
 * @param {string} bookingId A unique identifier for the transaction, like a booking ID, to ensure idempotency.
 * @returns {Promise<object>} The result of the PayPal payout API call.
 */
async function createPaypalPayout(recipientEmail, amount, currency, bookingId) {
    const requestBody = {
        sender_batch_header: {
            sender_batch_id: `KalaKrut_Payout_${bookingId}`,
            email_subject: "You have a new payout from KalaKrut!",
            email_message: `You have received a payment of ${amount} ${currency}. Log in to your PayPal account to see the details.`
        },
        items: [
            {
                recipient_type: 'EMAIL',
                amount: {
                    value: amount,
                    currency: currency
                },
                note: "Thank you for your creative work!",
                receiver: recipientEmail,
                sender_item_id: `item_${bookingId}`
            }
        ]
    };

    const request = new paypal.payouts.PayoutsPostRequest();
    request.requestBody(requestBody);

    console.log(`Attempting PayPal payout for booking ${bookingId} to ${recipientEmail} for ${amount} ${currency}...`);

    try {
        const response = await client().execute(request);
        console.log("PayPal Payout API Response:", JSON.stringify(response, null, 2));
        
        // The immediate response status is often PENDING/SUCCESS. 
        // The batch status is what confirms the payout is processing.
        if (response.statusCode !== 201) {
             throw new Error(`PayPal API responded with status code ${response.statusCode}`);
        }

        return response.result;
    } catch (error) {
        console.error("Error executing PayPal payout:", error);
        // We re-throw the error to be handled by the calling route, which will manage the DB transaction.
        throw error; 
    }
}

module.exports = { createPaypalPayout };