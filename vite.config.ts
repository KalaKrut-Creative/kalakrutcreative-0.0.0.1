import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react-swc';
import path from 'path';

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');

  const devProxyTarget = env.VITE_DEV_PROXY_TARGET || 'http://localhost:8080';
  let clientApiUrl;

  if (mode === 'development') {
    clientApiUrl = ''; 
    console.log(`✅ [Vite] DEVELOPMENT mode. API calls proxied to: ${devProxyTarget}`);
  } else {
    clientApiUrl = env.VITE_API_BASE_URL || '';
    if (!clientApiUrl) {
      throw new Error('VITE_API_BASE_URL is required for production builds. Refusing to build with API requests routed to the frontend origin.');
    } else {
      console.log(`✅ [Vite] PRODUCTION mode. Using API URL: ${clientApiUrl}`);
    }
  }

  return {
    plugins: [react()],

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
      allowedHosts: ['.app.github.dev'],
      hmr: {
        protocol: 'wss',
        clientPort: 443,
      },
      headers: {
        'Permissions-Policy': 'clipboard-write=(self)',
        'Access-Control-Allow-Origin': '*',
        'Cross-Origin-Opener-Policy': 'same-origin-allow-popups',
      },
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
