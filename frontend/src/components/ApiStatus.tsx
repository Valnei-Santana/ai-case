import { useHealth } from '../api/health';

/**
 * Indicador do status da API no cabeçalho.
 * Serve também como primeira prova de que front e back estão conectados.
 */
export function ApiStatus() {
  const { data, isLoading, isError } = useHealth();

  let state: 'loading' | 'online' | 'offline' = 'loading';
  if (isError) state = 'offline';
  else if (data?.status === 'ok') state = 'online';

  const labels = {
    loading: 'API: verificando…',
    online: 'API: online',
    offline: 'API: offline',
  };

  return (
    <p className={`api-status api-status--${state}`} role="status" aria-live="polite">
      <span aria-hidden="true">●</span> {isLoading ? labels.loading : labels[state]}
    </p>
  );
}
