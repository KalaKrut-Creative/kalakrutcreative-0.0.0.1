import React, { useState, useEffect } from 'react';
import { X, DollarSign, Zap, ShieldAlert, Info } from 'lucide-react';
import { useToast } from '../contexts/ToastContext';
import { Milestone, UrgentBookingRequestDetails } from '../types';
import { format } from 'date-fns';

interface UrgentBookingFormProps {
  artistName: string;
  onClose: () => void;
  onSubmit: (details: UrgentBookingRequestDetails) => void;
}

const UrgentBookingForm: React.FC<UrgentBookingFormProps> = ({ artistName, onClose, onSubmit }) => {
  const { notify } = useToast();
  const [eventName, setEventName] = useState('');
  const [daysUntilEvent, setDaysUntilEvent] = useState('3');
  const [eventStartDateTime, setEventStartDateTime] = useState('');
  const [eventEndDateTime, setEventEndDateTime] = useState('');
  const [totalRate, setTotalRate] = useState('');
  const [currency, setCurrency] = useState<'USD' | 'EUR' | 'INR' | 'ETH' | 'KALA' | 'MATIC'>('USD');
  const [paymentType, setPaymentType] = useState<'Lump Sum' | 'Milestone Based'>('Milestone Based');
  const [message, setMessage] = useState('');
  const [serviceAgreement, setServiceAgreement] = useState('');
  const [editedAgreement, setEditedAgreement] = useState('');
  const [venue, setVenue] = useState('');

  const advanceAmount = paymentType === 'Milestone Based' && totalRate ? (parseFloat(totalRate) * 0.5).toFixed(2) : totalRate;
  const finalPayout = paymentType === 'Milestone Based' && totalRate ? (parseFloat(totalRate) * 0.5).toFixed(2) : '0.00';

  useEffect(() => {
    const generateAgreement = () => {
      const rate = totalRate || '0';
      const event = eventName || '[Event Name]';
      const days = daysUntilEvent || '[Number of Days]';
      const formattedStartTime = eventStartDateTime ? format(new Date(eventStartDateTime), 'PPP p') : '[Date and Time TBD]';
      const milestonesText = paymentType === 'Milestone Based'
        ? `Payment will be milestone-based, with a 50% advance (${(parseFloat(rate) * 0.5).toFixed(2)} ${currency}) and a 50% final payout (${(parseFloat(rate) * 0.5).toFixed(2)} ${currency}).`
        : `Payment will be a 100% final payment of ${rate} ${currency} upon completion.`

      const agreement = `This Urgent Booking Agreement is made on ${new Date().toLocaleDateString()}.

Parties:
- The Proposer (You)
- The Recipient: ${artistName}

Terms:
1.  **Service:** ${artistName} agrees to perform at the event titled "${event}".
2.  **Date & Time:** The event will take place in approximately ${days} days, with a scheduled start on ${formattedStartTime}.
3.  **Venue:** ${venue || '[Venue TBD]'}
4.  **Payment:** The total compensation is ${rate} ${currency}. ${milestonesText}
5.  **Nature of Agreement:** This is a trust-based, accelerated agreement. It bypasses standard administrative review to ensure speed. Both parties agree to communicate clearly and act in good faith. The platform will not mediate disputes unless there is a clear violation of our Terms of Service.
6.  **Cancellation:** Terms of cancellation are as per the standard platform policy.

By proceeding, you acknowledge and agree to these terms.`;
      setServiceAgreement(agreement);
      setEditedAgreement(agreement);
    };
    generateAgreement();
  }, [eventName, daysUntilEvent, eventStartDateTime, venue, totalRate, currency, artistName, paymentType]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!eventName || !totalRate || !eventStartDateTime || !eventEndDateTime) {
      notify('Please fill in all required fields, including start and end times.', 'error');
      return;
    }

    const defaultMilestones: Milestone[] = [
      { id: 'u1', task: 'Advance Booking', percentage: 50, status: 'Pending' },
      { id: 'u2', task: 'Final Payout', percentage: 50, status: 'Pending' },
    ];

    onSubmit({
      eventName,
      daysUntilEvent,
      eventDate: new Date(eventStartDateTime),
      eventStartDateTime: new Date(eventStartDateTime),
      eventEndDateTime: new Date(eventEndDateTime),
      totalRate: parseFloat(totalRate),
      currency,
      paymentType,
      milestones: paymentType === 'Milestone Based' ? defaultMilestones : [],
      message,
      artistName,
      serviceAgreement: editedAgreement,
      venue
    });
  };

  return (
    <div className="fixed inset-0 bg-black bg-opacity-70 z-50 flex items-center justify-center p-4 animate-fade-in">
      <div className="bg-kala-800 border border-kala-700 rounded-2xl shadow-2xl w-full max-w-2xl relative overflow-hidden">
        <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-red-500 to-orange-500"></div>

        <button
          onClick={onClose}
          className="absolute top-4 right-4 text-kala-500 hover:text-white transition-colors"
        >
          <X size={24} />
        </button>

        <div className="p-8 max-h-[90vh] overflow-y-auto">
          <div className="flex items-center gap-3 mb-2">
            <Zap className="text-red-500" size={28} />
            <h2 className="text-2xl font-bold text-white">Urgent Booking Request</h2>
          </div>
          <p className="text-kala-400 mb-6">
            Requesting <span className="font-bold text-white">{artistName}</span> for an event in the next 0-6 days.
          </p>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="text-sm font-bold text-kala-300 mb-2 block">Event Name</label>
              <input
                type="text"
                value={eventName}
                onChange={(e) => setEventName(e.target.value)}
                placeholder="e.g., 'Warehouse Rave'"
                className="w-full bg-kala-900 border border-kala-700 rounded-lg px-4 py-2.5 text-white focus:ring-1 focus:ring-red-500 outline-none"
              />
            </div>

            <div>
              <label className="text-sm font-bold text-kala-300 mb-2 block">Venue</label>
              <input
                type="text"
                value={venue}
                onChange={(e) => setVenue(e.target.value)}
                placeholder="e.g., 'The Sound Garden'"
                className="w-full bg-kala-900 border border-kala-700 rounded-lg px-4 py-2.5 text-white focus:ring-1 focus:ring-red-500 outline-none"
              />
            </div>

            <div>
              <label htmlFor="days" className="text-sm font-bold text-kala-300 mb-2 block">Days Until Event (Approx.)</label>
              <select
                id="days"
                value={daysUntilEvent}
                onChange={(e) => setDaysUntilEvent(e.target.value)}
                className="w-full bg-kala-900 border border-kala-700 rounded-lg px-4 py-2.5 text-white focus:ring-1 focus:ring-red-500 outline-none appearance-none"
              >
                {[...Array(7).keys()].map((i) => (
                  <option key={i} value={i}>{i} day{i !== 1 && 's'}</option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                    <label htmlFor="start-time" className="text-sm font-bold text-kala-300 mb-2 block">Event Start Time</label>
                    <input
                    id="start-time"
                    type="datetime-local"
                    value={eventStartDateTime}
                    onChange={(e) => setEventStartDateTime(e.target.value)}
                    className="w-full bg-kala-900 border border-kala-700 rounded-lg px-4 py-2.5 text-white focus:ring-1 focus:ring-red-500 outline-none"
                    />
                </div>
                <div>
                    <label htmlFor="end-time" className="text-sm font-bold text-kala-300 mb-2 block">Event End Time</label>
                    <input
                    id="end-time"
                    type="datetime-local"
                    value={eventEndDateTime}
                    onChange={(e) => setEventEndDateTime(e.target.value)}
                    className="w-full bg-kala-900 border border-kala-700 rounded-lg px-4 py-2.5 text-white focus:ring-1 focus:ring-red-500 outline-none"
                    />
                </div>
            </div>

            <div>
              <label className="text-sm font-bold text-kala-300 mb-2 block">Total Rate ({currency})</label>
              <div className="relative">
                <DollarSign className="absolute left-3 top-1/2 -translate-y-1/2 text-kala-500" size={18} />
                <input
                  type="number"
                  value={totalRate}
                  onChange={(e) => setTotalRate(e.target.value)}
                  placeholder="e.g., 2000"
                  className="w-full bg-kala-900 border border-kala-700 rounded-lg pl-10 pr-4 py-2.5 text-white focus:ring-1 focus:ring-red-500 outline-none"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="text-sm font-bold text-kala-300 mb-2 block">Currency</label>
                <select
                  value={currency}
                  onChange={(e) => setCurrency(e.target.value as 'USD' | 'EUR' | 'INR' | 'ETH' | 'KALA' | 'MATIC')}
                  className="w-full bg-kala-900 border border-kala-700 rounded-lg px-4 py-2.5 text-white focus:ring-1 focus:ring-red-500 outline-none"
                >
                  <option value="USD">USD</option>
                  <option value="EUR">EUR</option>
                  <option value="INR">INR</option>
                  <option value="ETH">ETH</option>
                  <option value="KALA">KALA</option>
                  <option value="MATIC">MATIC</option>
                </select>
              </div>
              <div>
                <label className="text-sm font-bold text-kala-300 mb-2 block">Payment Type</label>
                <select
                  value={paymentType}
                  onChange={(e) => setPaymentType(e.target.value as 'Lump Sum' | 'Milestone Based')}
                  className="w-full bg-kala-900 border border-kala-700 rounded-lg px-4 py-2.5 text-white focus:ring-1 focus:ring-red-500 outline-none"
                >
                  <option value="Milestone Based">Milestone Based</option>
                  <option value="Lump Sum">Lump Sum</option>
                </select>
              </div>
            </div>

            {paymentType === 'Milestone Based' ? (
              <div className="grid grid-cols-2 gap-4 text-center bg-kala-900/50 p-3 rounded-lg border border-kala-700">
                <div>
                  <div className="text-lg font-bold text-green-400">{currency} {advanceAmount}</div>
                  <div className="text-xs text-kala-400">50% Advance Booking</div>
                </div>
                <div>
                  <div className="text-lg font-bold text-white">{currency} {finalPayout}</div>
                  <div className="text-xs text-kala-400">50% Final Payout</div>
                </div>
              </div>
            ) : (
              <div className="text-center bg-kala-900/50 p-3 rounded-lg border border-kala-700">
                  <div className="text-lg font-bold text-white">{currency} {totalRate || '0.00'}</div>
                  <div className="text-xs text-kala-400">100% Final Payment</div>
              </div>
            )}

            <div className="space-y-3 pt-2">
              <div className="bg-kala-900/50 p-3 rounded-lg border border-orange-500/30 flex items-start gap-3">
                <Info className="text-orange-400 flex-shrink-0 mt-1" size={16} />
                <div>
                    <h3 className="font-semibold text-sm text-orange-300">Fast Track Flow</h3>
                    <p className="text-xs text-kala-400">This flow is for minimal negotiation. Please be clear and concise.</p>
                </div>
              </div>
              <div className="bg-kala-900/50 p-3 rounded-lg border border-red-500/30 flex items-start gap-3">
                <ShieldAlert className="text-red-400 flex-shrink-0 mt-1" size={16} />
                 <div>
                    <h3 className="font-semibold text-sm text-red-300">Trust-Based Agreement</h3>
                    <p className="text-xs text-kala-400">Urgent bookings bypass Admin review. The platform will not mediate disputes unless there is a clear violation of our Terms of Service.</p>
                </div>
              </div>
            </div>

            <div>
                <label className="text-sm font-bold text-kala-300 mb-2 block">AI-Generated Service Agreement (Editable)</label>
                <textarea
                    value={editedAgreement}
                    onChange={(e) => setEditedAgreement(e.target.value)}
                    className="w-full bg-kala-900 border border-kala-700 rounded-lg px-4 py-2.5 text-kala-300 text-xs focus:ring-1 focus:ring-red-500 outline-none"
                    rows={7}
                ></textarea>
            </div>

            <div>
              <label className="text-sm font-bold text-kala-300 mb-2 block">Message (Optional)</label>
              <textarea
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                placeholder="Provide a brief description of the event or your needs."
                className="w-full bg-kala-900 border border-kala-700 rounded-lg px-4 py-2.5 text-white focus:ring-1 focus:ring-red-500 outline-none"
                rows={3}
              ></textarea>
            </div>

            <div className="pt-2">
              <button
                type="submit"
                className="w-full bg-gradient-to-r from-red-600 to-orange-500 hover:from-red-500 hover:to-orange-400 text-white font-bold py-3 rounded-lg transition-all"
              >
                Proceed to Payment
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
};

export default UrgentBookingForm;
