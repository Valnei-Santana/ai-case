import { loadEnv } from './env';

describe('loadEnv', () => {
  it('aplica os valores padrão', () => {
    expect(loadEnv({})).toMatchObject({
      PORT: 3000,
      LLM_PROVIDER: 'fake',
      LLM_TIMEOUT_MS: 8000,
      LLM_TOTAL_TIMEOUT_MS: 20000,
      LLM_MAX_RETRIES: 1,
      PROMPT_VERSION: 'v2',
      LLM_MAX_OUTPUT_TOKENS: 1024,
      LLM_CACHE_TTL_HOURS: 168,
    });
  });

  it('converte números vindos como texto', () => {
    expect(loadEnv({ LLM_TIMEOUT_MS: '5000' }).LLM_TIMEOUT_MS).toBe(5000);
  });

  it('exige a chave do Gemini quando ele é o provedor', () => {
    expect(() => loadEnv({ LLM_PROVIDER: 'gemini', GEMINI_API_KEY: '' })).toThrow(
      'GEMINI_API_KEY: é obrigatória quando LLM_PROVIDER=gemini',
    );
  });

  it('rejeita provedor desconhecido', () => {
    expect(() => loadEnv({ LLM_PROVIDER: 'outro' })).toThrow('LLM_PROVIDER');
  });
});
