import { z } from 'zod';

export const llmOutputSchema = z.object({
  diagnosis: z.string().trim().min(1).max(500),
  recommendations: z
    .array(
      z.object({
        parameter: z.enum(['TEMPERATURE', 'HUMIDITY', 'LUMINOSITY']),
        direction: z.enum(['INCREASE', 'DECREASE']),
        action: z.string().trim().min(3).max(300),
        priority: z.enum(['LOW', 'MEDIUM', 'HIGH']),
        reason: z.string().trim().min(3).max(300),
      }),
    )
    .min(1)
    .max(6),
});

export type LlmOutput = z.infer<typeof llmOutputSchema>;
