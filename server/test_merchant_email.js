// A self-contained script to test ONLY the PayPal merchant email configuration.

require('dotenv').config({ path: require('path').resolve(__dirname, './.env') });
const https = require('https');

const getPayPalBaseUrl = () => process.env.PAYPAL_API_BASE_URL || 'https://api-m.sandbox.paypal.com';

async function getAccessToken() {
    const clientId = process.env.PAYPAL_CLIENT_ID;
    const clientSecret = process.env.PAYPAL_SECRET;

    if (!clientId || !clientSecret) {
        throw new Error("PAYPAL_CLIENT_ID or PAYPAL_SECRET not found in /server/.env");
    }

    const auth = Buffer.from(`${clientId}:${clientSecret}`).toString('base64');
    const url = new URL(`${getPayPalBaseUrl()}/v1/oauth2/token`);

    const options = {
        method: 'POST',
        headers: {
            'Authorization': `Basic ${auth}`,
            'Content-Type': 'application/x-www-form-urlencoded',
        },
    };

    return new Promise((resolve, reject) => {
        const req = https.request(url, options, (res) => {
            let data = '';
            res.on('data', (chunk) => { data += chunk; });
            res.on('end', () => {
                if (res.statusCode === 200) {
                    resolve(JSON.parse(data).access_token);
                } else {
                    reject(`Authentication failed with status ${res.statusCode}: ${data}`);
                }
            });
        });
        req.on('error', (e) => reject(`Request error: ${e.message}`));
        req.write('grant_type=client_credentials');
        req.end();
    });
}

async function createTestOrder(accessToken) {
    const merchantEmail = process.env.PAYPAL_MERCHANT_EMAIL?.trim();

    if (!merchantEmail) {
        throw new Error("CRITICAL: PAYPAL_MERCHANT_EMAIL is not set in your /server/.env file. This test cannot proceed.");
    }

    console.log(`--- Testing Order Creation with Merchant Email: ${merchantEmail} ---`);

    const orderPayload = {
        intent: 'CAPTURE',
        purchase_units: [
            {
                description: 'Merchant Email Test Order',
                amount: { currency_code: 'USD', value: '1.00' },
                payee: { email_address: merchantEmail },
            },
        ],
    };

    const url = new URL(`${getPayPalBaseUrl()}/v2/checkout/orders`);
    const options = {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${accessToken}`,
        },
    };

    return new Promise((resolve, reject) => {
        const req = https.request(url, options, (res) => {
            let data = '';
            res.on('data', (chunk) => { data += chunk; });
            res.on('end', () => {
                let jsonData;
                try {
                    jsonData = JSON.parse(data);
                } catch (e) {
                    return reject(`PayPal returned a non-JSON response. Status: ${res.statusCode}. Body: ${data}`);
                }

                if (res.statusCode >= 200 && res.statusCode < 300) {
                    console.log('✅ Order Creation API call SUCCEEDED.', JSON.stringify(jsonData, null, 2));
                    resolve(jsonData);
                } else {
                    console.error('❌ Order Creation API call FAILED.', JSON.stringify(jsonData, null, 2));
                    reject(`Order creation failed. This strongly suggests an issue with the PAYPAL_MERCHANT_EMAIL or its link to your Client ID.`);
                }
            });
        });
        req.on('error', (e) => reject(`Request error during order creation: ${e.message}`));
        req.write(JSON.stringify(orderPayload));
        req.end();
    });
}

async function runMerchantTest() {
    try {
        console.log("Authenticating with PayPal...");
        const accessToken = await getAccessToken();
        console.log("Authentication successful. Now creating test order...");
        await createTestOrder(accessToken);
        console.log("\n--- MERCHANT EMAIL TEST SUCCEEDED ---");
        console.log("This confirms your PAYPAL_MERCHANT_EMAIL is valid and correctly configured for receiving payments.");
    } catch (error) {
        console.error("\n--- MERCHANT EMAIL TEST FAILED ---");
        console.error(error.toString());
    }
}

runMerchantTest();
