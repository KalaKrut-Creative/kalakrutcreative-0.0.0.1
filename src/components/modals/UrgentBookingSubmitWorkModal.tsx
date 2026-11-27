import React, { useState, useCallback } from 'react';
import axios from 'axios';
import { useToast } from '@/contexts/ToastContext';
import { useAuth } from '@/contexts/AuthContext';
import { API_BASE_URL } from '@/config';
import { Loader2, Upload, Send, Paperclip, X, FileText, Trash2, FolderUp } from 'lucide-react';

interface UrgentBookingSubmitWorkModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSubmit: () => void;
  bookingId: string;
  stagedUrls: string[];
  setStagedUrls: (updater: React.SetStateAction<string[]>) => void;
}

const UrgentBookingSubmitWorkModal: React.FC<UrgentBookingSubmitWorkModalProps> = ({
  isOpen,
  onClose,
  onSubmit,
  bookingId,
  stagedUrls,
  setStagedUrls,
}) => {
  const [files, setFiles] = useState<File[]>([]); // FIX: State to hold multiple files
  const [isUploading, setIsUploading] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const { notify } = useToast();
  const { token } = useAuth();

  // FIX: Handle multiple files from the input
  const handleFileChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    if (event.target.files) {
      setFiles(Array.from(event.target.files));
    }
  };

  // FIX: Logic to upload all selected files concurrently
  const handleUpload = async () => {
    if (files.length === 0) {
      notify('Please select one or more files to upload.', 'warning');
      return;
    }

    setIsUploading(true);
    const formData = new FormData();
    files.forEach(file => {
        // The backend (`upload.array('workFiles')`) expects all files under the same key
        formData.append('workFiles', file);
    });

    try {
      const response = await axios.post(`${API_BASE_URL}/api/urgent-bookings/${bookingId}/upload-work`, formData, {
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'multipart/form-data',
        },
        onUploadProgress: (progressEvent) => {
            // Optional: Implement a more detailed progress bar if needed
            const percentCompleted = Math.round((progressEvent.loaded * 100) / (progressEvent.total || 1));
            // console.log(`Upload Progress: ${percentCompleted}%`);
        },
      });

      const { paths } = response.data; // The backend now returns an array of paths
      if (!paths || !Array.isArray(paths)) {
          throw new Error("Server did not return a valid array of file paths.");
      }

      setStagedUrls(prevUrls => [...(prevUrls || []), ...paths]);
      setFiles([]); // Clear the file input
      notify(`${paths.length} file(s) uploaded successfully!`, 'success');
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
    setStagedUrls(prevUrls => prevUrls.filter(url => url !== urlToRemove));
    notify('File removed from the list.', 'info');
  };

  const handleSubmitForReview = async () => {
    if (!stagedUrls || stagedUrls.length === 0) {
        notify('You must upload at least one file before submitting for review.', 'error');
        return;
    }
    setIsSubmitting(true);
    try {
        await onSubmit();
    } catch (error) {
        // Error notification is handled by the parent component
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
                <FolderUp className="w-10 h-10 text-purple-400 flex-shrink-0" />
                <div>
                  <h3 className="font-semibold text-kala-200">Upload Your Deliverables</h3>
                  <p className="text-sm text-kala-400">You can select and upload multiple files at once.</p>
                </div>
            </div>

            <div>
                <label className="block text-sm font-medium text-kala-300 mb-2">1. Select and Upload Files</label>
                <div className="flex items-center gap-2">
                    <input 
                        id="file-upload"
                        type="file" 
                        multiple // FIX: Allow multiple file selection
                        onChange={handleFileChange} 
                        className="flex-grow text-sm text-kala-300 file:mr-4 file:py-2 file:px-4 file:rounded-full file:border-0 file:font-semibold file:bg-kala-700 file:text-kala-200 hover:file:bg-kala-600 cursor-pointer" 
                    />
                    <button onClick={handleUpload} disabled={files.length === 0 || isUploading} className="bg-blue-600 text-white px-4 py-2 rounded-lg flex items-center gap-2 disabled:opacity-50">
                        {isUploading ? <Loader2 className="animate-spin" size={16}/> : <Upload size={16}/>}
                        {isUploading ? 'Uploading...' : `Upload ${files.length} File(s)`} 
                    </button>
                </div>
                 {files.length > 0 && (
                    <div className='text-xs text-kala-400 mt-2'>
                        Selected: {files.map(f => f.name).join(', ')}
                    </div>
                )}
            </div>

            {(stagedUrls && stagedUrls.length > 0) && (
                <div>
                    <h3 className="text-sm font-medium text-kala-300 mb-2">Staged Files for Submission:</h3>
                    <ul className="bg-kala-900/50 p-3 rounded-lg space-y-2 max-h-40 overflow-y-auto">
                        {stagedUrls
                          .filter(path => !!path) 
                          .map((path, index) => (
                            <li key={index} className="flex items-center justify-between text-sm animate-in fade-in group">
                                <div className="flex items-center gap-2 text-purple-400 overflow-hidden">
                                    <Paperclip size={14}/>
                                    <span className="truncate">{path.split('/').pop() || 'uploaded-file'}</span>
                                </div>
                                <button onClick={() => handleRemoveUrl(path)} className="p-1 text-kala-500 hover:text-red-500 opacity-0 group-hover:opacity-100 transition-opacity">
                                  <Trash2 size={14} />
                                </button>
                            </li>
                        ))}
                    </ul>
                </div>
            )}
        </div>

        <footer className="p-4 border-t border-kala-700 flex justify-end items-center gap-3">
            <p className="text-sm text-kala-400 mr-auto">Your files will be submitted for the client's approval.</p>
            <button onClick={onClose} className="px-4 py-2 text-sm font-semibold text-kala-300 rounded-lg hover:bg-kala-700">Cancel</button>
            <button 
                onClick={handleSubmitForReview} 
                disabled={isSubmitting || !stagedUrls || stagedUrls.length === 0} 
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
