export const API_BASE_URL = (import.meta.env || {}).VITE_API_BASE_URL || '';
export const PAYPAL_CLIENT_ID = (import.meta.env || {}).VITE_PAYPAL_CLIENT_ID || 'ATiwoEAqysBkHCa8YVJTTKpiwu0y-L6S_eWe6fkSj52rE5vjH3wDIMHWi6o9CNVswF-z5qzFkPLUBTMb';
export const PLATFORM_FEE_PERCENT = Number((import.meta.env || {}).VITE_PLATFORM_FEE_PERCENT || 5);
export const PLATFORM_WALLET_ADDRESS =
  (import.meta.env || {}).VITE_PLATFORM_WALLET_ADDRESS || 'PLATFORM_WALLET_ADDRESS_PLACEHOLDER';
export const PLATFORM_BANK_ACCOUNT =
  (import.meta.env || {}).VITE_PLATFORM_BANK_ACCOUNT || 'PLATFORM_BANK_ACCOUNT_PLACEHOLDER';
