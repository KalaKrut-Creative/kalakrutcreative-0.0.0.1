/// <reference types="vite/client" />


interface ImportMetaEnv {
  readonly VITE_API_BASE_URL?: string;
  readonly VITE_FRONTEND_URL?: string;
  readonly VITE_PAYPAL_CLIENT_ID?: string;
  readonly VITE_PLATFORM_FEE_PERCENT?: string;
  readonly VITE_PLATFORM_WALLET_ADDRESS?: string;
  readonly VITE_PLATFORM_BANK_ACCOUNT?: string;
  readonly VITE_API_KEY?: string;
  readonly VITE_CONTRACT_FACTORY_ADDRESS?: string;
}

declare module '../../artifacts/contracts/*/*.json' {
  const value: { abi: unknown[] };
  export default value;
}


declare module '*ContractFactory.json' {
  const value: { abi: unknown[] } | unknown[];
  export default value;
}
