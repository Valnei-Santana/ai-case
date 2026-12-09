import { Inject, Injectable, Logger } from '@nestjs/common';
import { ENV, type Env } from '../config/env';
import { LlmError } from './llm.errors';
import { type LlmOutput, llmOutputSchema } from './llm-output.schema';
import { LLM_PROVIDER, type LlmProvider } from './llm-provider';
import { type PromptTemplate, type RecommendationContext, getPrompt } from './prompts';

export interface LlmTrace {
  provider: string;
  model: string;
  promptVersion: string;
  latencyMs: number;
  inputTokens: number | null;
  outputTokens: number | null;
  attempts: number;
  error: string | null;
}

export interface LlmIdentity {
  provider: string;
  model: string;
  promptVersion: string;
}

export type LlmResult =
  { ok: true; output: LlmOutput; trace: LlmTrace } | { ok: false; error: string; trace: LlmTrace };

type ParseResult = { ok: true; data: LlmOutput } | { ok: false; error: string };

function sum(total: number | null, value: number | undefined): number | null {
  return value === undefined ? total : (total ?? 0) + value;
}

function wait(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export function parseLlmOutput(text: string): ParseResult {
  const cleaned = text
    .trim()
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/, '');

  let json: unknown;
  try {
    json = JSON.parse(cleaned);
  } catch {
    return { ok: false, error: 'a resposta não é um JSON válido' };
  }

  const result = llmOutputSchema.safeParse(json);
  if (!result.success) {
    const issues = result.error.issues
      .map((issue) => `${issue.path.join('.') || 'raiz'}: ${issue.message}`)
      .join('; ');
    return { ok: false, error: issues };
  }
  return { ok: true, data: result.data };
}

@Injectable()
export class LlmService {
  private readonly logger = new Logger(LlmService.name);
  private readonly prompt: PromptTemplate;

  constructor(
    @Inject(LLM_PROVIDER) private readonly provider: LlmProvider,
    @Inject(ENV) private readonly env: Env,
  ) {
    this.prompt = getPrompt(env.PROMPT_VERSION);
  }

  get identity(): LlmIdentity {
    return {
      provider: this.provider.name,
      model: this.provider.model,
      promptVersion: this.prompt.version,
    };
  }

  async generateRecommendations(context: RecommendationContext): Promise<LlmResult> {
    const startedAt = Date.now();
    const prompt = this.prompt.build(context);
    let inputTokens: number | null = null;
    let outputTokens: number | null = null;
    let user = prompt.user;
    let retries = 0;
    let repaired = false;
    let attempts = 0;

    const trace = (error: string | null = null): LlmTrace => ({
      provider: this.provider.name,
      model: this.provider.model,
      promptVersion: this.prompt.version,
      latencyMs: Date.now() - startedAt,
      inputTokens,
      outputTokens,
      attempts,
      error,
    });

    while (true) {
      // Cada tentativa usa o menor valor entre o timeout por chamada e o que resta do prazo total.
      const remaining = this.env.LLM_TOTAL_TIMEOUT_MS - (Date.now() - startedAt);
      if (remaining <= 0) {
        const message = `Prazo total de ${this.env.LLM_TOTAL_TIMEOUT_MS} ms esgotado`;
        return { ok: false, error: message, trace: trace(message) };
      }

      let text: string;
      attempts++;
      try {
        const response = await this.provider.generate({
          system: prompt.system,
          user,
          timeoutMs: Math.min(this.env.LLM_TIMEOUT_MS, remaining),
        });
        inputTokens = sum(inputTokens, response.inputTokens);
        outputTokens = sum(outputTokens, response.outputTokens);
        text = response.text;
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        if (error instanceof LlmError && error.retryable && retries < this.env.LLM_MAX_RETRIES) {
          retries++;
          this.logger.warn(`Falha temporária do LLM (${message}); tentativa ${retries + 1}.`);
          await wait(this.env.LLM_RETRY_DELAY_MS * 2 ** (retries - 1));
          continue;
        }
        return { ok: false, error: message, trace: trace(message) };
      }

      const parsed = parseLlmOutput(text);
      if (parsed.ok) {
        return { ok: true, output: parsed.data, trace: trace() };
      }

      // Uma única tentativa de correção: devolve ao modelo o erro de validação.
      if (!repaired) {
        repaired = true;
        this.logger.warn(`Resposta inválida do LLM (${parsed.error}); pedindo correção.`);
        user = `${prompt.user}\n\nSua resposta anterior foi rejeitada pela validação: ${parsed.error}.\nResponda novamente apenas com o JSON no formato pedido.`;
        continue;
      }

      const message = `Resposta inválida do LLM: ${parsed.error}`;
      return { ok: false, error: message, trace: trace(message) };
    }
  }
}
