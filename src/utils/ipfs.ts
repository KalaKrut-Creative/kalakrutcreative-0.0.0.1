
const IPFS_API_KEY = import.meta.env.IPFS_API_KEY;
const IPFS_API_SECRET = import.meta.env.IPFS_API_SECRET;
// Using the specific Pinata gateway URL as requested.
const IPFS_GATEWAY_URL = "https://fuchsia-rational-cow-411.mypinata.cloud/ipfs/";

export const uploadToIPFS = async (file: File | Blob) => {
  // Check if the necessary credentials for Pinata are provided.
  if (!IPFS_API_KEY || !IPFS_API_SECRET) {
    console.warn(
      'IPFS environment variables (IPFS_API_KEY, IPFS_API_SECRET) are not set. Using placeholder data.'
    );
    // Simulate upload and return a placeholder CID.
    await new Promise((resolve) => setTimeout(resolve, 1000));
    const placeholderCid = `simulated-cid-${Date.now()}`;
    return `${IPFS_GATEWAY_URL}${placeholderCid}`;
  }

  // Use the Pinata API to upload the file.
  try {
    const formData = new FormData();
    formData.append('file', file);

    const response = await fetch('https://api.pinata.cloud/pinning/pinFileToIPFS', {
      method: 'POST',
      headers: {
        'pinata_api_key': IPFS_API_KEY,
        'pinata_secret_api_key': IPFS_API_SECRET,
      },
      body: formData,
    });

    if (!response.ok) {
        const errorData = await response.json().catch(() => ({ error: 'Failed to parse error response from Pinata.' }));
        console.error('Failed to upload to Pinata:', response.status, response.statusText, errorData);
        throw new Error(`Failed to upload to Pinata: ${errorData.error || response.statusText}`);
    }
    
    const data = await response.json();
    if (!data.IpfsHash) {
        console.error('Pinata upload response did not contain an IpfsHash', data);
        throw new Error('Pinata upload response did not contain an IpfsHash.');
    }
    
    // The gateway URL already ends with a slash, so no extra slash is needed.
    return `${IPFS_GATEWAY_URL}${data.IpfsHash}`;
  } catch (error) {
    console.error('IPFS upload via Pinata failed:', error);
    // Re-throw the error so the calling function knows the upload failed.
    throw error;
  }
};
