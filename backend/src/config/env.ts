import { z } from 'zod';

export const ENV = Symbol('ENV');

const envSchema = z
  .object({
    NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
    PORT: z.coerce.number().int().positive().default(3000),
    LLM_PROVIDER: z.enum(['gemini', 'fake']).default('fake'),
    GEMINI_API_KEY: z.string().trim().optional(),
    GEMINI_MODEL: z.string().trim().min(1).default('gemini-3.5-flash-lite'),
    LLM_TIMEOUT_MS: z.coerce.number().int().positive().default(8000),
    LLM_TOTAL_TIMEOUT_MS: z.coerce.number().int().positive().default(20000),
    LLM_MAX_RETRIES: z.coerce.number().int().min(0).max(3).default(1),
    LLM_RETRY_DELAY_MS: z.coerce.number().int().min(0).default(500),
    LLM_MAX_OUTPUT_TOKENS: z.coerce.number().int().min(256).max(8192).default(1024),
    LLM_CACHE_TTL_HOURS: z.coerce.number().int().min(0).default(168),
    PROMPT_VERSION: z.string().trim().min(1).default('v2'),
  })
  .refine((env) => env.LLM_PROVIDER !== 'gemini' || Boolean(env.GEMINI_API_KEY), {
    message: 'é obrigatória quando LLM_PROVIDER=gemini',
    path: ['GEMINI_API_KEY'],
  });

export type Env = z.infer<typeof envSchema>;

export function loadEnv(source: NodeJS.ProcessEnv = process.env): Env {
  const result = envSchema.safeParse(source);
  if (!result.success) {
    const issues = result.error.issues
      .map((issue) => `- ${issue.path.join('.')}: ${issue.message}`)
      .join('\n');
    throw new Error(`Variáveis de ambiente inválidas:\n${issues}`);
  }
  return result.data;
}
