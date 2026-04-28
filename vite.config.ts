
import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { nodePolyfills } from 'vite-plugin-node-polyfills';
import path from 'path';
import fs from 'fs';

export default defineConfig(({ command, mode }) => {
  const env = loadEnv(mode, process.cwd(), '');

  return {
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
      {
        name: 'mock-data-interceptor',
        configureServer(server) {
          server.middlewares.use((req, res, next) => {
            if (command === 'serve' && req.url && req.url.startsWith('/api/') && req.url.endsWith('.json')) {
              const mockFilePath = path.join(__dirname, 'public', req.url);
              if (fs.existsSync(mockFilePath)) {
                res.setHeader('Content-Type', 'application/json');
                fs.createReadStream(mockFilePath).pipe(res);
                return;
              }
            }
            next();
          });
        },
      },
    ],
    define: {
      'process.env': {},
      global: 'globalThis',
    },
    resolve: {
      alias: {
        '@': path.resolve(__dirname, './src'),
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
      port: 9002,
      strictPort: true,
      hmr: {
        overlay: false
      },
      headers: {
        'Access-Control-Allow-Origin': '*',
        'Cross-Origin-Opener-Policy': 'same-origin-allow-popups',
      },
      proxy: {
        '/api': {
          target: env.VITE_API_URL || 'http://localhost:8082',
          changeOrigin: true,
          secure: false,
        },
      },
      watch: {
        ignored: [
          '**/artifacts/**',
          '**/server/src/generated/client/**'
        ]
      }
    },
  };
});
