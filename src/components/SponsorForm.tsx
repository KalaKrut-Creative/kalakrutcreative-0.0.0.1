import React, { useState } from 'react';
import { ShoppingCart, Briefcase, Save, Loader2, CheckCircle, MapPin, Navigation } from 'lucide-react';
import { useToast } from '../contexts/ToastContext';
import { checkContentForViolation } from '../services/moderationService';
import { API_BASE_URL } from '@/config';
import { UserRole, SponsorProfile } from '@/types';
import PayPalFiatCheckout from './PayPalFiatCheckout'; // Import the enhanced PayPal component

// Define the possible steps for the form
type FormStep = 'form_filling' | 'payment' | 'submitted';

interface SponsorFormProps {
  onComplete: () => void;
  onBlockUser: () => void;
  role: UserRole;
  initialData?: Partial<SponsorProfile>;
  mode?: 'join' | 'edit';
}

const SponsorForm: React.FC<SponsorFormProps> = ({ 
  onComplete, 
  onBlockUser, 
  initialData = {}, 
  mode = 'join', 
  role
}) => {
  const { notify } = useToast();
  const [step, setStep] = useState<FormStep>('form_filling'); // Start with form filling
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isDetectingLocation, setIsDetectingLocation] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null); // Error state for form submission/payment
  
  const [formData, setFormData] = useState({
    sponsorName: initialData.user?.name || '',
    contactPerson: initialData.user?.name || '',
    email: initialData.user?.email || '',
    phone: '', // This field is not in SponsorProfile
    website: initialData.website || '',
    location: '', // This field is not in SponsorProfile
    sponsorshipInterests: initialData.focusAreas?.join(', ') || '',
    budgetRange: '', // This field is not in SponsorProfile
    walletAddress: initialData.user?.walletAddress || '',
    sponsorType: 'Individual', // new field
    companyName: initialData.companyName || '',
    companyRegistrationDetails: '', // new field
    paymentTransactionId: '', // New field to hold the PayPal transaction ID after payment
  });

  const handleAutoDetectLocation = () => {
    if (!navigator.geolocation) {
      notify('Geolocation is not supported by your browser.', 'warn');
      return;
    }

    setIsDetectingLocation(true);

    navigator.geolocation.getCurrentPosition(
      async (position) => {
        const { latitude, longitude } = position.coords;
        try {
          const locationString = `${latitude.toFixed(4)}, ${longitude.toFixed(4)}`;

          setFormData(prev => ({ ...prev, location: locationString }));
          notify('Location detected. You might want to format it to City, Country.', 'info');
        } catch {
          notify('Could not fetch city and country from coordinates.', 'error');
        } finally {
          setIsDetectingLocation(false);
        }
      },
      () => {
        notify('Unable to retrieve your location. Please check your browser permissions.', 'error');
        setIsDetectingLocation(false);
      }
    );
  };

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
  };

  const parseErrorResponse = async (response: Response) => {
    const responseText = await response.text();
    if (!responseText) return null;
    try {
      return JSON.parse(responseText);
    } catch {
      return { error: responseText };
    }
  };

  // Function to handle proceeding from form to payment
  const handleProceedToPayment = async () => {
    setSubmitError(null); // Clear previous errors

    // Perform form validations
    if (!formData.sponsorName || !formData.email || !formData.location || !formData.sponsorshipInterests || !formData.budgetRange || !formData.contactPerson) {
      setSubmitError('Please fill out all required fields.');
      return;
    }

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(formData.email)) {
      setSubmitError('Please enter a valid email address.');
      return;
    }

    // Moderation check
    if (checkContentForViolation(Object.values(formData).join(' '))) {
      onBlockUser(); // Call the block user function if violation detected
      return;
    }

    // If all validations pass, proceed to payment step
    setStep('payment');
  };

  // Function to handle successful PayPal payment
  const handlePaymentSuccess = async (paymentData: any) => {
    setIsSubmitting(true);
    setSubmitError(null);

    // Construct the final payload including all original form data AND payment info
    const finalPayload = {
      name: formData.sponsorName,
      email: formData.email,
      location: formData.location,
      walletAddress: formData.walletAddress,
      role,
      formData: {
        ...formData,
        paymentTransactionId: paymentData?.transaction?.referenceId || paymentData?.orderId || 'N/A',
      }
    };

    try {
      const response = await fetch(`${API_BASE_URL}/api/join-requests`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(finalPayload),
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || errorData.message || 'Failed to submit application after payment.');
      }

      // If submission to backend is successful, move to the submitted step
      setStep('submitted');

    } catch (error) {
      const message = error instanceof Error ? error.message : 'An unknown error occurred.';
      // Provide a clear error message including the transaction ID for support
      setSubmitError(`${message} Your payment was successful, but the final submission failed. Please contact support with transaction ID: ${finalPayload.formData.paymentTransactionId}`);
      // Revert to form_filling to allow user to re-attempt or correct data
      setStep('form_filling');
    } finally {
      setIsSubmitting(false);
    }
  };

  // Function to handle PayPal payment errors
  const handlePaymentError = (error: string) => {
    setSubmitError(`Payment Error: ${error}. Please try again.`);
    setStep('form_filling'); // Revert to form step to allow retry
  };

  // Step 3: Submitted confirmation
  if (step === 'submitted') {
    return (
      <div className="text-center py-10">
        <CheckCircle className="w-16 h-16 text-green-500 mx-auto mb-4" />
        <h3 className="text-2xl font-bold text-white">Application Submitted!</h3>
        <p className="text-kala-300 mt-2">Thank you for your interest and payment. An admin will review your details shortly.</p>
        <button onClick={onComplete} className="mt-6 bg-kala-secondary text-kala-900 font-bold py-2 px-4 rounded-lg">Finish</button>
      </div>
    );
  }

  // Step 2: Payment
  if (step === 'payment') {
    return (
      <div className="text-center py-10">
        <h3 className="text-2xl font-bold text-white mb-2">Final Step: Complete Payment</h3>
        <p className="text-kala-300 mb-6">Please complete the one-time $10.00 subscription fee to submit your application.</p>
        {isSubmitting ? (
          // Loading indicator while submitting to backend after payment
          <div className="flex flex-col items-center justify-center space-y-4">
            <Loader2 className="w-12 h-12 animate-spin text-kala-secondary" />
            <p className="text-kala-300">Processing your registration after payment...</p>
          </div>
        ) : (
          // Render PayPal component
          <PayPalFiatCheckout
            amount={10.00} // Fixed subscription amount
            currency="USD"
            description={`Sponsor Application Fee for ${formData.sponsorName}`}
            userId={formData.walletAddress} // Pass wallet address if available
            onSuccess={handlePaymentSuccess} // Pass the handler that submits to backend
            onError={handlePaymentError}
          />
        )}
        {/* Button to go back to the form */}
        <button onClick={() => setStep('form_filling')} disabled={isSubmitting} className="mt-4 text-sm text-kala-400 hover:text-white">Back to Form</button>
        {submitError && <p className="text-red-500 mt-4 text-center">{submitError}</p>}
      </div>
    );
  }

  // Step 1: Form Filling
  return (
    <form onSubmit={(e) => { e.preventDefault(); mode === 'edit' ? handleSubmit(e) : handleProceedToPayment(); }} className="space-y-6 pt-8">
      <h3 className="text-xl font-bold text-white flex items-center gap-2"><Briefcase className="text-purple-400" /> Company Information</h3>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <select name="sponsorType" onChange={handleChange} value={formData.sponsorType} className="bg-kala-900 border border-kala-700 p-2 rounded-lg text-white">
          <option value="Individual">Individual</option>
          <option value="Trust">Trust</option>
          <option value="Charitable">Charitable</option>
          <option value="Company">Company</option>
        </select>
        <input name="sponsorName" onChange={handleChange} value={formData.sponsorName} placeholder="Name (Individual, Trust, or Company)" className="bg-kala-900 border border-kala-700 p-2 rounded-lg text-white" />
        <input name="companyName" onChange={handleChange} value={formData.companyName} placeholder="Company Name (if different)" className="bg-kala-900 border border-kala-700 p-2 rounded-lg text-white" />
        <input required name="contactPerson" onChange={handleChange} value={formData.contactPerson} placeholder="Primary Contact Person" className="bg-kala-900 border border-kala-700 p-2 rounded-lg text-white" />
        <input required type="email" name="email" onChange={handleChange} value={formData.email} placeholder="Contact Email" className="bg-kala-900 border border-kala-700 p-2 rounded-lg text-white" />
        <input name="phone" onChange={handleChange} value={formData.phone} placeholder="Phone (Optional)" className="bg-kala-900 border border-kala-700 p-2 rounded-lg text-white" />
        <input name="website" onChange={handleChange} value={formData.website} placeholder="Website (Optional)" className="bg-kala-900 border border-kala-700 p-2 rounded-lg text-white" />
        <div className="flex items-center gap-2 md:col-span-2">
            <div className="relative w-full">
                <MapPin className="absolute left-3 top-2.5 w-4 h-4 text-kala-500" />
                <input required name="location" onChange={handleChange} value={formData.location} className="w-full bg-kala-900 border border-kala-700 rounded-lg pl-10 pr-4 py-2 text-white outline-none focus:border-kala-secondary" placeholder="Location" />
            </div>
            <button 
                type="button"
                onClick={handleAutoDetectLocation}
                disabled={isDetectingLocation}
                className="bg-kala-700 p-2.5 rounded-lg hover:bg-kala-600 transition-colors disabled:opacity-50"
            >
                {isDetectingLocation ? <Loader2 className="w-4 h-4 animate-spin" /> : <Navigation className="w-4 h-4" />}
            </button>
        </div>
        <input name="walletAddress" onChange={handleChange} value={formData.walletAddress} placeholder="Wallet Address (Optional)" className="md:col-span-2 bg-kala-900 border border-kala-700 p-2 rounded-lg text-white" />
        {(formData.sponsorType === 'Company' || formData.sponsorType === 'Trust') &&
            <textarea name="companyRegistrationDetails" onChange={handleChange} value={formData.companyRegistrationDetails} placeholder="Company/Trust Registration Details (e.g. Reg. No, Address)" rows={3} className="md:col-span-2 bg-kala-900 border border-kala-700 p-2 rounded-lg text-white" />
        }
      </div>
      <div className="border-t border-kala-700/50"></div>
      <h3 className="text-xl font-bold text-white flex items-center gap-2"><ShoppingCart className="text-green-400" /> Sponsorship Details</h3>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <input required name="sponsorshipInterests" onChange={handleChange} value={formData.sponsorshipInterests} placeholder="Areas of Interest (e.g., Music, Art, Tech)" className="bg-kala-900 border border-kala-700 p-2 rounded-lg text-white" />
        <input required name="budgetRange" onChange={handleChange} value={formData.budgetRange} placeholder="Typical Sponsorship Budget (e.g., $5k-$10k)" className="bg-kala-900 border border-kala-700 p-2 rounded-lg text-white" />
      </div>
      <button 
        type="button"
        onClick={handleProceedToPayment}
        disabled={isSubmitting}
        className="w-full bg-kala-secondary text-kala-900 font-bold py-4 rounded-xl hover:bg-cyan-400 transition-colors flex items-center justify-center gap-2 shadow-lg shadow-cyan-900/20 disabled:opacity-50"
      >
        {isSubmitting ? <Loader2 className="w-5 h-5 animate-spin" /> : <Save className="w-5 h-5" />}
        Submit Sponsor Application & Proceed to Payment
      </button>
      {submitError && <p className="text-red-500 mt-4 text-center">{submitError}</p>}
    </form>
  );

  // Original handleSubmit kept for edit mode
  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setIsSubmitting(true);

    if (checkContentForViolation(Object.values(formData).join(' '))) {
      onBlockUser();
      setIsSubmitting(false);
      return;
    }

    try {
      const response = await fetch('/sponsors.json', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(formData),
      });

      if (!response.ok) {
        const errorData = await parseErrorResponse(response);
        throw new Error(errorData?.message || errorData?.error || 'Failed to update profile.');
      }

      notify('Profile updated successfully!', 'success');
      onComplete();
    } catch (error) {
      let message = 'An unknown error occurred.';
      if (error instanceof Error) {
          message = error.message;
      }
      notify(message, 'error');
    } finally {
      setIsSubmitting(false);
    }
  }
};

export default SponsorForm;
