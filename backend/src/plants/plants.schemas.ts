import { z } from 'zod';

export const LUMINOSITY_VALUES = ['LOW', 'INDIRECT', 'DIRECT'] as const;

// Limites físicos aceitos na entrada; os limites ideais de cada planta ficam dentro deles.
export const TEMPERATURE_LIMITS = { min: -20, max: 60 };
export const HUMIDITY_LIMITS = { min: 0, max: 100 };

export function boundedNumber(label: string, limits: { min: number; max: number }, unit: string) {
  return z
    .number({ message: `${label} deve ser um número` })
    .min(limits.min, { message: `${label} deve ser no mínimo ${limits.min}${unit}` })
    .max(limits.max, { message: `${label} deve ser no máximo ${limits.max}${unit}` });
}

function rangeSchema(label: string, limits: { min: number; max: number }, unit: string) {
  const value = boundedNumber(label, limits, unit);
  return z
    .object({ min: value, max: value }, { message: `${label}: informe min e max` })
    .refine((range) => range.min < range.max, {
      message: `${label}: o mínimo deve ser menor que o máximo`,
      path: ['min'],
    });
}

export const luminositySchema = z.enum(LUMINOSITY_VALUES, {
  message: 'Luminosidade deve ser LOW, INDIRECT ou DIRECT',
});

export const plantInputSchema = z.object(
  {
    name: z
      .string({ message: 'O nome é obrigatório' })
      .trim()
      .min(1, { message: 'O nome é obrigatório' })
      .max(100, { message: 'O nome deve ter no máximo 100 caracteres' }),
    species: z
      .string({ message: 'A espécie é obrigatória' })
      .trim()
      .min(1, { message: 'A espécie é obrigatória' })
      .max(150, { message: 'A espécie deve ter no máximo 150 caracteres' }),
    parameters: z.object(
      {
        temperature: rangeSchema('Temperatura', TEMPERATURE_LIMITS, ' °C'),
        humidity: rangeSchema('Umidade', HUMIDITY_LIMITS, '%'),
        luminosity: luminositySchema,
      },
      { message: 'Informe os parâmetros da planta' },
    ),
  },
  { message: 'O corpo da requisição deve ser um objeto JSON' },
);

export type PlantInput = z.infer<typeof plantInputSchema>;

const rangeOutput = z.object({ min: z.number(), max: z.number() });

export const plantResponseSchema = z.object({
  id: z.number().int(),
  name: z.string(),
  species: z.string(),
  parameters: z.object({
    temperature: rangeOutput,
    humidity: rangeOutput,
    luminosity: luminositySchema,
  }),
  createdAt: z.string(),
  updatedAt: z.string(),
});

export type PlantResponse = z.infer<typeof plantResponseSchema>;
