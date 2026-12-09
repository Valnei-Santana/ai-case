import type { Violation } from './types';

const PARAMETER_ORDER = ['TEMPERATURE', 'HUMIDITY', 'LUMINOSITY'] as const;

// Chave determinística do problema, usada para encontrar casos similares já validados.
// Ex.: "TEMPERATURE:ABOVE_MAX:HIGH|HUMIDITY:BELOW_MIN:MEDIUM|LUMINOSITY:INDIRECT>DIRECT:MEDIUM"
export function buildProblemSignature(violations: Violation[]): string {
  if (violations.length === 0) return 'NONE';

  return [...violations]
    .sort((a, b) => PARAMETER_ORDER.indexOf(a.parameter) - PARAMETER_ORDER.indexOf(b.parameter))
    .map((violation) =>
      violation.parameter === 'LUMINOSITY'
        ? `LUMINOSITY:${violation.expected}>${violation.actual}:${violation.severity}`
        : `${violation.parameter}:${violation.condition}:${violation.severity}`,
    )
    .join('|');
}
