import { GeminiProvider } from './gemini.provider';
import { LlmError } from './llm.errors';

const request = { system: 'instruções', user: '{"violations":[]}', timeoutMs: 1000 };

function mockFetch(implementation: (url: string, init: RequestInit) => Promise<Response>) {
  return jest
    .spyOn(global, 'fetch')
    .mockImplementation((url, init) => implementation(String(url), init ?? {}));
}

describe('GeminiProvider', () => {
  const provider = new GeminiProvider('chave-de-teste', 'gemini-2.5-flash', 512);

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('envia o prompt e extrai texto e consumo de tokens', async () => {
    const fetchMock = mockFetch(async () =>
      Response.json({
        candidates: [{ content: { parts: [{ text: '{"ok":' }, { text: 'true}' }] } }],
        usageMetadata: { promptTokenCount: 120, candidatesTokenCount: 80 },
      }),
    );

    const result = await provider.generate(request);

    expect(result).toEqual({ text: '{"ok":true}', inputTokens: 120, outputTokens: 80 });
    const [url, init] = fetchMock.mock.calls[0];
    expect(String(url)).toContain('/models/gemini-2.5-flash:generateContent');
    expect((init?.headers as Record<string, string>)['x-goog-api-key']).toBe('chave-de-teste');
    const body = JSON.parse(String(init?.body));
    expect(body.generationConfig.responseMimeType).toBe('application/json');
    expect(body.generationConfig.maxOutputTokens).toBe(512);
    expect(body.systemInstruction.parts[0].text).toBe('instruções');
  });

  it('não repete quando a resposta é cortada no limite de tokens', async () => {
    mockFetch(async () =>
      Response.json({
        candidates: [
          { content: { parts: [{ text: '{"diagnosis":"Calor e' }] }, finishReason: 'MAX_TOKENS' },
        ],
      }),
    );

    const error = await provider.generate(request).catch((caught: unknown) => caught);

    expect(error).toBeInstanceOf(LlmError);
    expect((error as LlmError).retryable).toBe(false);
    expect((error as LlmError).message).toBe('Resposta do Gemini cortada no limite de 512 tokens');
  });

  it.each([
    [429, true],
    [503, true],
    [400, false],
    [401, false],
  ])('HTTP %s: erro repetível = %s', async (status, retryable) => {
    mockFetch(async () => new Response('erro', { status }));

    const error = await provider.generate(request).catch((caught: unknown) => caught);

    expect(error).toBeInstanceOf(LlmError);
    expect((error as LlmError).retryable).toBe(retryable);
  });

  it('inclui a mensagem de erro do Gemini no motivo da falha', async () => {
    mockFetch(async () =>
      Response.json(
        { error: { message: 'API key not valid. Please pass a valid API key.' } },
        { status: 400 },
      ),
    );

    await expect(provider.generate(request)).rejects.toThrow(
      'Gemini respondeu HTTP 400: API key not valid. Please pass a valid API key.',
    );
  });

  it('interrompe a chamada no timeout', async () => {
    mockFetch(
      (_url, init) =>
        new Promise((_resolve, reject) => {
          init.signal?.addEventListener('abort', () => reject(new Error('aborted')));
        }),
    );

    const error = await provider
      .generate({ ...request, timeoutMs: 20 })
      .catch((caught: unknown) => caught);

    expect(error).toMatchObject({ kind: 'TIMEOUT', retryable: true });
  });

  it('trata resposta sem texto como falha repetível', async () => {
    mockFetch(async () => Response.json({ candidates: [] }));

    await expect(provider.generate(request)).rejects.toMatchObject({ kind: 'EMPTY' });
  });

  it('trata falha de rede como repetível', async () => {
    mockFetch(async () => {
      throw new TypeError('fetch failed');
    });

    await expect(provider.generate(request)).rejects.toMatchObject({
      kind: 'NETWORK',
      retryable: true,
    });
  });
});
