import { buildProblemSignature } from './problem-signature';
import { luminositySeverity, numericSeverity } from './severity';
import type {
  ConditionAnalysis,
  EnvironmentReading,
  Luminosity,
  NumericParameter,
  NumericViolation,
  PlantLimits,
  Range,
  Violation,
} from './types';

// Arredonda para evitar ruído de ponto flutuante (28.1 - 28 = 0.10000000000000142).
function round(value: number): number {
  return Math.round(value * 100) / 100;
}

// Os limites são inclusivos: um valor igual ao mínimo ou ao máximo está dentro da faixa.
function checkRange(
  parameter: NumericParameter,
  expected: Range,
  actual: number,
): NumericViolation | null {
  if (actual > expected.max) {
    const deviation = round(actual - expected.max);
    return {
      parameter,
      condition: 'ABOVE_MAX',
      expected,
      actual,
      deviation,
      severity: numericSeverity(parameter, deviation),
    };
  }
  if (actual < expected.min) {
    const deviation = round(expected.min - actual);
    return {
      parameter,
      condition: 'BELOW_MIN',
      expected,
      actual,
      deviation,
      severity: numericSeverity(parameter, deviation),
    };
  }
  return null;
}

function checkLuminosity(expected: Luminosity, actual: Luminosity): Violation | null {
  if (expected === actual) return null;
  return {
    parameter: 'LUMINOSITY',
    condition: 'MISMATCH',
    expected,
    actual,
    severity: luminositySeverity(expected, actual),
  };
}

export function analyzeConditions(
  limits: PlantLimits,
  reading: EnvironmentReading,
): ConditionAnalysis {
  const violations = [
    checkRange('TEMPERATURE', limits.temperature, reading.temperature),
    checkRange('HUMIDITY', limits.humidity, reading.humidity),
    checkLuminosity(limits.luminosity, reading.luminosity),
  ].filter((violation): violation is Violation => violation !== null);

  return {
    status: violations.length > 0 ? 'ATTENTION' : 'OK',
    violations,
    problemSignature: buildProblemSignature(violations),
  };
}
