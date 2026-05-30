import React, { useState } from 'react';
import {
  Bot,
  RefreshCw,
  Search,
  UserPlus,
  BrainCircuit,
} from 'lucide-react';
import { useToast } from '../contexts/ToastContext';
import { searchArtist } from '../services/musicBrainzService';
import { Artist, Lead } from '../types';

interface LeadsAndAiProps {
  leads: Lead[];
  addLead: (artist: Artist) => Promise<boolean>;
}

const LeadsAndAi: React.FC<LeadsAndAiProps> = ({ leads, addLead }) => {
  const { notify } = useToast();
  
  const [artistQuery, setArtistQuery] = useState('');
  const [artistResults, setArtistResults] = useState<Artist[]>([]);
  const [isSearchingArtist, setIsSearchingArtist] = useState(false);

  const [leadGeniusQuery, setLeadGeniusQuery] = useState('');
  const [leadGeniusResults, setLeadGeniusResults] = useState<Lead[]>([]);
  const [isSearchingLeads, setIsSearchingLeads] = useState(false);

  const handleArtistSearch = async () => {
    if (!artistQuery) {
      notify('Please enter an artist name to search.', 'warn');
      return;
    }
    setIsSearchingArtist(true);
    const results = await searchArtist(artistQuery);
    setArtistResults(results);
    setIsSearchingArtist(false);
    notify(`Found ${results.length} artists on MusicBrainz.`, 'success');
  };

  const handleLeadGeniusSearch = async () => {
  if (!leadGeniusQuery) {
    notify('Please enter a query for LeadGeniusAI.', 'warn');
    return;
  }

  setIsSearchingLeads(true);
  try {
    console.log('🚀 [LeadsAndAI] Fetching leads for query:', leadGeniusQuery);

    const response = await fetch('/api/leadgen/generate-ai-leads', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ prompt: leadGeniusQuery }),
    });

    console.log('📊 [LeadsAndAI] Response status:', response.status);
    console.log('📋 [LeadsAndAI] Content-Type:', response.headers.get('content-type'));

    if (!response.ok) {
      console.error('❌ [LeadsAndAI] HTTP error:', response.status);
      const errorText = await response.text(); // Read the body once as text
      
      try {
        // Attempt to parse the text as JSON
        const errorData = JSON.parse(errorText);
        console.error('🔴 [LeadsAndAI] Error data:', errorData);
        const errorMsg = errorData.error || `HTTP ${response.status}`;
        const details = errorData.details ? `: ${errorData.details}` : '';
        throw new Error(`${errorMsg}${details}`);
      } catch (parseErr) {
        // If JSON parsing fails, use the raw text
        console.error('🔴 [LeadsAndAI] Error text:', errorText);
        throw new Error(`HTTP ${response.status}: ${errorText || response.statusText}`);
      }
    }

    // Parse as JSON (response should be direct array)
    console.log('📦 [LeadsAndAI] Parsing response as JSON...');
    const results = await response.json();

    console.log('✅ [LeadsAndAI] Parsed results:', {
      isArray: Array.isArray(results),
      length: Array.isArray(results) ? results.length : 'N/A',
      firstItem: results?.[0]
    });

    if (!Array.isArray(results)) {
      console.error('❌ [LeadsAndAI] Results is not an array:', typeof results);
      throw new Error('Server returned invalid format (expected array)');
    }

    if (results.length === 0) {
      console.warn('⚠️ [LeadsAndAI] No leads generated');
      notify('No leads were generated. Try a different query.', 'info');
      setLeadGeniusResults([]);
      return;
    }

    console.log('🎉 [LeadsAndAI] Successfully received', results.length, 'leads');
    setLeadGeniusResults(results);
    notify(`Found ${results.length} potential leads from AI.`, 'success');

  } catch (error) {
    console.error('💥 [LeadsAndAI] Full error:', error);
    const message = error instanceof Error ? error.message : 'An unknown error occurred.';
    notify(`AI search failed: ${message}`, 'error');
    setLeadGeniusResults([]);
  } finally {
    setIsSearchingLeads(false);
  }
};


  const handleAddLead = async (artist: Artist) => {
    const wasAdded = await addLead(artist);
    if (wasAdded) {
      notify(`${artist.name} has been added as a new lead.`, 'success');
    } else {
      notify(`${artist.name} is already in your leads list.`, 'info');
    }
  };
  
  const handleAddLeadFromGenius = (lead: Lead) => {
    const artistFromLead: Artist = {
      id: lead.id,
      name: lead.name,
      bio: lead.reason || `AI Generated Lead`,
    };
    handleAddLead(artistFromLead);
  };

  return (
    <div className="space-y-8">
      <div>
        <h2 className="text-2xl font-bold text-white flex items-center gap-2">
          <Bot className="text-indigo-400" /> Lead Generation Console
        </h2>
        <p className="text-kala-400 text-sm">
          Combine AI-powered lead generation with manual artist discovery.
        </p>
      </div>

      {/* LeadGeniusAI Search */}
      <div className="bg-kala-900/50 border border-indigo-700/50 rounded-xl p-6">
        <label className="block text-sm text-kala-200 font-bold mb-2 flex items-center gap-2">
          <BrainCircuit className="w-5 h-5 text-indigo-400" /> LeadGeniusAI Search
        </label>
        <div className="flex gap-2">
          <input
            type="text"
            value={leadGeniusQuery}
            onChange={(e) => setLeadGeniusQuery(e.target.value)}
            className="flex-grow bg-kala-800 border border-kala-700 rounded-lg px-4 py-2 text-white outline-none focus:border-indigo-500"
            placeholder="e.g., 'Indie rock bands in Brooklyn', 'Venues for a solo acoustic artist'..."
          />
          <button
            onClick={handleLeadGeniusSearch}
            disabled={isSearchingLeads}
            className="bg-indigo-600 hover:bg-indigo-500 text-white font-bold px-6 py-2 rounded-lg flex items-center gap-2 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {isSearchingLeads ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Search className="w-4 h-4" />}
            {isSearchingLeads ? 'Analyzing...' : 'Find Leads'}
          </button>
        </div>
      </div>
      
      {/* LeadGeniusAI Search Results */}
      {leadGeniusResults.length > 0 && (
        <div className="bg-kala-800/40 border border-kala-700/80 rounded-xl">
           <div className="p-4 border-b border-kala-700"><h3 className="font-bold text-white">LeadGeniusAI Results</h3></div>
           <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="text-xs text-kala-400 uppercase bg-kala-800/60"><tr>
                  <th className="px-6 py-3">Name</th>
                  <th className="px-6 py-3">Reason</th>
                  <th className="px-6 py-3 text-center">Actions</th>
              </tr></thead>
              <tbody>
                {leadGeniusResults.map((lead) => (
                  <tr key={lead.id} className="border-b border-kala-800 hover:bg-kala-800/50">
                    <td className="px-6 py-4 font-medium text-white">{lead.name}</td>
                    <td className="px-6 py-4 text-kala-300">{lead.reason}</td>
                    <td className="px-6 py-4 text-center">
                      <button onClick={() => handleAddLeadFromGenius(lead)} className="bg-indigo-600 hover:bg-indigo-500 text-white font-bold px-4 py-2 rounded-lg flex items-center gap-2 transition-colors"><UserPlus className="w-4 h-4" /> Add as Lead</button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* MusicBrainz Artist Search */}
      <div className="bg-kala-900/50 border border-kala-800 rounded-xl p-6">
        <label className="block text-sm text-kala-300 font-bold mb-2">MusicBrainz Artist Search</label>
        <div className="flex gap-2">
          <input
            type="text"
            value={artistQuery}
            onChange={(e) => setArtistQuery(e.target.value)}
            className="flex-grow bg-kala-800 border border-kala-700 rounded-lg px-4 py-2 text-white outline-none focus:border-teal-500"
            placeholder="e.g., Nirvana, Daft Punk..."
          />
          <button
            onClick={handleArtistSearch}
            disabled={isSearchingArtist}
            className="bg-teal-600 hover:bg-teal-500 text-white font-bold px-6 py-2 rounded-lg flex items-center gap-2 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {isSearchingArtist ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Search className="w-4 h-4" />}
            {isSearchingArtist ? 'Searching...' : 'Search'}
          </button>
        </div>
      </div>

      {/* Artist Search Results */}
      {artistResults.length > 0 && (
        <div className="bg-kala-800/40 border border-kala-700/80 rounded-xl">
          <div className="p-4 border-b border-kala-700"><h3 className="font-bold text-white">Artist Search Results</h3></div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="text-xs text-kala-400 uppercase bg-kala-800/60"><tr>
                  <th className="px-6 py-3">Name</th>
                  <th className="px-6 py-3">Disambiguation</th>
                  <th className="px-6 py-3 text-center">Actions</th>
              </tr></thead>
              <tbody>
                {artistResults.map((artist) => (
                  <tr key={artist.id} className="border-b border-kala-800 hover:bg-kala-800/50">
                    <td className="px-6 py-4 font-medium text-white">{artist.name}</td>
                    <td className="px-6 py-4 text-kala-300">{artist.bio}</td>
                    <td className="px-6 py-4 text-center">
                      <button onClick={() => handleAddLead(artist)} className="bg-teal-600 hover:bg-teal-500 text-white font-bold px-4 py-2 rounded-lg flex items-center gap-2 transition-colors"><UserPlus className="w-4 h-4" /> Add as Lead</button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Current Leads Table */}
      <div className="bg-kala-800/40 border border-kala-700/80 rounded-xl">
        <div className="p-4 border-b border-kala-700"><h3 className="font-bold text-white">Current Leads</h3></div>
        <div className="overflow-x-auto">
          {leads.length > 0 ? (
            <table className="w-full text-sm text-left">
              <thead className="text-xs text-kala-400 uppercase bg-kala-800/60"><tr>
                  <th className="px-6 py-3">Name</th>
                  <th className="px-6 py-3">Status</th>
                  <th className="px-6 py-3">Disambiguation</th>
                  <th className="px-6 py-3 text-center">Actions</th>
              </tr></thead>
              <tbody>
                {leads.map((lead) => (
                  <tr key={lead.id} className="border-b border-kala-800 hover:bg-kala-800/50">
                    <td className="px-6 py-4 font-medium text-white">{lead.name}</td>
                    <td className="px-6 py-4">
                      <span className={`px-2 py-1 text-xs font-medium rounded-full ${lead.status === 'New' ? 'bg-blue-900 text-blue-300' : lead.status === 'Contacted' ? 'bg-yellow-900 text-yellow-300' : 'bg-green-900 text-green-300'}`}>
                        {lead.status}
                      </span>
                    </td>
                    <td className="px-6 py-4 text-kala-300">{lead.bio}</td>
                    <td className="px-6 py-4 text-center">
                      <button className="text-teal-400 hover:text-teal-300 mr-4">Contact</button>
                      <button className="text-red-400 hover:text-red-300">Remove</button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : (
            <div className="text-center py-12 text-kala-500">
              <p>No leads have been added yet.</p>
              <p className="text-xs">Use one of the search tools above to find and add new leads.</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default LeadsAndAi;
