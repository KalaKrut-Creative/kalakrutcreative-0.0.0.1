import React, { useState, useEffect, useRef } from 'react';
import { Users, Loader2 } from 'lucide-react';
import { API_BASE_URL } from '../config';
import { User } from '../types';

interface ArtistSearchProps {
  onSelectArtist: (artist: User) => void;
  selectedArtistName?: string;
}

const ArtistSearch: React.FC<ArtistSearchProps> = ({ onSelectArtist, selectedArtistName }) => {
  const [searchTerm, setSearchTerm] = useState(selectedArtistName || '');
  const [artists, setArtists] = useState<User[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [isDropdownVisible, setIsDropdownVisible] = useState(false);
  const searchRef = useRef<HTMLDivElement>(null);

  // When a name is passed from props, update the internal state
  useEffect(() => {
    setSearchTerm(selectedArtistName || '');
  }, [selectedArtistName]);

  useEffect(() => {
    const fetchArtists = async () => {
      if (searchTerm.length < 1) {
        setArtists([]);
        return;
      }
      setIsLoading(true);
      try {
        // Updated to search by name
        const response = await fetch(`${API_BASE_URL}/api/users?role=ARTIST&name=${searchTerm}`);
        if (!response.ok) {
          throw new Error('Failed to fetch artists');
        }
        const data = await response.json();
        setArtists(data);
      } catch (error) {
        console.error(error);
        setArtists([]);
      }
      setIsLoading(false);
    };

    const delayDebounceFn = setTimeout(() => {
      // Only search if the input value is not a selected artist's name
      if (searchTerm !== selectedArtistName) {
        fetchArtists();
      }
    }, 300);

    return () => clearTimeout(delayDebounceFn);
  }, [searchTerm, selectedArtistName]);
  
  // Effect to handle clicking outside
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (searchRef.current && !searchRef.current.contains(event.target as Node)) {
        setIsDropdownVisible(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [searchRef]);


  const handleSelect = (artist: User) => {
    onSelectArtist(artist);
    setSearchTerm(artist.name); // Show the name in the input
    setIsDropdownVisible(false);
  };

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setSearchTerm(e.target.value);
    // If user clears input, the selection should be cleared
    if(e.target.value === '') {
        onSelectArtist({} as User); // Pass an empty object or null to clear selection
    }
  }

  return (
    <div className="relative" ref={searchRef}>
      <Users className="absolute left-3 top-2.5 w-4 h-4 text-kala-500" />
      <input
        type="text"
        value={searchTerm}
        onChange={handleInputChange}
        onFocus={() => setIsDropdownVisible(true)}
        className="w-full bg-kala-900 border border-kala-700 rounded-lg pl-10 pr-4 py-2.5 text-white focus:ring-1 focus:ring-kala-secondary outline-none"
        placeholder="Search for an artist..."
      />
      {isDropdownVisible && (
        <div className="absolute z-10 w-full mt-1 bg-kala-800 border border-kala-700 rounded-lg shadow-lg">
          {isLoading ? (
            <div className="p-4 flex justify-center items-center">
              <Loader2 className="w-5 h-5 text-kala-secondary animate-spin" />
            </div>
          ) : (
            <ul className="max-h-60 overflow-y-auto">
              {artists.length > 0 ? (
                artists.map((artist) => (
                  <li
                    key={artist.id}
                    onClick={() => handleSelect(artist)}
                    className="px-4 py-2 hover:bg-kala-700 cursor-pointer text-white"
                  >
                    {artist.name} <span className="text-xs text-kala-400">({artist.location})</span>
                  </li>
                ))
              ) : (
                searchTerm.length > 0 && <li className="px-4 py-2 text-kala-400">No artists found.</li>
              )}
            </ul>
          )}
        </div>
      )}
    </div>
  );
};

export default ArtistSearch;
