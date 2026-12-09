import { useHealth } from '../api/health';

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
    <a
      href="/api/docs"
      target="_blank"
      rel="noreferrer"
      className={`api-status api-status--${state}`}
      title="Abrir a documentação da API (Swagger)"
    >
      <span aria-hidden="true">●</span>
      <span aria-live="polite">{isLoading ? labels.loading : labels[state]}</span>
      <span aria-hidden="true">↗</span>
      <span className="sr-only">(documentação da API, abre em nova aba)</span>
    </a>
  );
}
