import { z } from 'zod';
import {
  HUMIDITY_LIMITS,
  TEMPERATURE_LIMITS,
  boundedNumber,
  luminositySchema,
} from '../plants/plants.schemas';

const PARAMETERS = ['TEMPERATURE', 'HUMIDITY', 'LUMINOSITY'] as const;
const SEVERITIES = ['LOW', 'MEDIUM', 'HIGH'] as const;
const DIRECTIONS = ['INCREASE', 'DECREASE'] as const;
const PROCESSING_STATUSES = ['COMPLETED', 'PARTIAL', 'FALLBACK', 'NOT_REQUIRED'] as const;
const SOURCES = ['LLM', 'RULES', 'NONE'] as const;

export const analysisInputSchema = z.object(
  {
    plantId: z
      .number({ message: 'plantId deve ser um número' })
      .int({ message: 'plantId deve ser um número inteiro' })
      .positive({ message: 'plantId deve ser positivo' }),
    environment: z.object(
      {
        temperature: boundedNumber('Temperatura', TEMPERATURE_LIMITS, ' °C'),
        humidity: boundedNumber('Umidade', HUMIDITY_LIMITS, '%'),
        luminosity: luminositySchema,
      },
      { message: 'Informe as condições do ambiente' },
    ),
  },
  { message: 'O corpo da requisição deve ser um objeto JSON' },
);

export type AnalysisInput = z.infer<typeof analysisInputSchema>;

export const historyQuerySchema = z.object({
  plantId: z.coerce
    .number({ message: 'plantId deve ser um número' })
    .int({ message: 'plantId deve ser um número inteiro' })
    .positive({ message: 'plantId deve ser positivo' })
    .optional(),
  page: z.coerce
    .number({ message: 'page deve ser um número' })
    .int({ message: 'page deve ser um número inteiro' })
    .min(1, { message: 'page deve ser no mínimo 1' })
    .default(1),
  limit: z.coerce
    .number({ message: 'limit deve ser um número' })
    .int({ message: 'limit deve ser um número inteiro' })
    .min(1, { message: 'limit deve ser no mínimo 1' })
    .max(50, { message: 'limit deve ser no máximo 50' })
    .default(10),
});

export type HistoryQuery = z.infer<typeof historyQuerySchema>;

const range = z.object({ min: z.number(), max: z.number() });

const violationResponse = z.object({
  parameter: z.enum(PARAMETERS),
  condition: z.enum(['ABOVE_MAX', 'BELOW_MIN', 'MISMATCH']),
  expected: z.union([range, luminositySchema]),
  actual: z.union([z.number(), luminositySchema]),
  deviation: z.number().nullable(),
  severity: z.enum(SEVERITIES),
});

const recommendationResponse = z.object({
  parameter: z.enum(PARAMETERS).nullable(),
  direction: z.enum(DIRECTIONS).nullable(),
  action: z.string(),
  reason: z.string(),
  priority: z.enum(SEVERITIES),
  caution: z.string().nullable(),
});

const discardedRecommendationResponse = z.object({
  parameter: z.enum(PARAMETERS).nullable(),
  direction: z.enum(DIRECTIONS).nullable(),
  action: z.string(),
  discardReason: z.string(),
});

export const analysisResponseSchema = z.object({
  id: z.number().int(),
  plant: z.object({ id: z.number().int().nullable(), name: z.string(), species: z.string() }),
  expected: z.object({ temperature: range, humidity: range, luminosity: luminositySchema }),
  environment: z.object({
    temperature: z.number(),
    humidity: z.number(),
    luminosity: luminositySchema,
  }),
  status: z.enum(['OK', 'ATTENTION']),
  violations: z.array(violationResponse),
  diagnosis: z.string().nullable(),
  recommendations: z.array(recommendationResponse),
  discardedRecommendations: z.array(discardedRecommendationResponse),
  processing: z.object({
    status: z.enum(PROCESSING_STATUSES),
    source: z.enum(SOURCES),
    provider: z.string().nullable(),
    model: z.string().nullable(),
    promptVersion: z.string().nullable(),
    latencyMs: z.number().int().nullable(),
    inputTokens: z.number().int().nullable(),
    outputTokens: z.number().int().nullable(),
    attempts: z.number().int().nullable(),
    error: z.string().nullable(),
    cachedFrom: z.number().int().nullable(),
  }),
  createdAt: z.string(),
});

export type AnalysisResponse = z.infer<typeof analysisResponseSchema>;

export const analysisPageSchema = z.object({
  items: z.array(analysisResponseSchema),
  page: z.number().int(),
  limit: z.number().int(),
  total: z.number().int(),
  totalPages: z.number().int(),
});

export type AnalysisPage = z.infer<typeof analysisPageSchema>;
