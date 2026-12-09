import { LUMINOSITY_LEVEL } from './severity';
import { describeViolation, requiredDirection } from './recommendations';
import type {
  DiscardedRecommendation,
  Parameter,
  RecommendationDraft,
  RecommendationSuggestion,
  Violation,
} from './types';

export interface ReviewResult {
  accepted: RecommendationDraft[];
  discarded: DiscardedRecommendation[];
  uncovered: Violation[];
}

export type PreviousRecommendation = Pick<
  RecommendationDraft,
  'parameter' | 'direction' | 'action'
>;

const PARAMETER_NAME: Record<Parameter, string> = {
  TEMPERATURE: 'temperatura',
  HUMIDITY: 'umidade',
  LUMINOSITY: 'luminosidade',
};

function conditionLabel(violation: Violation): string {
  if (violation.parameter === 'LUMINOSITY') {
    return LUMINOSITY_LEVEL[violation.actual] > LUMINOSITY_LEVEL[violation.expected]
      ? 'acima do ideal'
      : 'abaixo do ideal';
  }
  return violation.condition === 'ABOVE_MAX' ? 'acima do máximo' : 'abaixo do mínimo';
}

// Aceita só sugestões coerentes com as violações calculadas pelo backend. Nas aceitas, a justificativa
// e a prioridade vêm sempre do backend: números citados pelo modelo nunca chegam ao usuário.
export function reviewRecommendations(
  violations: Violation[],
  suggestions: RecommendationSuggestion[],
): ReviewResult {
  const accepted: RecommendationDraft[] = [];
  const discarded: DiscardedRecommendation[] = [];

  for (const suggestion of suggestions) {
    const violation = violations.find((item) => item.parameter === suggestion.parameter);
    const name = PARAMETER_NAME[suggestion.parameter];
    const asDraft: RecommendationDraft = {
      parameter: suggestion.parameter,
      direction: suggestion.direction,
      action: suggestion.action,
      reason: suggestion.reason ?? '',
      priority: suggestion.priority ?? 'LOW',
    };

    if (!violation) {
      discarded.push({
        recommendation: asDraft,
        reason: `Não há violação de ${name} nesta leitura.`,
      });
      continue;
    }

    const expected = requiredDirection(violation);
    if (suggestion.direction !== expected) {
      const needed = expected === 'INCREASE' ? 'aumentar' : 'diminuir';
      discarded.push({
        recommendation: asDraft,
        reason: `Contradiz o diagnóstico: a ${name} está ${conditionLabel(violation)}; é preciso ${needed}.`,
      });
      continue;
    }

    accepted.push({
      ...asDraft,
      reason: describeViolation(violation),
      priority: violation.severity,
    });
  }

  const uncovered = violations.filter(
    (violation) => !accepted.some((draft) => draft.parameter === violation.parameter),
  );
  return { accepted, discarded, uncovered };
}

// Reaproveita as ações de um caso similar já validado; ações de parâmetros que não estão
// violados agora são ignoradas, e justificativa e prioridade são recalculadas com a leitura atual.
export function adaptPreviousRecommendations(
  previous: PreviousRecommendation[],
  violations: Violation[],
): ReviewResult {
  const applicable = previous.filter((recommendation) =>
    violations.some((violation) => violation.parameter === recommendation.parameter),
  );
  return reviewRecommendations(violations, applicable);
}
