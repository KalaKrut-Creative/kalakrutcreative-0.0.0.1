
import React, { useState } from 'react';
import { X, CreditCard, Loader2, CheckCircle, AlertTriangle } from 'lucide-react';
import TokenExchange from './TokenExchange'; 
import { Balances } from '../contexts/WalletContext';

interface DualPaymentModalProps {
  isOpen: boolean;
  onClose: () => void;
  serviceName: string;
  serviceCost: number;
}

const DualPaymentModal: React.FC<DualPaymentModalProps> = ({ isOpen, onClose, serviceName, serviceCost }) => {
  const [paymentMethod, setPaymentMethod] = useState<'fiat' | 'crypto'>('fiat');
  const [transactionState, setTransactionState] = useState<'idle' | 'pending' | 'success' | 'error'>('idle');
  const [cryptoDetails, setCryptoDetails] = useState<any>(null);

  const handleCryptoTransactionStart = (details: any) => {
    setCryptoDetails(details);
    setTransactionState('pending');
    // Simulate crypto transaction
    setTimeout(() => {
      // In a real app, you would interact with a wallet/blockchain here
      setTransactionState('success');
    }, 3000);
  };

  const handleFiatPayment = (e: React.FormEvent) => {
    e.preventDefault();
    setTransactionState('pending');
    // Simulate fiat payment processing
    setTimeout(() => {
      setTransactionState('success');
    }, 2000);
  };

  if (!isOpen) return null;

  const renderContent = () => {
    switch (transactionState) {
      case 'pending':
        return (
          <div className="flex flex-col items-center justify-center h-48">
            <Loader2 className="w-12 h-12 text-kala-secondary animate-spin" />
            <p className="mt-4 text-lg text-white font-semibold">Processing Transaction...</p>
            <p className="text-sm text-kala-400">Please wait</p>
          </div>
        );
      case 'success':
        return (
          <div className="flex flex-col items-center justify-center h-48 text-center">
            <CheckCircle className="w-16 h-16 text-green-500" />
            <p className="mt-4 text-xl text-white font-bold">Payment Successful!</p>
            <p className="text-sm text-kala-300">Your purchase of {serviceName} is complete.</p>
             <button onClick={onClose} className="mt-6 bg-kala-secondary text-kala-900 font-bold py-2 px-6 rounded-lg">Done</button>
          </div>
        );
      case 'error':
        return (
          <div className="flex flex-col items-center justify-center h-48 text-center">
            <AlertTriangle className="w-16 h-16 text-red-500" />
            <p className="mt-4 text-xl text-white font-bold">Payment Failed</p>
            <p className="text-sm text-red-300">Something went wrong. Please try again.</p>
            <button onClick={() => setTransactionState('idle')} className="mt-6 bg-red-500 text-white font-bold py-2 px-6 rounded-lg">Try Again</button>
          </div>
        );
      case 'idle':
      default:
        return (
          <div>
            <div className="p-6 border-b border-kala-700">
              <h3 className="text-2xl font-bold text-white">{serviceName}</h3>
              <p className="text-kala-400">Total Cost: <span className="text-kala-secondary font-bold">${serviceCost.toFixed(2)}</span></p>
            </div>
            
            <div className="p-6">
              <div className="mb-6">
                <label className="text-sm font-bold text-kala-300 mb-2 block">Choose Payment Method</label>
                <div className="flex rounded-lg border border-kala-600 overflow-hidden">
                  <button 
                    onClick={() => setPaymentMethod('fiat')} 
                    className={`w-1/2 py-3 text-sm font-bold transition-colors ${paymentMethod === 'fiat' ? 'bg-kala-secondary text-kala-900' : 'bg-kala-800 text-kala-300 hover:bg-kala-700'}`}>
                    Pay with Card (Fiat)
                  </button>
                  <button 
                    onClick={() => setPaymentMethod('crypto')} 
                    className={`w-1/2 py-3 text-sm font-bold transition-colors ${paymentMethod === 'crypto' ? 'bg-kala-secondary text-kala-900' : 'bg-kala-800 text-kala-300 hover:bg-kala-700'}`}>
                    Pay with Crypto
                  </button>
                </div>
              </div>

              {paymentMethod === 'fiat' ? (
                <form onSubmit={handleFiatPayment}>
                  <div className="space-y-4">
                     <div>
                        <label htmlFor="card-number" className="text-xs text-kala-400">Card Number</label>
                        <input type="text" id="card-number" placeholder="**** **** **** ****" className="w-full bg-kala-800 border border-kala-600 rounded p-2 text-white mt-1" />
                    </div>
                    <div className="flex gap-4">
                        <div className="w-1/2">
                            <label htmlFor="expiry" className="text-xs text-kala-400">Expiry</label>
                            <input type="text" id="expiry" placeholder="MM/YY" className="w-full bg-kala-800 border border-kala-600 rounded p-2 text-white mt-1" />
                        </div>
                        <div className="w-1/2">
                            <label htmlFor="cvc" className="text-xs text-kala-400">CVC</label>
                            <input type="text" id="cvc" placeholder="123" className="w-full bg-kala-800 border border-kala-600 rounded p-2 text-white mt-1" />
                        </div>
                    </div>
                  </div>
                  <button type="submit" className="w-full mt-6 bg-kala-secondary text-kala-900 font-bold py-3 rounded-lg flex items-center justify-center gap-2">
                    <CreditCard className="w-5 h-5" /> Pay ${serviceCost.toFixed(2)}
                  </button>
                </form>
              ) : (
                <TokenExchange 
                  onClose={onClose} 
                  isDualMode={true} 
                  onStartTransaction={handleCryptoTransactionStart}
                />
              )}
            </div>
          </div>
        );
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm">
      <div className="bg-kala-800 border border-kala-700 rounded-2xl w-full max-w-md shadow-xl relative">
         <button onClick={onClose} className="absolute top-4 right-4 text-kala-500 hover:text-white">
            <X className="w-6 h-6" />
          </button>
        {renderContent()}
      </div>
    </div>
  );
};

export default DualPaymentModal;
