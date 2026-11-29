import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

// In dev, Vite proxies /api to the API so the browser sees one origin (cookies just work).
// In Docker, nginx does the same job (see docker/nginx.conf).
// `--mode demo` builds a static, backend-free demo (see src/demo/fake-api.ts) with relative
// asset paths so it can live under any URL (GitHub Pages project site, artifact host).
export default defineConfig(({ mode }) => ({
  base: mode === 'demo' ? './' : '/',
  plugins: [react()],
  build: {
    target: 'es2022', // top-level await in main.tsx (demo mode)
  },
  server: {
    port: 5173,
    host: true,
    proxy: {
      '/api': process.env.API_URL ?? 'http://localhost:3000',
    },
  },
  preview: {
    port: 4173,
    proxy: {
      '/api': process.env.API_URL ?? 'http://localhost:3000',
    },
  },
}));
