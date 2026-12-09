export const TEMPERATURE_LIMITS = { min: -20, max: 60 };
export const HUMIDITY_LIMITS = { min: 0, max: 100 };

export type Errors = Record<string, string>;

export function parseNumber(value: string): number | null {
  if (value.trim() === '') return null;
  const parsed = Number(value.replace(',', '.'));
  return Number.isFinite(parsed) ? parsed : null;
}

export function checkNumber(
  errors: Errors,
  field: string,
  label: string,
  raw: string,
  limits: { min: number; max: number },
  unit: string,
): number | null {
  const value = parseNumber(raw);
  if (value === null) {
    errors[field] = `${label} deve ser um número`;
  } else if (value < limits.min || value > limits.max) {
    errors[field] = `${label} deve estar entre ${limits.min} e ${limits.max}${unit}`;
  }
  return value;
}
