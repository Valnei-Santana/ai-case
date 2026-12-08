import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

/**
 * Configuração do Vite.
 *
 * Em desenvolvimento, o proxy encaminha /api para a API NestJS (porta 3000).
 * Assim o frontend sempre chama "/api/..." no mesmo domínio, igual em produção,
 * onde quem faz esse papel é o Nginx (ver nginx.conf). Sem problemas de CORS.
 */
export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    proxy: {
      '/api': 'http://localhost:3000',
    },
  },
});
