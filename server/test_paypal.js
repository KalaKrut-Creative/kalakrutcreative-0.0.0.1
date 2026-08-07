// A self-contained script to test PayPal credentials without running the full application.

require('dotenv').config({ path: require('path').resolve(__dirname, './.env') });
const https = require('https');

async function testPayPalCredentials() {
    const clientId = process.env.PAYPAL_CLIENT_ID;
    const clientSecret = process.env.PAYPAL_SECRET;

    if (!clientId || !clientSecret) {
        console.error("--- PAYPAL TEST FAILED ---");
        console.error("Error: PAYPAL_CLIENT_ID or PAYPAL_SECRET not found in your .env file.");
        console.error("Please ensure the /server/.env file is correctly configured.");
        return;
    }

    console.log("--- Testing PayPal Credentials with Node.js ---");
    console.log(`Client ID loaded: ${clientId.substring(0, 5)}...${clientId.substring(clientId.length - 4)}`);

    const postData = 'grant_type=client_credentials';
    const auth = Buffer.from(`${clientId}:${clientSecret}`).toString('base64');

    const options = {
        hostname: 'api-m.sandbox.paypal.com',
        port: 443,
        path: '/v1/oauth2/token',
        method: 'POST',
        headers: {
            'Accept': 'application/json',
            'Accept-Language': 'en_US',
            'Authorization': `Basic ${auth}`,
            'Content-Type': 'application/x-www-form-urlencoded',
            'Content-Length': Buffer.byteLength(postData)
        }
    };

    const req = https.request(options, (res) => {
        let data = '';
        res.on('data', (chunk) => {
            data += chunk;
        });

        res.on('end', () => {
            if (res.statusCode === 200) {
                console.log("\n--- PAYPAL TEST SUCCEEDED ---");
                console.log("Successfully obtained access token from PayPal. Your credentials are correct.");
            } else {
                console.error("\n--- PAYPAL TEST FAILED ---");
                console.error(`Status Code: ${res.statusCode}`);
                console.error("Error Response from PayPal:", data);
                console.error("\nThis confirms the credentials in /server/.env are being rejected by PayPal.");
            }
        });
    });

    req.on('error', (e) => {
        console.error("\n--- PAYPAL TEST FAILED ---");
        console.error(`A network or request error occurred: ${e.message}`);
    });

    req.write(postData);
    req.end();
}

testPayPalCredentials();
