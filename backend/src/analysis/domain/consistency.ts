import { LUMINOSITY_LEVEL } from './severity';
import { describeViolation, requiredDirection } from './recommendations';
import type { DiscardedRecommendation, Parameter, RecommendationDraft, Violation } from './types';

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

// Aceita só recomendações coerentes com as violações calculadas pelo backend.
// A prioridade aceita é sempre a severidade da violação, não a sugerida pelo LLM.
export function reviewRecommendations(
  violations: Violation[],
  drafts: RecommendationDraft[],
): ReviewResult {
  const accepted: RecommendationDraft[] = [];
  const discarded: DiscardedRecommendation[] = [];

  for (const draft of drafts) {
    const violation = violations.find((item) => item.parameter === draft.parameter);
    const name = PARAMETER_NAME[draft.parameter];

    if (!violation) {
      discarded.push({
        recommendation: draft,
        reason: `Não há violação de ${name} nesta leitura.`,
      });
      continue;
    }

    const expected = requiredDirection(violation);
    if (draft.direction !== expected) {
      const needed = expected === 'INCREASE' ? 'aumentar' : 'diminuir';
      discarded.push({
        recommendation: draft,
        reason: `Contradiz o diagnóstico: a ${name} está ${conditionLabel(violation)}; é preciso ${needed}.`,
      });
      continue;
    }

    accepted.push({ ...draft, priority: violation.severity });
  }

  const uncovered = violations.filter(
    (violation) => !accepted.some((draft) => draft.parameter === violation.parameter),
  );
  return { accepted, discarded, uncovered };
}

// Reaproveita as ações de um caso similar já validado, recalculando justificativa e
// prioridade com os valores da leitura atual.
export function adaptPreviousRecommendations(
  previous: PreviousRecommendation[],
  violations: Violation[],
): ReviewResult {
  const drafts = previous.flatMap((recommendation) => {
    const violation = violations.find((item) => item.parameter === recommendation.parameter);
    if (!violation) return [];
    return [
      {
        ...recommendation,
        reason: describeViolation(violation),
        priority: violation.severity,
      },
    ];
  });
  return reviewRecommendations(violations, drafts);
}
