interface PinataSuccessResponse {
  IpfsHash: string;
  PinSize: number;
  Timestamp: string;
}

interface PinataErrorResponse {
  error: string;
}

const IPFS_API_KEY = import.meta.env.VITE_IPFS_API_KEY;
const IPFS_API_SECRET = import.meta.env.VITE_IPFS_API_SECRET;
const IPFS_GATEWAY_URL = "https://fuchsia-rational-cow-411.mypinata.cloud/ipfs/";

export const uploadToIPFS = async (file: File | Blob): Promise<string> => {
  if (!IPFS_API_KEY || !IPFS_API_SECRET) {
    console.warn('IPFS environment variables are not set. Using placeholder data.');
    await new Promise((resolve) => setTimeout(resolve, 1000));
    const placeholderCid = `simulated-cid-${Date.now()}`;
    return `${IPFS_GATEWAY_URL}${placeholderCid}`;
  }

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
      const errorData: PinataErrorResponse = await response.json().catch(() => ({ error: 'Failed to parse error response from Pinata.' }));
      console.error('Failed to upload to Pinata:', response.status, response.statusText, errorData);
      throw new Error(`Failed to upload to Pinata: ${errorData.error || response.statusText}`);
    }
    
    const data: PinataSuccessResponse = await response.json();
    if (!data.IpfsHash) {
      console.error('Pinata upload response did not contain an IpfsHash', data);
      throw new Error('Pinata upload response did not contain an IpfsHash.');
    }
    
    return `${IPFS_GATEWAY_URL}${data.IpfsHash}`;
  } catch (error: unknown) {
    console.error('IPFS upload via Pinata failed:', error);
    if (error instanceof Error) {
        throw error;
    }
    throw new Error('An unknown error occurred during IPFS upload.');
  }
};
