import React, { useState, useEffect } from 'react';
import {
  User,
  Mail,
  MapPin,
  Music,
  Link as LinkIcon,
  DollarSign,
  Briefcase,
  Search,
  BrainCircuit,
  Loader2,
  CheckCircle,
  Navigation, // For location detection
} from 'lucide-react';
import { checkContentForViolation } from '../services/moderationService'; // Moderation service is kept
import { searchArtist } from '../services/musicBrainzService'; // MusicBrainz integration is kept
import { Artist } from '../data/knowledgeGraphSchema';
import { API_BASE_URL } from '@/config';
import { UserRole } from '@/types';
import PayPalFiatCheckout from './PayPalFiatCheckout'; // Import the enhanced PayPal component

// Define the possible steps for the form
type FormStep = 'form_filling' | 'payment' | 'submitted';

interface ArtistFormProps {
  onComplete: () => void; // To signal overall completion
  onBlockUser: () => void; // For moderation
  role: UserRole;
  initialData?: Partial<Artist>;
}

const ArtistForm: React.FC<ArtistFormProps> = ({ onComplete, onBlockUser, initialData = {}, role }) => {
  const [step, setStep] = useState<FormStep>('form_filling'); // Start with form filling
  const [isSubmitting, setIsSubmitting] = useState(false); // For submission loading state
  const [isDetectingLocation, setIsDetectingLocation] = useState(false); // For location detection loading state

  // formData state holds ALL original fields, plus a new one for payment transaction ID
  const [formData, setFormData] = useState({
    firstName: initialData.firstName || '',
    lastName: initialData.lastName || '',
    email: initialData.email || '',
    stageName: initialData.stageName || '',
    location: initialData.location || '',
    genres: initialData.genres?.join(', ') || '',
    bio: initialData.bio || '',
    portfolioUrl: initialData.portfolioUrl || '',
    ratePerGig: initialData.ratePerGig || '',
    skills: initialData.skills?.join(', ') || '',
    equipment: initialData.equipment?.join(', ') || '',
    musicBrainzId: initialData.musicBrainzId || '',
    walletAddress: initialData.walletAddress || '',
    paymentTransactionId: '', // New field to hold the PayPal transaction ID after payment
  });

  // MusicBrainz search state is kept
  const [musicBrainzSearch, setMusicBrainzSearch] = useState('');
  const [searchResults, setSearchResults] = useState<Artist[]>([]);
  const [selectedArtist, setSelectedArtist] = useState<Artist | null>(null);
  const [submitError, setSubmitError] = useState<string | null>(null); // Error state for form submission/payment

  // Effect to pre-fill search if initial data has stage name
  useEffect(() => {
    if (initialData.stageName) {
      setMusicBrainzSearch(initialData.stageName);
    }
  }, [initialData.stageName]);

  // --- All original form helper functions are preserved ---

  const handleAutoDetectLocation = () => {
    if (!navigator.geolocation) {
      console.error('Geolocation is not supported by your browser.');
      return;
    }
    setIsDetectingLocation(true);
    navigator.geolocation.getCurrentPosition(
      async (position) => {
        const { latitude, longitude } = position.coords;
        try {
          const locationString = `${latitude.toFixed(4)}, ${longitude.toFixed(4)}`;
          setFormData((prev) => ({ ...prev, location: locationString }));
        } catch {
          console.error('Could not fetch city and country from coordinates.');
        } finally {
          setIsDetectingLocation(false);
        }
      },
      () => {
        console.error('Unable to retrieve your location. Please check your browser permissions.');
        setIsDetectingLocation(false);
      }
    );
  };

  const handleSearch = async () => {
    if (!musicBrainzSearch) return;
    const results = await searchArtist(musicBrainzSearch);
    setSearchResults(results);
    if (results.length === 0) {
      console.warn(`No artists found on MusicBrainz matching "${musicBrainzSearch}".`);
    }
  };

  const handleSelectArtist = (artist: Artist) => {
    setSelectedArtist(artist);
    setFormData({
      ...formData,
      stageName: artist.name,
      bio: artist.bio || formData.bio, // Preserve existing bio if artist bio is empty
      musicBrainzId: artist.id,
      genres: artist.genres?.join(', ') || formData.genres, // Preserve existing genres if artist genres are empty
    });
    setSearchResults([]);
  };

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
  };

  const parseErrorResponse = async (response: Response) => {
    const responseText = await response.text();
    if (!responseText) return {};
    try {
      return JSON.parse(responseText);
    } catch {
      return { error: responseText };
    }
  };

  // --- New logic for step management ---

  // Function to handle proceeding from form to payment
  const handleProceedToPayment = () => {
    setSubmitError(null); // Clear previous errors

    // --- Perform all original form validations ---
    const requiredFields: (keyof typeof formData)[] = [
      'firstName', 'lastName', 'email', 'stageName', 'location', 'genres', 'bio'
    ];
    const missingFields = requiredFields.filter(field => !formData[field]);
    if (missingFields.length > 0) {
      setSubmitError(`Please fill out all required fields: ${missingFields.join(', ')}.`);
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
    // --- If all validations pass, proceed to payment step ---
    setStep('payment');
  };

  // Function to handle successful PayPal payment
  const handlePaymentSuccess = async (paymentData: any) => {
    setIsSubmitting(true);
    setSubmitError(null);

    // Construct the final payload including all original form data AND payment info
    const finalPayload = {
      ...formData, // Contains all original form data
      // Add payment details from PayPal
      paymentTransactionId: paymentData?.transaction?.referenceId || paymentData?.orderId || 'N/A',
      // Ensure other fields are correctly formatted for backend submission
      name: `${formData.firstName} ${formData.lastName}`.trim(),
      email: formData.email,
      location: formData.location,
      walletAddress: formData.walletAddress,
      role: role, // Ensure role is passed
      ratePerGig: formData.ratePerGig ? parseInt(formData.ratePerGig, 10) : null,
      genres: formData.genres.split(',').map(s => s.trim()).filter(Boolean),
      skills: formData.skills.split(',').map(s => s.trim()).filter(Boolean),
      equipment: formData.equipment.split(',').map(s => s.trim()).filter(Boolean),
      musicBrainzId: selectedArtist?.id || null,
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
      setSubmitError(`${message} Your payment was successful, but the final submission failed. Please contact support with transaction ID: ${finalPayload.paymentTransactionId}`);
      // Optionally, revert to form_filling or keep on payment step to allow retry
      setStep('form_filling'); // Revert to form to allow user to re-attempt or correct data
    } finally {
      setIsSubmitting(false);
    }
  };

  // Function to handle PayPal payment errors
  const handlePaymentError = (error: string) => {
    setSubmitError(`Payment Error: ${error}. Please try again.`);
    setStep('form_filling'); // Revert to form step to allow retry
  };

  // --- Render logic based on current step ---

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
            description={`Artist Application Fee for ${formData.firstName} ${formData.lastName}`}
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

  // Step 1: Form Filling - Render all original form fields
  return (
    <div className="space-y-6 pt-8">
      {/* --- Knowledge Graph Link (Preserved) --- */}
      <div>
        <h3 className="text-lg font-bold text-white mb-4 flex items-center gap-2">
          <BrainCircuit className="text-kala-secondary w-5 h-5" /> Knowledge Graph Link (Optional)
        </h3>
        <p className="text-sm text-kala-300 mb-2">
          Bootstrap your profile by linking to a MusicBrainz artist entry.
        </p>
        <div className="flex gap-2">
          <input
            value={musicBrainzSearch}
            onChange={(e) => setMusicBrainzSearch(e.target.value)}
            className="w-full bg-kala-900 border border-kala-700 rounded-lg px-4 py-2 text-white outline-none focus:border-kala-secondary"
            placeholder="Search for your artist name on MusicBrainz..."
          />
          <button
            type="button"
            onClick={handleSearch}
            disabled={isSubmitting}
            className="bg-kala-secondary text-kala-900 font-bold py-2 px-4 rounded-lg hover:bg-cyan-400 transition-colors flex items-center justify-center gap-2 disabled:opacity-50"
          >
            <Search className="w-5 h-5" /> Search
          </button>
        </div>
        {searchResults.length > 0 && (
          <div className="mt-4 bg-kala-900/50 border border-kala-700 rounded-lg p-4 max-h-60 overflow-y-auto">
            <h4 className="text-white font-bold mb-2">Select your artist profile:</h4>
            <ul>
              {searchResults.map((artist) => (
                <li key={artist.id}>
                  <button
                    type="button"
                    onClick={() => handleSelectArtist(artist)}
                    className="w-full text-left p-2 hover:bg-kala-700 rounded-md transition-colors"
                  >
                    <p className="font-bold">{artist.name}</p>
                    <p className="text-sm text-kala-400 line-clamp-2">{artist.bio}</p>
                  </button>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>

      {selectedArtist && (
        <div className="bg-green-900/20 border border-green-500/30 rounded-xl p-3 flex items-center gap-3">
          <BrainCircuit className="w-5 h-5 text-green-400 shrink-0" />
          <p className="text-sm text-green-200">
            Profile linked to MusicBrainz artist:{' '}
            <span className="font-bold">{selectedArtist.name}</span>
          </p>
        </div>
      )}

      {/* --- Legal Name & Contact (Preserved) --- */}
      <div>
        <h3 className="text-lg font-bold text-white mb-4 flex items-center gap-2">
          <User className="text-kala-secondary w-5 h-5" /> Legal Name & Contact
        </h3>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs text-kala-400 mb-1 uppercase font-bold">First Name</label>
            <input name="firstName" onChange={handleChange} value={formData.firstName} className="w-full bg-kala-900 border border-kala-700 rounded-lg px-4 py-2 text-white outline-none focus:border-kala-secondary" placeholder="Jane" />
          </div>
          <div>
            <label className="block text-xs text-kala-400 mb-1 uppercase font-bold">Last Name</label>
            <input name="lastName" onChange={handleChange} value={formData.lastName} className="w-full bg-kala-900 border border-kala-700 rounded-lg px-4 py-2 text-white outline-none focus:border-kala-secondary" placeholder="Doe" />
          </div>
          <div className="md:col-span-2">
            <label className="block text-xs text-kala-400 mb-1 uppercase font-bold">Email Address</label>
            <div className="relative">
              <Mail className="absolute left-3 top-2.5 w-4 h-4 text-kala-500" />
              <input type="email" name="email" onChange={handleChange} value={formData.email} className="w-full bg-kala-900 border border-kala-700 rounded-lg pl-10 pr-4 py-2 text-white outline-none focus:border-kala-secondary" placeholder="jane@example.com" />
            </div>
            <p className="text-[10px] text-kala-500 mt-1">This will be used for notifications and to log in.</p>
          </div>
        </div>
      </div>

      <div className="border-t border-kala-700/50"></div>

      {/* --- Creative Profile (Preserved) --- */}
      <div>
        <h3 className="text-lg font-bold text-white mb-4 flex items-center gap-2">
          <Music className="text-purple-400 w-5 h-5" /> Creative Profile
        </h3>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="md:col-span-2">
            <label className="block text-xs text-kala-400 mb-1 uppercase font-bold">Artist / Stage Name</label>
            <input name="stageName" onChange={handleChange} value={formData.stageName} className="w-full bg-kala-900 border border-kala-700 rounded-lg px-4 py-2 text-white outline-none focus:border-kala-secondary" placeholder="e.g. Neon Pulse" />
          </div>
          <div className="md:col-span-2">
            <label className="block text-xs text-kala-400 mb-1 uppercase font-bold">Location</label>
            <div className="flex items-center gap-2">
              <div className="relative w-full">
                <MapPin className="absolute left-3 top-2.5 w-4 h-4 text-kala-500" />
                <input name="location" onChange={handleChange} value={formData.location} className="w-full bg-kala-900 border border-kala-700 rounded-lg pl-10 pr-4 py-2 text-white outline-none focus:border-kala-secondary" placeholder="City, Country or Lat, Long" />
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
          </div>
          <div>
            <label className="block text-xs text-kala-400 mb-1 uppercase font-bold">Genres</label>
            <input name="genres" onChange={handleChange} value={formData.genres} className="w-full bg-kala-900 border border-kala-700 rounded-lg px-4 py-2 text-white outline-none focus:border-kala-secondary" placeholder="Techno, Ambient, Jazz" />
          </div>
          <div className="md:col-span-2">
            <label className="block text-xs text-kala-400 mb-1 uppercase font-bold">Bio</label>
            <textarea name="bio" rows={4} onChange={handleChange} value={formData.bio} maxLength={1000} className="w-full bg-kala-900 border border-kala-700 rounded-lg px-4 py-2 text-white outline-none focus:border-kala-secondary resize-none" placeholder="Tell us about your artistic journey..." />
          </div>
        </div>
      </div>

      <div className="border-t border-kala-700/50"></div>

      {/* --- Professional Details (Preserved) --- */}
      <div>
        <h3 className="text-lg font-bold text-white mb-4 flex items-center gap-2">
          <Briefcase className="text-green-400 w-5 h-5" /> Professional Details
        </h3>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs text-kala-400 mb-1 uppercase font-bold">Portfolio / Press Kit URL</label>
            <div className="relative">
              <LinkIcon className="absolute left-3 top-2.5 w-4 h-4 text-kala-500" />
              <input name="portfolioUrl" onChange={handleChange} value={formData.portfolioUrl} className="w-full bg-kala-900 border border-kala-700 rounded-lg pl-10 pr-4 py-2 text-white outline-none focus:border-kala-secondary" placeholder="https://..." />
            </div>
          </div>
          <div>
            <label className="block text-xs text-kala-400 mb-1 uppercase font-bold">Standard Rate (Starting)</label>
            <div className="relative">
              <DollarSign className="absolute left-3 top-2.5 w-4 h-4 text-kala-500" />
              <input name="ratePerGig" type="number" onChange={handleChange} value={formData.ratePerGig} className="w-full bg-kala-900 border border-kala-700 rounded-lg pl-10 pr-4 py-2 text-white outline-none focus:border-kala-secondary" placeholder="500" />
            </div>
          </div>
          <div className="md:col-span-2">
            <label className="block text-xs text-kala-400 mb-1 uppercase font-bold">Skills / Assets</label>
            <input name="skills" onChange={handleChange} value={formData.skills} className="w-full bg-kala-900 border border-kala-700 rounded-lg px-4 py-2 text-white outline-none focus:border-kala-secondary" placeholder="e.g. Sound Design, Piano, Logic Pro X" />
          </div>
          <div className="md:col-span-2">
            <label className="block text-xs text-kala-400 mb-1 uppercase font-bold">Equipment List (Available for Rent/Use)</label>
            <input name="equipment" onChange={handleChange} value={formData.equipment} className="w-full bg-kala-900 border border-kala-700 rounded-lg px-4 py-2 text-white outline-none focus:border-kala-secondary" placeholder="e.g. Fender Strat, Pioneer CDJs" />
          </div>
          <div className="md:col-span-2">
            <label className="block text-xs text-kala-400 mb-1 uppercase font-bold">Wallet Address</label>
            <input name="walletAddress" onChange={handleChange} value={formData.walletAddress} className="w-full bg-kala-900 border border-kala-700 rounded-lg px-4 py-2 text-white outline-none focus:border-kala-secondary" placeholder="0x... (Optional)" />
          </div>
        </div>
      </div>

      {/* --- Submit Button Logic --- */}
      {/* This button now controls the step transition */}
      <button
        type="button"
        onClick={handleProceedToPayment} // Calls the function that validates and moves to payment
        disabled={isSubmitting}
        className="w-full bg-kala-secondary text-kala-900 font-bold py-4 rounded-xl hover:bg-cyan-400 transition-colors flex items-center justify-center gap-2 shadow-lg shadow-cyan-900/20 disabled:opacity-50 disabled:cursor-not-allowed"
      >
        Submit Application & Proceed to Payment
      </button>

      {/* Display submission errors */}
      {submitError && <p className="text-red-500 mt-4 text-center">{submitError}</p>}
    </div>
  );
};

export default ArtistForm;
