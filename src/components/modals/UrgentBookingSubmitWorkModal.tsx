import React, { useState, useCallback } from 'react';
import axios from 'axios';
import { useToast } from '@/contexts/ToastContext';
import { useAuth } from '@/contexts/AuthContext';
import { API_BASE_URL } from '@/config';
import { Loader2, Upload, Send, Paperclip, X, FileText, Trash2 } from 'lucide-react';

// The props are changed to make this a controlled component.
// State for the URLs is now managed by the parent.
interface UrgentBookingSubmitWorkModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSubmit: () => void; // onSubmit no longer needs to pass data up; the parent already has it.
  bookingId: string;
  stagedUrls: string[]; // The list of URLs is now passed down as a prop.
  setStagedUrls: (updater: React.SetStateAction<string[]>) => void; // The function to update the list is passed down.
}

const UrgentBookingSubmitWorkModal: React.FC<UrgentBookingSubmitWorkModalProps> = ({
  isOpen,
  onClose,
  onSubmit,
  bookingId,
  stagedUrls,
  setStagedUrls,
}) => {
  const [file, setFile] = useState<File | null>(null);
  const [isUploading, setIsUploading] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const { notify } = useToast();
  const { token } = useAuth();

  // The useEffect block was removed because this component no longer manages its own state for the URL list.
  // The parent component is now responsible for initializing the `stagedUrls`.

  const handleFileChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    if (event.target.files && event.target.files[0]) {
      setFile(event.target.files[0]);
    }
  };

  const handleUpload = async () => {
    if (!file) {
      notify('Please select a file to upload.', 'warning');
      return;
    }

    setIsUploading(true);
    const formData = new FormData();
    formData.append('workFile', file);

    try {
      const response = await axios.post(`${API_BASE_URL}/api/urgent-bookings/${bookingId}/upload-work`, formData, {
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'multipart/form-data',
        },
      });

      const { url } = response.data;
      // Update the parent's state using the passed-in function.
      setStagedUrls(prevUrls => [...prevUrls, url]);
      setFile(null); // Reset file input
      notify('File uploaded successfully!', 'success');
    } catch (error) {
      const errorMessage = axios.isAxiosError(error) && error.response?.data?.error
        ? error.response.data.error
        : 'An unexpected error occurred';
      notify(`Upload Error: ${errorMessage}`, 'error');
    } finally {
      setIsUploading(false);
    }
  };

  const handleRemoveUrl = (urlToRemove: string) => {
    // Update the parent's state.
    setStagedUrls(prevUrls => prevUrls.filter(url => url !== urlToRemove));
    notify('File removed from the list.', 'info');
  };

  const handleSubmitForReview = async () => {
    if (stagedUrls.length === 0) {
        notify('You must upload at least one file before submitting for review.', 'error');
        return;
    }
    setIsSubmitting(true);
    try {
        await onSubmit();
    } catch (error) {
        // Error notification is now handled in the parent's `handleAction` wrapper.
    } finally {
        setIsSubmitting(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div className={`fixed inset-0 bg-black bg-opacity-70 z-50 flex justify-center items-center`} onClick={onClose}>
      <div className="bg-kala-800 border border-kala-700 rounded-2xl shadow-2xl w-full max-w-2xl text-white flex flex-col" onClick={e => e.stopPropagation()}>
        <header className="p-4 flex justify-between items-center border-b border-kala-700">
          <h2 className="text-xl font-bold">Submit Work</h2>
          <button onClick={onClose} className="text-kala-400 hover:text-white">
            <X size={24} />
          </button>
        </header>

        <div className="p-6 space-y-4">
            <div className="bg-kala-900/50 p-4 rounded-lg flex items-center gap-4">
                <FileText className="w-10 h-10 text-purple-400 flex-shrink-0" />
                <div>
                  <h3 className="font-semibold text-kala-200">Upload Your Deliverables</h3>
                  <p className="text-sm text-kala-400">Upload files one by one. The list will be saved if you close this window.</p>
                </div>
            </div>

            <div>
                <label className="block text-sm font-medium text-kala-300 mb-2">1. Select and Upload Files</label>
                <div className="flex items-center gap-2">
                    <input 
                        id="file-upload"
                        type="file" 
                        onChange={handleFileChange} 
                        className="flex-grow text-sm text-kala-300 file:mr-4 file:py-2 file:px-4 file:rounded-full file:border-0 file:font-semibold file:bg-kala-700 file:text-kala-200 hover:file:bg-kala-600 cursor-pointer" 
                    />
                    <button onClick={handleUpload} disabled={!file || isUploading} className="bg-blue-600 text-white px-4 py-2 rounded-lg flex items-center gap-2 disabled:opacity-50">
                        {isUploading ? <Loader2 className="animate-spin" size={16}/> : <Upload size={16}/>}
                        Upload
                    </button>
                </div>
            </div>

            {(stagedUrls.length > 0) && (
                <div>
                    <h3 className="text-sm font-medium text-kala-300 mb-2">Uploaded Files (Visible to you until submission):</h3>
                    <ul className="bg-kala-900/50 p-3 rounded-lg space-y-2 max-h-40 overflow-y-auto">
                        {stagedUrls.map((url, index) => (
                            <li key={index} className="flex items-center justify-between text-sm animate-in fade-in group">
                                <a href={url} target="_blank" rel="noopener noreferrer" className="flex items-center gap-2 text-purple-400 hover:underline overflow-hidden">
                                    <Paperclip size={14}/>
                                    <span className="truncate">{decodeURIComponent(url.split('/').pop()?.split('?')[0] || '')}</span>
                                </a>
                                <button onClick={() => handleRemoveUrl(url)} className="p-1 text-kala-500 hover:text-red-500 opacity-0 group-hover:opacity-100 transition-opacity">
                                  <Trash2 size={14} />
                                </button>
                            </li>
                        ))}
                    </ul>
                </div>
            )}
        </div>

        <footer className="p-4 border-t border-kala-700 flex justify-end items-center gap-3">
            <p className="text-sm text-kala-400 mr-auto">Your files are saved. Submit when you are ready.</p>
            <button onClick={onClose} className="px-4 py-2 text-sm font-semibold text-kala-300 rounded-lg hover:bg-kala-700">Cancel</button>
            <button 
                onClick={handleSubmitForReview} 
                disabled={isSubmitting || stagedUrls.length === 0} 
                className="bg-green-600 text-white px-6 py-2 rounded-lg flex items-center gap-2 disabled:opacity-50"
            >
                {isSubmitting ? <Loader2 className="animate-spin" size={16}/> : <Send size={16}/>}
                Submit for Final Review
            </button>
        </footer>
      </div>
    </div>
  );
};

export default UrgentBookingSubmitWorkModal;
