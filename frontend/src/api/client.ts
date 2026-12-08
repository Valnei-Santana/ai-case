/**
 * Cliente HTTP mínimo para a API.
 *
 * Todas as chamadas usam caminhos relativos ("/api/..."): em desenvolvimento o
 * proxy do Vite encaminha para a API; em produção, o Nginx.
 */

/** Erro de API com status HTTP e corpo de resposta, para tratamento na interface. */
export class ApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly body: unknown,
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

export async function apiRequest<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(`/api${path}`, {
    ...init,
    headers: { 'Content-Type': 'application/json', ...init?.headers },
  });

  const body: unknown = await response.json().catch(() => null);

  if (!response.ok) {
    const message =
      body && typeof body === 'object' && 'message' in body
        ? String((body as { message: unknown }).message)
        : `Erro ${response.status} ao chamar ${path}`;
    throw new ApiError(message, response.status, body);
  }

  return body as T;
}
