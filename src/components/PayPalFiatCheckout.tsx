import React from 'react';
import { PayPalButtons, PayPalScriptProvider } from '@paypal/react-paypal-js';
import { API_BASE_URL, PAYPAL_CLIENT_ID, PLATFORM_BANK_ACCOUNT, PLATFORM_FEE_PERCENT, PLATFORM_WALLET_ADDRESS } from '@/config';

interface PayPalFiatCheckoutProps {
  amount: number;
  currency: string;
  description: string;
  userId?: string;
  token?: string;
  onSuccess: (data: any) => void;
  onError: (message: string) => void;
}

const PayPalFiatCheckout: React.FC<PayPalFiatCheckoutProps> = ({
  amount,
  currency,
  description,
  userId,
  token,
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

      <PayPalScriptProvider options={{ 'client-id': PAYPAL_CLIENT_ID, currency, intent: 'capture', components: 'buttons' }}>
        <PayPalButtons
          style={{ layout: 'vertical' }}
          createOrder={async () => {
            if (!token) {
                onError('Authentication token not found. Please log in again.');
                throw new Error('Auth token not found');
            }

            try {
              const response = await fetch(`${API_BASE_URL}/api/fiat-transactions/paypal/create-order`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'Authorization': `Bearer ${token}`
                },
                body: JSON.stringify({ amount: amount.toFixed(2), currency, description, userId }),
              });
              
              if (!response.ok) {
                let errorDetail = 'Failed to create PayPal order.';
                try {
                    const data = await response.json();
                    errorDetail = data.details?.[0]?.description || data.message || errorDetail;
                } catch (e) {
                    errorDetail = response.statusText;
                }
                throw new Error(errorDetail);
              }

              const data = await response.json();
              if (!data.orderId) {
                throw new Error('Failed to retrieve order ID from PayPal.');
              }

              return data.orderId;
            } catch (error) {
              onError(error instanceof Error ? error.message : 'An unknown error occurred.');
              throw error;
            }
          }}
          onApprove={async (data) => {
            if (!token) {
                onError('Authentication token not found. Please log in again.');
                throw new Error('Auth token not found');
            }

            try {
              const response = await fetch(`${API_BASE_URL}/api/fiat-transactions/paypal/capture-order`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'Authorization': `Bearer ${token}`
                },
                body: JSON.stringify({ orderId: data.orderID, description, userId }),
              });
              const result = await response.json();
              if (!response.ok || !result.success) {
                const errorDetail = result.details?.[0]?.description || result.message || 'Failed to capture PayPal payment.';
                throw new Error(errorDetail);
              }
              onSuccess(result);
            } catch (error) {
                onError(error instanceof Error ? error.message : 'An unknown error occurred during capture.');
            }
          }}
          onError={(err) => {
            onError(err instanceof Error ? err.message : 'PayPal checkout error');
          }}
        />
      </PayPalScriptProvider>
    </div>
  );
};

export default PayPalFiatCheckout;
