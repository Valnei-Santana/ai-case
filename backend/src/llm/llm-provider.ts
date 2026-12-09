export const LLM_PROVIDER = Symbol('LLM_PROVIDER');

export interface LlmRequest {
  system: string;
  user: string;
  timeoutMs: number;
}

export interface LlmRawResponse {
  text: string;
  inputTokens?: number;
  outputTokens?: number;
}

export interface LlmProvider {
  readonly name: string;
  readonly model: string;
  generate(request: LlmRequest): Promise<LlmRawResponse>;
}
