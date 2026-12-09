import { BadRequestException, Injectable, PipeTransform } from '@nestjs/common';
import { z } from 'zod';

export interface ValidationDetail {
  field: string;
  message: string;
}

@Injectable()
export class ZodValidationPipe<T extends z.ZodType> implements PipeTransform<unknown, z.infer<T>> {
  constructor(private readonly schema: T) {}

  transform(value: unknown): z.infer<T> {
    const result = this.schema.safeParse(value);
    if (!result.success) {
      const details: ValidationDetail[] = result.error.issues.map((issue) => ({
        field: issue.path.map(String).join('.'),
        message: issue.message,
      }));
      throw new BadRequestException({ message: 'Dados inválidos', details });
    }
    return result.data;
  }
}
