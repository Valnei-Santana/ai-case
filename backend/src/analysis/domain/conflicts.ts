import { requiredDirection } from './recommendations';
import type { Direction, Parameter, RecommendationDraft, Violation } from './types';

interface Need {
  parameter: Parameter;
  direction: Direction;
}

interface ConflictRule {
  action: Need;
  hurts: Need;
  caution: string;
}

// A ação recomendada para um parâmetro pode piorar outro que também precisa de correção.
const CONFLICT_RULES: ConflictRule[] = [
  {
    action: { parameter: 'LUMINOSITY', direction: 'INCREASE' },
    hurts: { parameter: 'HUMIDITY', direction: 'INCREASE' },
    caution: 'Luz direta aquece e resseca o ar: acompanhe a umidade depois da mudança.',
  },
  {
    action: { parameter: 'LUMINOSITY', direction: 'INCREASE' },
    hurts: { parameter: 'TEMPERATURE', direction: 'DECREASE' },
    caution: 'Mais luz também aquece: evite o sol forte nas horas mais quentes do dia.',
  },
  {
    action: { parameter: 'TEMPERATURE', direction: 'INCREASE' },
    hurts: { parameter: 'HUMIDITY', direction: 'INCREASE' },
    caution: 'Aquecer o ambiente resseca o ar: combine com o aumento da umidade.',
  },
];

export function findCautions(violations: Violation[]): Map<Parameter, string[]> {
  const needs: Need[] = violations.map((violation) => ({
    parameter: violation.parameter,
    direction: requiredDirection(violation),
  }));
  const isNeeded = (need: Need) =>
    needs.some((item) => item.parameter === need.parameter && item.direction === need.direction);

  const cautions = new Map<Parameter, string[]>();
  for (const rule of CONFLICT_RULES) {
    if (isNeeded(rule.action) && isNeeded(rule.hurts)) {
      cautions.set(rule.action.parameter, [
        ...(cautions.get(rule.action.parameter) ?? []),
        rule.caution,
      ]);
    }
  }
  return cautions;
}

export function attachCautions(
  recommendations: RecommendationDraft[],
  violations: Violation[],
): RecommendationDraft[] {
  const cautions = findCautions(violations);
  return recommendations.map((recommendation) => {
    const caution = cautions.get(recommendation.parameter);
    return caution ? { ...recommendation, caution: caution.join(' ') } : recommendation;
  });
}
