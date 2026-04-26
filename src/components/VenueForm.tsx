import React, { useState } from 'react';
import { Building, Globe, Save, Loader2, CheckCircle, MapPin, Navigation } from 'lucide-react';
import { useToast } from '../contexts/ToastContext';
import { checkContentForViolation } from '../services/moderationService';
import { users } from '../data/users';
import { API_BASE_URL } from '@/config';
import { UserRole } from '@/types';

interface VenueFormProps {
  onComplete: () => void;
  onBlockUser: () => void;
  role: UserRole;
  initialData?: Partial<users>;
  mode?: 'join' | 'edit';
}

const VenueForm: React.FC<VenueFormProps> = ({ 
  onComplete, 
  onBlockUser, 
  initialData = {}, 
  mode = 'join' ,
  role
}) => {
  const { notify } = useToast();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isSubmitted, setIsSubmitted] = useState(false);
  const [isDetectingLocation, setIsDetectingLocation] = useState(false);
  const [formData, setFormData] = useState({
    venueName: initialData.venueName || '',
    email: initialData.email || '',
    phone: initialData.phone || '',
    website: initialData.website || '',
    capacity: initialData.capacity || '',
    venueType: initialData.venueType || '',
    location: initialData.location || '',
    walletAddress: initialData.walletAddress || '',
    instagram: initialData.instagram || '',
    x: initialData.x || '',
    companyName: initialData.companyName || '', // new field
    companyRegistrationDetails: initialData.companyRegistrationDetails || '', // new field
    amenities: initialData.amenities?.join(', ') || '',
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
        const response = await fetch('/api/profile', {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(formData),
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
          name: formData.venueName,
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

        notify('Venue application submitted successfully!', 'success');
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
            <h3 className="text-2xl font-bold text-white">Application Submitted!</h3>
            <p className="text-kala-300 mt-2">Thank you for your interest. An admin will review your details shortly.</p>
        </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-6 pt-8">
      <h3 className="text-xl font-bold text-white flex items-center gap-2"><Building className="text-purple-400" /> Venue Details</h3>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <input required name="venueName" onChange={handleChange} value={formData.venueName} placeholder="Venue Name" className="bg-kala-900 border border-kala-700 p-2 rounded-lg text-white" />
        <input name="companyName" onChange={handleChange} value={formData.companyName} placeholder="Company Name (Optional)" className="bg-kala-900 border border-kala-700 p-2 rounded-lg text-white" />
        <textarea name="companyRegistrationDetails" onChange={handleChange} value={formData.companyRegistrationDetails} placeholder="Company Registration Details (Optional)" rows={3} className="md:col-span-2 bg-kala-900 border border-kala-700 p-2 rounded-lg text-white" />
        <input required type="email" name="email" onChange={handleChange} value={formData.email} placeholder="Contact Email" className="bg-kala-900 border border-kala-700 p-2 rounded-lg text-white" />
        <input name="phone" onChange={handleChange} value={formData.phone} placeholder="Phone" className="bg-kala-900 border border-kala-700 p-2 rounded-lg text-white" />
        <input name="website" onChange={handleChange} value={formData.website} placeholder="Website URL" className="bg-kala-900 border border-kala-700 p-2 rounded-lg text-white" />
        <input name="capacity" type="number" onChange={handleChange} value={formData.capacity} placeholder="Capacity" className="bg-kala-900 border border-kala-700 p-2 rounded-lg text-white" />
        <input name="venueType" onChange={handleChange} value={formData.venueType} placeholder="Venue Type (e.g. Club, Warehouse)" className="bg-kala-900 border border-kala-700 p-2 rounded-lg text-white" />
        <textarea name="amenities" onChange={handleChange} value={formData.amenities} placeholder="Amenities (e.g. Wi-Fi, Parking, Bar)" rows={3} className="md:col-span-2 bg-kala-900 border border-kala-700 p-2 rounded-lg text-white" />
        <div className="flex items-center gap-2 md:col-span-2">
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
      </div>
      <div className="border-t border-kala-700/50"></div>
      <h3 className="text-xl font-bold text-white flex items-center gap-2"><Globe className="text-green-400" /> Digital Presence</h3>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <input name="walletAddress" onChange={handleChange} value={formData.walletAddress} placeholder="Wallet Address (Optional)" className="bg-kala-900 border border-kala-700 p-2 rounded-lg text-white" />
        <input name="instagram" onChange={handleChange} value={formData.instagram} placeholder="Instagram Handle" className="bg-kala-900 border border-kala-700 p-2 rounded-lg text-white" />
        <input name="x" onChange={handleChange} value={formData.x} placeholder="X (Twitter) Handle" className="bg-kala-900 border border-kala-700 p-2 rounded-lg text-white" />
      </div>
      <button type="submit" disabled={isSubmitting} className="w-full bg-kala-secondary text-kala-900 font-bold py-4 rounded-xl hover:bg-cyan-400 transition-colors flex items-center justify-center gap-2 shadow-lg shadow-cyan-900/20 disabled:opacity-50">
        {isSubmitting ? <Loader2 className="w-5 h-5 animate-spin" /> : <Save className="w-5 h-5" />}
        {isSubmitting ? 'Submitting...' : (mode === 'edit' ? 'Update Profile' : 'Submit Venue Application')}
      </button>
    </form>
  );
};

export default VenueForm;
