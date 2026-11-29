import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

// In dev, Vite proxies /api to the API so the browser sees one origin (cookies just work).
// In Docker, nginx does the same job (see docker/nginx.conf).
export default defineConfig({
  plugins: [react()],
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
});
