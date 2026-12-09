import type { SchemaObject } from '@nestjs/swagger/dist/interfaces/open-api-spec.interface';
import { z } from 'zod';

export function toOpenApiSchema(
  schema: z.ZodType,
  io: 'input' | 'output' = 'output',
): SchemaObject {
  const jsonSchema: Record<string, unknown> = { ...z.toJSONSchema(schema, { io }) };
  delete jsonSchema.$schema;
  return jsonSchema as SchemaObject;
}

export const errorResponseSchema: SchemaObject = {
  type: 'object',
  properties: {
    statusCode: { type: 'integer', example: 400 },
    error: { type: 'string', example: 'BAD_REQUEST' },
    message: { type: 'string', example: 'Dados inválidos' },
    details: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          field: { type: 'string', example: 'parameters.temperature.min' },
          message: { type: 'string', example: 'Temperatura: o mínimo deve ser menor que o máximo' },
        },
      },
    },
    path: { type: 'string', example: '/api/plants' },
    timestamp: { type: 'string', format: 'date-time' },
  },
};
