import { z } from 'zod';

// Links, HTML e blocos de código não fazem sentido numa recomendação de cuidado e são o
// formato típico de conteúdo injetado (ex.: "acesse este site").
const SUSPICIOUS_CONTENT = /(https?:\/\/|www\.|<\/?[a-z][^>]*>|```)/i;

function safeText(max: number) {
  return z
    .string()
    .trim()
    .min(3)
    .max(max)
    .refine((text) => !SUSPICIOUS_CONTENT.test(text), {
      message: 'contém link, HTML ou código',
    });
}

export const llmOutputSchema = z.object({
  diagnosis: safeText(300),
  recommendations: z
    .array(
      z.object({
        parameter: z.enum(['TEMPERATURE', 'HUMIDITY', 'LUMINOSITY']),
        direction: z.enum(['INCREASE', 'DECREASE']),
        action: safeText(300),
        priority: z.enum(['LOW', 'MEDIUM', 'HIGH']).optional(),
        reason: z.string().trim().max(300).optional(),
      }),
    )
    .min(1)
    .max(6),
});

export type LlmOutput = z.infer<typeof llmOutputSchema>;
