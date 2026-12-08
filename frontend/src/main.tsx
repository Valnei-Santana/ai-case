import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import { App } from './App';
import './styles/global.css';

/**
 * Ponto de entrada do frontend.
 *
 * - QueryClientProvider (TanStack Query): cache, loading e erro das chamadas à API.
 * - BrowserRouter: navegação entre as telas (Plantas, Análise, Histórico).
 */
const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      // Uma nova tentativa automática em caso de falha de rede
      retry: 1,
      refetchOnWindowFocus: false,
    },
  },
});

const root = document.getElementById('root');
if (!root) {
  throw new Error('Elemento #root não encontrado no index.html');
}

createRoot(root).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        <App />
      </BrowserRouter>
    </QueryClientProvider>
  </StrictMode>,
);
