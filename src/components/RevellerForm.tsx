import React, { useState } from 'react';
import { Star, Mail, Save, Loader2, CheckCircle, MapPin, Navigation } from 'lucide-react';
import { useToast } from '../contexts/ToastContext';
import { checkContentForViolation } from '../services/moderationService';
import { users } from '../data/users';
import { API_BASE_URL } from '@/config';
import { UserRole } from '@/types';

interface RevellerFormProps {
  onComplete: () => void;
  onBlockUser: () => void;
  role: UserRole;
  initialData?: Partial<users>;
  mode?: 'join' | 'edit';
}

const RevellerForm: React.FC<RevellerFormProps> = ({ 
  onComplete, 
  onBlockUser, 
  initialData = {}, 
  mode = 'join', 
  role
}) => {
  const { notify } = useToast();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isSubmitted, setIsSubmitted] = useState(false);
  const [isDetectingLocation, setIsDetectingLocation] = useState(false);
  const [formData, setFormData] = useState({
    name: initialData.name || '',
    email: initialData.email || '',
    location: initialData.location || '',
    interests: initialData.interests?.join(', ') || '',
    walletAddress: initialData.walletAddress || ''
  });

  const handleAutoDetectLocation = () => {
    if (!navigator.geolocation) {
      notify('Geolocation is not supported by your browser.', 'warning');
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
        } catch (error) {
          notify('Could not fetch city and country from coordinates.', 'error');
        } finally {
          setIsDetectingLocation(false);
        }
      },
      (error) => {
        notify('Unable to retrieve your location. Please check your browser permissions.', 'error');
        setIsDetectingLocation(false);
      }
    );
  };

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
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

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);

    if (checkContentForViolation(Object.values(formData).join(' '))) {
      onBlockUser();
      setIsSubmitting(false);
      return;
    }

    try {
      if (mode === 'edit') {
        const payload = {
          name: formData.name,
          interests: formData.interests.split(',').map(interest => interest.trim()).filter(interest => interest),
          walletAddress: formData.walletAddress
        };

        const response = await fetch('/api/profile', {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        });

        if (!response.ok) {
          const errorData = await parseErrorResponse(response);
          throw new Error(errorData?.message || errorData?.error || 'Failed to update profile.');
        }

        notify('Profile updated successfully!', 'success');
        setIsSubmitted(true);
        onComplete();
      } else {
        const url = `${API_BASE_URL}/api/join-requests`;
        const method = 'POST';

        const payload = {
          name: formData.name,
          email: formData.email,
          location: formData.location,
          walletAddress: formData.walletAddress,
          role, 
          formData: {
            ...formData,
          }
        };

        const response = await fetch(url, {
          method,
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        });

        if (!response.ok) {
          const errorData = await parseErrorResponse(response);
          throw new Error(errorData?.error || errorData?.message || `Failed to submit application.`);
        }

        notify('Welcome to the community! You can now explore the portal.', 'success');
        setIsSubmitted(true);
        onComplete();
      }
    } catch (error) {
      let message = 'An unknown error occurred.';
      if (error instanceof Error) {
          message = error.message;
      }
      notify(message, 'error');
    } finally {
      setIsSubmitting(false);
    }
  };
  
  if (isSubmitted) {
    return (
        <div className="text-center py-10">
            <CheckCircle className="w-16 h-16 text-green-500 mx-auto mb-4" />
            <h3 className="text-2xl font-bold text-white">Welcome Aboard!</h3>
            <p className="text-kala-300 mt-2">Your registration is complete. Start exploring the KalaKrut network!</p>
        </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-6 pt-8">
      <h3 className="text-xl font-bold text-white flex items-center gap-2"><Star className="text-purple-400" /> Join the Community</h3>
      <div className="grid grid-cols-1 gap-4">
        <input required name="name" onChange={handleChange} value={formData.name} placeholder="Your Name" className="bg-kala-900 border border-kala-700 p-2 rounded-lg text-white" />
        <div className="relative">
            <Mail className="absolute left-3 top-3 w-4 h-4 text-kala-500" />
            <input required type="email" name="email" onChange={handleChange} value={formData.email} placeholder="Email Address" className="w-full bg-kala-900 border border-kala-700 pl-10 pr-4 p-2 rounded-lg text-white" />
        </div>
        <div className="flex items-center gap-2">
            <div className="relative w-full">
                <MapPin className="absolute left-3 top-2.5 w-4 h-4 text-kala-500" />
                <input required name="location" onChange={handleChange} value={formData.location} className="w-full bg-kala-900 border border-kala-700 rounded-lg pl-10 pr-4 py-2 text-white outline-none focus:border-kala-secondary" placeholder="City, Country or Lat, Long" />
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
        <input name="interests" onChange={handleChange} value={formData.interests} placeholder="Your Interests (e.g., Techno, Live Music, Art)" className="bg-kala-900 border border-kala-700 p-2 rounded-lg text-white" />
        <input name="walletAddress" onChange={handleChange} value={formData.walletAddress} placeholder="Wallet Address (Optional)" className="bg-kala-900 border border-kala-700 p-2 rounded-lg text-white" />
      </div>
      <button type="submit" disabled={isSubmitting} className="w-full bg-kala-secondary text-kala-900 font-bold py-4 rounded-xl hover:bg-cyan-400 transition-colors flex items-center justify-center gap-2 shadow-lg shadow-cyan-900/20 disabled:opacity-50">
        {isSubmitting ? <Loader2 className="w-5 h-5 animate-spin" /> : <Save className="w-5 h-5" />}
        {isSubmitting ? 'Submitting...' : (mode === 'edit' ? 'Update Profile' : 'Join as a Reveller')}
      </button>
    </form>
  );
};

export default RevellerForm;
