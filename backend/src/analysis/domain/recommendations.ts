import { LUMINOSITY_LEVEL } from './severity';
import type { Direction, Luminosity, Parameter, RecommendationDraft, Violation } from './types';

const LUMINOSITY_LABEL: Record<Luminosity, string> = {
  LOW: 'sombra',
  INDIRECT: 'indireta',
  DIRECT: 'direta',
};

const RULE_ACTIONS: Record<Parameter, Record<Direction, string>> = {
  TEMPERATURE: {
    DECREASE:
      'Mover a planta para um local mais fresco, longe de sol direto e de aparelhos que esquentam.',
    INCREASE: 'Levar a planta para um local mais quente, protegido de correntes de ar frio.',
  },
  HUMIDITY: {
    INCREASE:
      'Aumentar a umidade do ar: borrifar água nas folhas ou usar uma bandeja com pedras e água.',
    DECREASE: 'Reduzir a umidade: melhorar a ventilação do ambiente e espaçar as regas.',
  },
  LUMINOSITY: {
    DECREASE: 'Afastar a planta da luz direta ou filtrá-la com uma cortina leve.',
    INCREASE: 'Levar a planta para um local mais iluminado, respeitando a luz ideal da espécie.',
  },
};

const DIAGNOSIS_LABEL: Record<Violation['condition'], (parameter: Parameter) => string> = {
  ABOVE_MAX: (parameter) => `${parameterName(parameter)} acima do máximo`,
  BELOW_MIN: (parameter) => `${parameterName(parameter)} abaixo do mínimo`,
  MISMATCH: () => 'luminosidade inadequada',
};

function parameterName(parameter: Parameter): string {
  return { TEMPERATURE: 'temperatura', HUMIDITY: 'umidade', LUMINOSITY: 'luminosidade' }[parameter];
}

function formatNumber(value: number): string {
  return value.toLocaleString('pt-BR', { maximumFractionDigits: 2 });
}

function joinList(items: string[]): string {
  return items.length <= 1 ? items.join('') : `${items.slice(0, -1).join(', ')} e ${items.at(-1)}`;
}

export function requiredDirection(violation: Violation): Direction {
  if (violation.parameter === 'LUMINOSITY') {
    return LUMINOSITY_LEVEL[violation.actual] > LUMINOSITY_LEVEL[violation.expected]
      ? 'DECREASE'
      : 'INCREASE';
  }
  return violation.condition === 'ABOVE_MAX' ? 'DECREASE' : 'INCREASE';
}

export function describeViolation(violation: Violation): string {
  if (violation.parameter === 'LUMINOSITY') {
    return `Luminosidade ${LUMINOSITY_LABEL[violation.actual]}; a espécie precisa de luz ${LUMINOSITY_LABEL[violation.expected]}.`;
  }
  const unit = violation.parameter === 'TEMPERATURE' ? ' °C' : ' pontos';
  const limitUnit = violation.parameter === 'TEMPERATURE' ? ' °C' : '%';
  const name = violation.parameter === 'TEMPERATURE' ? 'Temperatura' : 'Umidade';
  const limit =
    violation.condition === 'ABOVE_MAX'
      ? `acima do máximo de ${formatNumber(violation.expected.max)}${limitUnit}`
      : `abaixo do mínimo de ${formatNumber(violation.expected.min)}${limitUnit}`;
  return `${name} ${formatNumber(violation.deviation)}${unit} ${limit} (lido: ${formatNumber(violation.actual)}${limitUnit}).`;
}

export function buildRuleRecommendations(violations: Violation[]): RecommendationDraft[] {
  return violations.map((violation) => {
    const direction = requiredDirection(violation);
    return {
      parameter: violation.parameter,
      direction,
      action: RULE_ACTIONS[violation.parameter][direction],
      reason: describeViolation(violation),
      priority: violation.severity,
    };
  });
}

export function buildRuleDiagnosis(violations: Violation[]): string {
  if (violations.length === 0) return 'Condições ambientais adequadas para a planta.';
  const problems = violations.map((violation) =>
    DIAGNOSIS_LABEL[violation.condition](violation.parameter),
  );
  return `Condições ambientais inadequadas: ${joinList(problems)}.`;
}
