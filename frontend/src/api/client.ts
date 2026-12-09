export interface ValidationDetail {
  field: string;
  message: string;
}

export class ApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly details: ValidationDetail[],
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

  const body = (await response.json().catch(() => null)) as {
    message?: unknown;
    details?: ValidationDetail[];
  } | null;

  if (!response.ok) {
    const message =
      typeof body?.message === 'string' ? body.message : `Erro ${response.status} ao chamar a API`;
    throw new ApiError(message, response.status, body?.details ?? []);
  }

  return body as T;
}

export function errorMessage(error: unknown): string {
  if (error instanceof ApiError) return error.message;
  if (error instanceof TypeError) return 'Não foi possível conectar à API.';
  return 'Ocorreu um erro inesperado.';
}

export function fieldErrors(error: unknown): Record<string, string> {
  if (!(error instanceof ApiError)) return {};
  return Object.fromEntries(error.details.map((detail) => [detail.field, detail.message]));
}
