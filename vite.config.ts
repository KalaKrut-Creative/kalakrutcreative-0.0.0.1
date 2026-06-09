
import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react-swc';
import path from 'path';

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');

  return {
    plugins: [react()],
    define: {
      'process.env': JSON.stringify(env),
      'import.meta.env': JSON.stringify(env),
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
      host: '0.0.0.0',
      port: 9000,
      allowedHosts: true,
      hmr: {
        // The `protocol` needs to be 'wss' for the secure WebSocket connection
        // used by the cloud workstation's proxy.
        protocol: 'wss',
        // The `clientPort` should be 443, the standard port for HTTPS,
        // as the connection is made to the public-facing proxy.
        clientPort: 443,
        // Explicitly set the host to handle proxies in cloud environments.
        host: process.env.RENDER_EXTERNAL_HOSTNAME || (process.env.GITPOD_WORKSPACE_URL && new URL(process.env.GITPOD_WORKSPACE_URL).hostname) || undefined
      },
      headers: {
        'Access-Control-Allow-Origin': '*',
        'Cross-Origin-Opener-Policy': 'same-origin-allow-popups',
      },
      proxy: {
        '/api': {
          target: env.VITE_API_BASE_URL || 'http://localhost:8080',
          changeOrigin: true,
          secure: false,
          ws: true,
          // Add logging to debug proxy behavior
          logLevel: 'debug',
          onProxyReq(proxyReq, req, res) {
            console.log(`[PROXY] -> ${req.method} ${req.url}`);
          },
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
        port: 9000,
        allowedHosts: true
    }
  };
});
