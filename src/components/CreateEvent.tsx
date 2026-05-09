import React, { useState, useEffect } from 'react';
import { Venue, User } from '@/types';
import { X } from 'lucide-react';

const CreateEvent = () => {
  const [formData, setFormData] = useState({
    name: '',
    description: '',
    startTime: '',
    endTime: '',
    location: '',
    image: '',
    venueName: '',
    organizedBy: '',
    totalTickets: '0',
    ticketPrice: '0',
    ticketCurrency: 'USD',
    areTicketsNft: false,
    areTicketsFractionalized: false,
  });

  const [venues, setVenues] = useState<Venue[]>([]);
  const [organizers, setOrganizers] = useState<User[]>([]);
  const [isNftModalOpen, setIsNftModalOpen] = useState(false);

  useEffect(() => {
    const fetchVenues = async () => {
      try {
        const response = await fetch('/api/venues');
        if (response.ok) {
          const data = await response.json();
          setVenues(data);
        }
      } catch (error) {
        console.error('Failed to fetch venues:', error);
      }
    };
    
    const fetchOrganizers = async () => {
      try {
        const response = await fetch('/api/users?role=ORGANIZER');
        if (response.ok) {
          const data = await response.json();
          setOrganizers(data);
        }
      } catch (error) {
        console.error('Failed to fetch organizers:', error);
      }
    };

    fetchVenues();
    fetchOrganizers();
  }, []);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => {
    const { name, value, type } = e.target;
    const checked = (e.target as HTMLInputElement).checked;

    if (name === 'areTicketsNft') {
      if (checked) {
        setIsNftModalOpen(true);
      } else {
        setFormData(prevState => ({
          ...prevState,
          areTicketsNft: false,
          areTicketsFractionalized: false,
        }));
      }
    } else {
      setFormData(prevState => ({
        ...prevState,
        [name]: type === 'checkbox' ? checked : value
      }));
    }
  };

  const handleVenueSelect = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const selectedVenueName = e.target.value;
    setFormData(prevState => ({ ...prevState, venueName: selectedVenueName }));
  };

  const handleNftSettingsSave = (settings: { areTicketsFractionalized: boolean }) => {
    setFormData(prevState => ({
      ...prevState,
      areTicketsNft: true,
      areTicketsFractionalized: settings.areTicketsFractionalized,
    }));
    setIsNftModalOpen(false);
  };
  
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    const finalDescription = `${formData.description}::END_TIME::${new Date(formData.endTime).toISOString()}`;

    const submissionData = {
        ...formData,
        description: finalDescription,
        date: formData.startTime, // Use startTime for the main 'date' field
        totalTickets: parseInt(formData.totalTickets, 10),
        ticketPrice: parseFloat(formData.ticketPrice),
    };

    try {
      const response = await fetch('/api/events', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(submissionData),
      });

      if (response.ok) {
        console.log('Event created successfully!');
        // Add any post-creation logic here, like closing a modal
      } else {
        const errorData = await response.json();
        console.error('Failed to create event:', errorData.error);
      }
    } catch (error) {
      console.error('Error submitting form:', error);
    }
  };

  return (
    <>
      <div className="bg-kala-900 text-white p-6 rounded-lg">
        <h1 className="text-2xl font-bold mb-6">Create a New Event</h1>
        <form onSubmit={handleSubmit}>
          
          <div className="mb-4">
            <label className="block text-kala-400 text-sm font-bold mb-2" htmlFor="name">Event Name</label>
            <input className="w-full bg-kala-800 border border-kala-700 rounded-lg px-4 py-2 text-white outline-none focus:border-kala-secondary" id="name" type="text" name="name" value={formData.name} onChange={handleChange} required />
          </div>

          <div className="mb-4">
            <label className="block text-kala-400 text-sm font-bold mb-2" htmlFor="description">Description</label>
            <textarea className="w-full bg-kala-800 border border-kala-700 rounded-lg px-4 py-2 text-white outline-none focus:border-kala-secondary" id="description" name="description" value={formData.description} onChange={handleChange} />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-4">
            <div>
              <label className="block text-kala-400 text-sm font-bold mb-2" htmlFor="startTime">Start Time</label>
              <input className="w-full bg-kala-800 border border-kala-700 rounded-lg px-4 py-2 text-white outline-none focus:border-kala-secondary" id="startTime" type="datetime-local" name="startTime" value={formData.startTime} onChange={handleChange} required />
            </div>
            <div>
              <label className="block text-kala-400 text-sm font-bold mb-2" htmlFor="endTime">End Time</label>
              <input className="w-full bg-kala-800 border border-kala-700 rounded-lg px-4 py-2 text-white outline-none focus:border-kala-secondary" id="endTime" type="datetime-local" name="endTime" value={formData.endTime} onChange={handleChange} required />
            </div>
          </div>

          <div className="mb-4">
            <label className="block text-kala-400 text-sm font-bold mb-2" htmlFor="location">Location</label>
            <input className="w-full bg-kala-800 border border-kala-700 rounded-lg px-4 py-2 text-white outline-none focus:border-kala-secondary" id="location" type="text" name="location" value={formData.location} onChange={handleChange} required />
          </div>

          <div className="mb-4">
            <label className="block text-kala-400 text-sm font-bold mb-2" htmlFor="organizedBy">Organized By</label>
            <select className="w-full bg-kala-800 border border-kala-700 rounded-lg px-4 py-2 text-white outline-none focus:border-kala-secondary" id="organizedBy" name="organizedBy" value={formData.organizedBy} onChange={handleChange} required>
              <option value="">Select an Organizer</option>
              {organizers.map(org => (
                <option key={org.id} value={org.id}>{org.name}</option>
              ))}
            </select>
          </div>

          <div className="mb-4">
            <label className="block text-kala-400 text-sm font-bold mb-2" htmlFor="venueName">Venue Name</label>
            <input className="w-full bg-kala-800 border border-kala-700 rounded-lg px-4 py-2 text-white outline-none focus:border-kala-secondary" id="venueName" type="text" name="venueName" value={formData.venueName} onChange={handleChange} required />
          </div>
          
          <div className="mb-4">
              <label className="block text-kala-400 text-sm font-bold mb-2" htmlFor="venueId">Or Select an Existing Venue (Optional)</label>
              <select className="w-full bg-kala-800 border border-kala-700 rounded-lg px-4 py-2 text-white outline-none focus:border-kala-secondary" id="venueId" name="venueId" onChange={handleVenueSelect}>
                  <option value="">Select a Venue</option>
                  {venues.map(venue => (
                      <option key={venue.id} value={venue.venueName}>{venue.venueName}</option>
                  ))}
              </select>
          </div>

          <div className="mb-4">
            <label className="block text-kala-400 text-sm font-bold mb-2" htmlFor="image">Image URL</label>
            <input className="w-full bg-kala-800 border border-kala-700 rounded-lg px-4 py-2 text-white outline-none focus:border-kala-secondary" id="image" type="text" name="image" value={formData.image} onChange={handleChange} />
          </div>

          <h2 className="text-xl font-bold mb-4 mt-6">Ticketing</h2>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-4">
            <div>
              <label className="block text-kala-400 text-sm font-bold mb-2" htmlFor="totalTickets">Total Tickets</label>
              <input className="w-full bg-kala-800 border border-kala-700 rounded-lg px-4 py-2 text-white outline-none focus:border-kala-secondary" id="totalTickets" type="number" name="totalTickets" value={formData.totalTickets} onChange={handleChange} />
            </div>
            <div>
              <label className="block text-kala-400 text-sm font-bold mb-2" htmlFor="ticketPrice">Price</label>
              <input className="w-full bg-kala-800 border border-kala-700 rounded-lg px-4 py-2 text-white outline-none focus:border-kala-secondary" id="ticketPrice" type="number" name="ticketPrice" value={formData.ticketPrice} onChange={handleChange} />
            </div>
            <div>
              <label className="block text-kala-400 text-sm font-bold mb-2" htmlFor="ticketCurrency">Currency</label>
              <input className="w-full bg-kala-800 border border-kala-700 rounded-lg px-4 py-2 text-white outline-none focus:border-kala-secondary" id="ticketCurrency" type="text" name="ticketCurrency" value={formData.ticketCurrency} onChange={handleChange} />
            </div>
          </div>

          <div className="mb-4">
              <label className="flex items-center">
                  <input type="checkbox" className="form-checkbox bg-kala-800 border-kala-700 text-kala-secondary focus:ring-kala-secondary" name="areTicketsNft" checked={formData.areTicketsNft} onChange={handleChange} />
                  <span className="ml-2 text-kala-300">Issue Tickets as NFTs</span>
              </label>
          </div>

          <div className="flex items-center justify-end">
            <button className="bg-kala-secondary text-kala-900 font-bold px-4 py-2 rounded-lg hover:bg-cyan-400 transition-colors" type="submit">
              Create Event
            </button>
          </div>

        </form>
      </div>

      {isNftModalOpen && (
        <NftSettingsModal
          isOpen={isNftModalOpen}
          onClose={() => setIsNftModalOpen(false)}
          onSave={handleNftSettingsSave}
          initialFractionalized={formData.areTicketsFractionalized}
        />
      )}
    </>
  );
};

