const env = import.meta.env;

// ============================================
// API Configuration (Corrected)
// ============================================

const getApiBaseUrl = (): string => {
  // CORRECTED LOGIC: Check for the development environment first.
  if (import.meta.env.DEV) {
    const { protocol, host } = window.location;
    
    // This logic correctly transforms the frontend dev server port (e.g., 9000)
    // to the backend server port (8080) for environments like Gitpod.
    const newHost = host.replace(/^9000-/, '8080-');

    if (newHost === host) {
      // Fallback for local development if the port replacement fails (e.g., running on localhost).
      return 'http://localhost:8080';
    }

    // For Gitpod or similar environments, construct the full backend URL.
    return `${protocol}//${newHost}`;
  }

  // For PRODUCTION:
  // 1. Check for a specific environment variable.
  if (import.meta.env.VITE_API_BASE_URL) {
    return import.meta.env.VITE_API_BASE_URL;
  }
  
  // 2. Fallback to assuming the API is on the same domain.
  return window.location.origin;
};

export const API_BASE_URL = getApiBaseUrl();

console.log('✅ [Config] CORRECTED API_BASE_URL logic applied:', API_BASE_URL);

// --- UNCHANGED EXPORTS ---
export const PAYPAL_CLIENT_ID = env.VITE_PAYPAL_CLIENT_ID || 'ATiwoEAqysBkHCa8YVJTTKpiwu0y-L6S_eWe6fkSj52rE5vjH3wDIMHWi6o9CNVswF-z5qzFkPLUBTMb';
export const PLATFORM_FEE_PERCENT = Number(env.VITE_PLATFORM_FEE_PERCENT || 5);
export const PLATFORM_WALLET_ADDRESS =
  env.VITE_PLATFORM_WALLET_ADDRESS || 'PLATFORM_WALLET_ADDRESS_PLACEHOLDER';
export const PLATFORM_BANK_ACCOUNT =
  env.VITE_PLATFORM_BANK_ACCOUNT || 'PLATFORM_BANK_ACCOUNT_PLACEHOLDER';
