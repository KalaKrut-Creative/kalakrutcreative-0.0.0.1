import { API_BASE_URL } from '@/config';

/**
 * Uploads a file to IPFS using the Pinata API.
 * @param file The file to upload.
 * @returns The IPFS gateway URL for the uploaded file.
 * @throws Throws an error if the upload fails.
 */
export const uploadToIPFS = async (file: File | Blob): Promise<string> => {
  const formData = new FormData();
  formData.append('file', file);
  const token = localStorage.getItem('kk_token');
  if (!token) throw new Error('Authentication is required to upload IPFS content.');

  const response = await fetch(`${API_BASE_URL}/api/nfts/ipfs/upload`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}` },
    body: formData,
  });
  const data = await response.json();
  if (!response.ok) throw new Error(data.error || 'Failed to upload file to IPFS.');
  return data.url;
};
