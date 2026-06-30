import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react-swc';
import path from 'path';

// ============================================
// Vite Config (Definitive Fix - Corrected)
// ============================================

export default defineConfig(({ mode }) => {

  const devProxyTarget = 'http://localhost:8080';
  let clientApiUrl;

  if (mode === 'development') {
    clientApiUrl = '';
    console.log('✅ [Vite] Running in DEVELOPMENT mode. API calls will be proxied.');
  } else {
    clientApiUrl = 'http://localhost:8080';
    console.log('✅ [Vite] Running in PRODUCTION/PREVIEW mode. API URL is hardcoded.');
  }

  return {
    plugins: [react()],
    
    // Definitive Fix: Inject the correct API URL into the client-side code.
    define: {
      'import.meta.env.VITE_API_BASE_URL': JSON.stringify(clientApiUrl),
    },

    resolve: {
      alias: {
        '@': path.resolve(__dirname, './src'),
        '~': path.resolve(__dirname, '.'),
      },
      dedupe: ['ethers', '@web3modal/ethers', '@google/generative-ai']
    },
    
    build: {
      sourcemap: true,
      target: 'esnext',
      minify: 'esbuild',
      commonjsOptions: {
        transformMixedEsModules: true,
      },
      treeshake: false,
    },
    
    esbuild: {
      keepNames: true,
    },

    optimizeDeps: {
      exclude: ['server'],
    },
    
    server: {
      host: '127.0.0.1',
      port: 9000,
      strictPort: false,
      // RESTORED: HMR configuration for Gitpod/secure environments
      hmr: {
        protocol: 'wss',
        clientPort: 443,
      },
      // RESTORED: Custom headers for CORS during development
      headers: {
        'Access-Control-Allow-Origin': '*',
        'Cross-Origin-Opener-Policy': 'same-origin-allow-popups',
      },
      // Proxy configuration for `development` mode
      proxy: {
        '/api': {
          target: devProxyTarget,
          changeOrigin: true,
          secure: false,
          ws: true,
          logLevel: 'debug',
        },
      },
      watch: {
        ignored: [
          '**/artifacts/**',
          '**/server/src/generated/client/**'
        ]
      }
    },

    preview: {
        host: '0.0.0.0',
        port: 9001,
        allowedHosts: true
    }
  };
});
