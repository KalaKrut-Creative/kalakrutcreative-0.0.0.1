import React, { useMemo } from 'react';
import { useToast } from '@/contexts/ToastContext';
import { Loader2, Download, CheckCircle, X } from 'lucide-react';

interface UrgentBookingWorkReviewModalProps {
  isOpen: boolean;
  onClose: () => void;
  onApprove: () => void;
  booking: {
    workSubmissionUrl?: string | null | string[];
  };
  isApproving: boolean;
}

const UrgentBookingWorkReviewModal: React.FC<UrgentBookingWorkReviewModalProps> = ({ isOpen, onClose, onApprove, booking, isApproving }) => {
  const { notify } = useToast();

  const workSubmissionUrls = useMemo(() => {
    const data = booking.workSubmissionUrl;
    if (!data) return [];

    if (Array.isArray(data)) {
        return data.flat().filter(url => typeof url === 'string');
    }

    if (typeof data === 'string') {
        try {
            const parsed = JSON.parse(data);
            if (Array.isArray(parsed)) {
                return parsed.flat().filter(url => typeof url === 'string');
            }
            return [String(parsed)];
        } catch (e) {
            return [data];
        }
    }

    return [];
  }, [booking.workSubmissionUrl]);


  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black bg-opacity-70 z-50 flex justify-center items-center" onClick={onClose}>
      <div className="bg-kala-800 border border-kala-700 rounded-2xl shadow-2xl w-full max-w-lg text-white flex flex-col" onClick={e => e.stopPropagation()}>
        <header className="p-4 flex justify-between items-center border-b border-kala-700">
          <h2 className="text-xl font-bold">Review Submitted Work</h2>
          <button onClick={onClose} className="text-kala-400 hover:text-white">
            <X size={24} />
          </button>
        </header>

        <div className="p-6 space-y-4">
          <p className="text-sm text-kala-300">
            The artist has submitted the following work for your review. Please download the file(s) and verify the deliverables before releasing the payment.
          </p>
          
          {workSubmissionUrls.length > 0 ? (
            <div className="bg-kala-900/50 p-3 rounded-lg">
              <h3 className="text-sm font-medium text-kala-200 mb-2">Download Links:</h3>
              <ul className="space-y-2">
                {workSubmissionUrls.map((url, index) => (
                  <li key={index}>
                    <a 
                      href={url}
                      target="_blank" 
                      rel="noopener noreferrer" 
                      className="flex items-center gap-2 text-purple-400 hover:text-purple-300 bg-kala-700/50 p-2 rounded-lg transition-colors duration-200"
                    >
                      <Download size={16} />
                      <span className="truncate">{`File ${index + 1}: ${decodeURIComponent(url.split('/').pop()?.split('?')[0] || '')}`}</span>
                    </a>
                  </li>
                ))}
              </ul>
            </div>
          ) : (
            <p className='text-center text-kala-500'>No work files have been submitted yet.</p>
          )}
        </div>

        <footer className="p-4 border-t border-kala-700 flex justify-end items-center gap-3">
            <p className="text-sm text-kala-400 mr-auto">Approval will release the payment to the artist.</p>
            <button onClick={onClose} className="px-4 py-2 text-sm font-semibold text-kala-300 rounded-lg hover:bg-kala-700">Cancel</button>
            <button 
                onClick={onApprove}
                disabled={isApproving || workSubmissionUrls.length === 0}
                className="bg-green-600 text-white px-6 py-2 rounded-lg flex items-center gap-2 disabled:opacity-50"
            >
                {isApproving ? <Loader2 className="animate-spin" size={16}/> : <CheckCircle size={16}/>}
                Approve & Release Payment
            </button>
        </footer>
      </div>
    </div>
  );
};

export default UrgentBookingWorkReviewModal;
