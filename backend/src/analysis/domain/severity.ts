import type { Luminosity, NumericParameter, Severity } from './types';

// Limiares absolutos por parâmetro: a partir de quanto desvio a severidade sobe.
// A temperatura tolera desvios menores porque o estresse térmico age mais rápido.
export const SEVERITY_THRESHOLDS: Record<NumericParameter, { medium: number; high: number }> = {
  TEMPERATURE: { medium: 2, high: 4 },
  HUMIDITY: { medium: 10, high: 20 },
};

export function numericSeverity(parameter: NumericParameter, deviation: number): Severity {
  const { medium, high } = SEVERITY_THRESHOLDS[parameter];
  if (deviation >= high) return 'HIGH';
  if (deviation >= medium) return 'MEDIUM';
  return 'LOW';
}

export const LUMINOSITY_LEVEL: Record<Luminosity, number> = { LOW: 0, INDIRECT: 1, DIRECT: 2 };

// Um nível de diferença (ex.: indireta → direta) é MEDIUM; extremos opostos (sombra ↔ sol direto) são HIGH.
export function luminositySeverity(expected: Luminosity, actual: Luminosity): Severity {
  const distance = Math.abs(LUMINOSITY_LEVEL[expected] - LUMINOSITY_LEVEL[actual]);
  return distance >= 2 ? 'HIGH' : 'MEDIUM';
}
