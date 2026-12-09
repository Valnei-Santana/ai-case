import type { LlmProvider, LlmRawResponse, LlmRequest } from '../../src/llm/llm-provider';

type Handler = (request: LlmRequest, call: number) => Promise<LlmRawResponse>;

// Provedor controlado pelos testes: cada cenário define o que o "LLM" responde.
export class StubLlm implements LlmProvider {
  readonly name = 'stub';
  readonly model = 'stub-1';
  readonly requests: LlmRequest[] = [];

  constructor(private handler: Handler) {}

  get calls(): number {
    return this.requests.length;
  }

  respondWith(handler: Handler): void {
    this.handler = handler;
  }

  async generate(request: LlmRequest): Promise<LlmRawResponse> {
    this.requests.push(request);
    return this.handler(request, this.requests.length);
  }
}

export function jsonResponse(body: unknown, tokens = { input: 100, output: 50 }): LlmRawResponse {
  return { text: JSON.stringify(body), inputTokens: tokens.input, outputTokens: tokens.output };
}
