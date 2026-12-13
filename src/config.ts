// src/config.ts

// --- Environment-driven Configuration ---

// These fallbacks are for local development if environment variables are not set.
const defaultFrontendUrl = 'http://localhost:3000';
const defaultW3mUrl = 'https://kalakrutcreativekg1-3047-4bbf8.web.app'; // Production URL as a safe fallback

// --- URL & API Configuration ---

/**
 * The primary origin of the frontend application.
 * Injected via VITE_FRONTEND_URL environment variable during the build process.
 */
export const FRONTEND_URL = import.meta.env.VITE_FRONTEND_URL || '';

/**
 * The base URL for all backend API calls.
 * Injected via VITE_API_BASE_URL environment variable.
 */
// DEFINITIVE FIX: Use nullish coalescing ('??') instead of OR ('||').
// This correctly respects the empty string ('') set by vite.config.ts in development,
// enabling the proxy to work, while still providing a fallback for undefined values.
export const API_BASE_URL = import.meta.env.VITE_API_BASE_URL ?? '';

/**
 * A persistent, absolute URL for WalletConnect metadata. This is CRITICAL.
 * It MUST point to a stable, publicly accessible domain for WalletConnect to work in sandboxed iframes.
 * Sourced from VITE_W3M_URL.
 */
export const WEB3MODAL_METADATA_URL = import.meta.env.VITE_W3M_URL || defaultW3mUrl;

// --- Payment & Fee Configuration ---

/**
 * The client ID for PayPal integrations.
 * Sourced from VITE_PAYPAL_CLIENT_ID.
 */
export const PAYPAL_CLIENT_ID = import.meta.env.VITE_PAYPAL_CLIENT_ID || 'sb'; // 'sb' is a common placeholder for sandbox

/**
 * The platform's percentage fee for transactions.
 * Sourced from VITE_PLATFORM_FEE_PERCENT.
 */
export const PLATFORM_FEE_PERCENT = Number(import.meta.env.VITE_PLATFORM_FEE_PERCENT) || 5;

/**
 * The platform's wallet address for receiving fees.
 * Sourced from VITE_PLATFORM_WALLET_ADDRESS.
 */
export const PLATFORM_WALLET_ADDRESS = import.meta.env.VITE_PLATFORM_WALLET_ADDRESS || '';

/**
 * The platform's bank account details for fiat transactions.
 * Sourced from VITE_PLATFORM_BANK_ACCOUNT.
 */
export const PLATFORM_BANK_ACCOUNT = import.meta.env.VITE_PLATFORM_BANK_ACCOUNT || '';

if (!import.meta.env.DEV && !API_BASE_URL) {
  console.error('[Config] VITE_API_BASE_URL is missing from this production build. API requests cannot be routed safely.');
}
