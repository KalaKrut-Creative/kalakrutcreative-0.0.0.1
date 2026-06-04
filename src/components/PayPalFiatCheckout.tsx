import React from 'react';
import { PayPalButtons, PayPalScriptProvider } from '@paypal/react-paypal-js';
import { API_BASE_URL, PAYPAL_CLIENT_ID, PLATFORM_BANK_ACCOUNT, PLATFORM_FEE_PERCENT, PLATFORM_WALLET_ADDRESS } from '@/config';

// The props interface is updated to make the onSuccess callback more powerful
// and the currency prop is now mandatory.
interface PayPalFiatCheckoutProps {
  amount: number;
  currency: string; // Made currency a required prop
  description: string;
  userId?: string; // Kept for other use cases
  onSuccess: (data: any) => void; // Will now pass the full capture data object
  onError: (message: string) => void;
}

const PayPalFiatCheckout: React.FC<PayPalFiatCheckoutProps> = ({
  amount,
  currency,
  description,
  userId, // Kept for other use cases
  onSuccess,
  onError,
}) => {
  if (!PAYPAL_CLIENT_ID) {
    return (
      <div className="text-xs text-yellow-300 bg-yellow-900/20 border border-yellow-500/30 rounded-lg p-3">
        <strong>PayPal Checkout is not available.</strong>
        <p className="mt-1">The <code>VITE_PAYPAL_CLIENT_ID</code> environment variable was not set. This must be present to enable PayPal payments.</p>
      </div>
    );
  }

  // All UI elements are preserved exactly as they were.
  const platformFee = ((amount * PLATFORM_FEE_PERCENT) / 100).toFixed(2);
  const netAfterFee = (amount - Number(platformFee)).toFixed(2);

  return (
    <div className="space-y-3">
      <div className="text-xs bg-kala-900/40 border border-kala-700 rounded-lg p-3 text-kala-300">
        <p>
          Platform fee: <span className="font-bold">{PLATFORM_FEE_PERCENT}%</span> ({platformFee} {currency})
        </p>
        <p>
          Net to counterparty: <span className="font-bold">{netAfterFee} {currency}</span>
        </p>
        <p className="mt-1 text-kala-400">
          Settlement targets: wallet={PLATFORM_WALLET_ADDRESS}, bank={PLATFORM_BANK_ACCOUNT}
        </p>
      </div>

      <PayPalScriptProvider options={{ clientId: PAYPAL_CLIENT_ID, currency, intent: 'capture' }}>
        <PayPalButtons
          style={{ layout: 'vertical' }}
          createOrder={async () => {
            try {
              const response = await fetch(`${API_BASE_URL}/api/fiat-transactions/paypal/create-order`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ amount, currency, description, userId }),
              });
              const data = await response.json();
              if (!response.ok || !data.orderId) {
                // SURGICAL CHANGE: Stringify the entire error response to see the raw error.
                throw new Error(JSON.stringify(data, null, 2));
              }
              return data.orderId;
            } catch (error) {
              // This will now re-throw the stringified error, so we can see it in the UI.
              throw error;
            }
          }}
          onApprove={async (data) => {
            const response = await fetch(`${API_BASE_URL}/api/fiat-transactions/paypal/capture-order`, {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              // The body here includes the critical orderId, and the optional userId for other use cases
              body: JSON.stringify({ orderId: data.orderID, description, userId }),
            });
            const result = await response.json();
            if (!response.ok || !result.success) {
              onError(result.error || 'Failed to capture PayPal payment.');
              return;
            }
            onSuccess(result);
          }}
          onError={(err) => {
            // This will now display the stringified error object in the UI.
            onError(err instanceof Error ? err.message : 'PayPal checkout error');
          }}
        />
      </PayPalScriptProvider>
    </div>
  );
};

export default PayPalFiatCheckout;
