import { LlmError } from './llm.errors';
import type { LlmProvider, LlmRawResponse, LlmRequest } from './llm-provider';

const BASE_URL = 'https://generativelanguage.googleapis.com/v1beta/models';

interface GeminiErrorBody {
  error?: { message?: string };
}

async function readErrorMessage(response: Response): Promise<string> {
  const body = (await response.json().catch(() => null)) as GeminiErrorBody | null;
  const message = body?.error?.message?.trim();
  return message ? `: ${message.slice(0, 200)}` : '';
}

interface GeminiResponse {
  candidates?: { content?: { parts?: { text?: string }[] }; finishReason?: string }[];
  usageMetadata?: { promptTokenCount?: number; candidatesTokenCount?: number };
}

export class GeminiProvider implements LlmProvider {
  readonly name = 'gemini';

  constructor(
    private readonly apiKey: string,
    readonly model: string,
    private readonly maxOutputTokens = 1024,
  ) {}

  async generate({ system, user, timeoutMs }: LlmRequest): Promise<LlmRawResponse> {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);

    try {
      const response = await fetch(
        `${BASE_URL}/${encodeURIComponent(this.model)}:generateContent`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'x-goog-api-key': this.apiKey },
          body: JSON.stringify({
            systemInstruction: { parts: [{ text: system }] },
            contents: [{ role: 'user', parts: [{ text: user }] }],
            generationConfig: {
              responseMimeType: 'application/json',
              temperature: 0.2,
              maxOutputTokens: this.maxOutputTokens,
            },
          }),
          signal: controller.signal,
        },
      );

      if (!response.ok) {
        // 429 e 5xx são temporários; 4xx (chave inválida, requisição malformada) não adianta repetir.
        const retryable = response.status === 429 || response.status >= 500;
        throw new LlmError(
          `Gemini respondeu HTTP ${response.status}${await readErrorMessage(response)}`,
          retryable ? 'UNAVAILABLE' : 'REJECTED',
          retryable,
        );
      }

      const body = (await response.json()) as GeminiResponse;
      // Resposta cortada no teto é JSON incompleto; repetir gastaria os mesmos tokens.
      if (body.candidates?.[0]?.finishReason === 'MAX_TOKENS') {
        throw new LlmError(
          `Resposta do Gemini cortada no limite de ${this.maxOutputTokens} tokens`,
          'REJECTED',
          false,
        );
      }
      const text = (body.candidates?.[0]?.content?.parts ?? [])
        .map((part) => part.text ?? '')
        .join('');
      if (!text.trim()) {
        throw new LlmError('Gemini retornou uma resposta vazia', 'EMPTY', true);
      }

      return {
        text,
        inputTokens: body.usageMetadata?.promptTokenCount,
        outputTokens: body.usageMetadata?.candidatesTokenCount,
      };
    } catch (error) {
      if (error instanceof LlmError) throw error;
      if (controller.signal.aborted) {
        throw new LlmError(`Gemini não respondeu em ${timeoutMs} ms`, 'TIMEOUT', true);
      }
      throw new LlmError('Falha de rede ao chamar o Gemini', 'NETWORK', true);
    } finally {
      clearTimeout(timer);
    }
  }
}
