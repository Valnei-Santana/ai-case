import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    // Mesmo caminho /api que o Nginx usa em produção: sem CORS.
    proxy: {
      '/api': 'http://localhost:3000',
    },
  },
});
