import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
// cache-bust: 20261221

export default defineConfig({
  plugins: [react()],
  build: {
    cssMinify: false,
  },
  server: {
    port: 5173,
    proxy: {
      '/api': {
        target: 'http://localhost:5000',
        changeOrigin: true,
      },
    },
  },
});