const NftSettingsModal = ({ isOpen, onClose, onSave, initialFractionalized }: any) => {
    const [areTicketsFractionalized, setAreTicketsFractionalized] = useState(initialFractionalized);

    const handleSave = () => {
        onSave({ areTicketsFractionalized });
    };

    if (!isOpen) return null;

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-in fade-in" onClick={onClose}>
            <div className="bg-kala-900 border border-kala-700 rounded-2xl w-full max-w-md shadow-2xl overflow-hidden" onClick={e => e.stopPropagation()}>
                <div className="p-4 bg-kala-800 border-b border-kala-700 flex justify-between items-center">
                    <h3 className="text-white font-bold">NFT Ticket Settings</h3>
                    <button onClick={onClose} className="text-kala-400 hover:text-white"><X className="w-5 h-5" /></button>
                </div>
                <div className="p-6">
                    <div className="mb-6">
                        <label className="flex items-center">
                            <input
                                type="checkbox"
                                className="form-checkbox bg-kala-800 border-kala-700 text-kala-secondary focus:ring-kala-secondary"
                                checked={areTicketsFractionalized}
                                onChange={(e) => setAreTicketsFractionalized(e.target.checked)}
                            />
                            <span className="ml-3 text-kala-300">Allow Fractional Ownership of Tickets</span>
                        </label>
                        <p className="text-xs text-kala-500 mt-2 ml-6">This allows ticket holders to sell fractions of their NFT tickets.</p>
                    </div>
                    <div className="flex justify-end gap-4">
                        <button onClick={onClose} className="text-kala-300 font-bold px-4 py-2 rounded-lg hover:bg-kala-800 transition-colors">Cancel</button>
                        <button onClick={handleSave} className="bg-kala-secondary text-kala-900 font-bold px-4 py-2 rounded-lg hover:bg-cyan-400 transition-colors">Confirm</button>
                    </div>
                </div>
            </div>
        </div>
    );
}


export default CreateEvent;
