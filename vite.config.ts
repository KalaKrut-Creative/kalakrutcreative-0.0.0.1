import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { nodePolyfills } from 'vite-plugin-node-polyfills';
import path from 'path';

export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
    nodePolyfills({
      globals: {
        Buffer: true,
        global: true,
        process: true,
      },
    }),
  ],
  define: {
    'process.env': {},
    global: 'globalThis',
  },
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src'),
    },
    // This forces all packages to use the EXACT same instance of ethers
    dedupe: ['ethers', '@web3modal/ethers', '@google/generative-ai'] 
  },
  build: {
    sourcemap: true, // Explicitly enable sourcemaps
    target: 'esnext',
    minify: 'esbuild',
    commonjsOptions: {
      transformMixedEsModules: true, // Crucial for Coinbase SDK compatibility
    }
  },
  esbuild: {
    keepNames: true, // Prevents ze, Ge, hs errors
  },
  optimizeDeps: {
    exclude: ['server'],
  },
  server: {
    host: '0.0.0.0',
    port: 9002,
    strictPort: true,
    hmr: {
      clientPort: 443
    },
    headers: {
      'Access-Control-Allow-Origin': '*',
      'Cross-Origin-Opener-Policy': 'same-origin-allow-popups',
    },
    proxy: {
      '/api': {
        target: 'http://localhost:8080',
        changeOrigin: true,
        secure: false
      }
    }
  }
});
