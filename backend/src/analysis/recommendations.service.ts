import { Injectable, Logger } from '@nestjs/common';
import type { ProcessingStatus, RecommendationSource } from '@prisma/client';
import { type LlmTrace, LlmService } from '../llm/llm.service';
import { attachCautions } from './domain/conflicts';
import { reviewRecommendations } from './domain/consistency';
import { buildRuleDiagnosis, buildRuleRecommendations } from './domain/recommendations';
import type {
  ConditionAnalysis,
  DiscardedRecommendation,
  EnvironmentReading,
  PlantLimits,
  RecommendationDraft,
} from './domain/types';
import { RecommendationCache } from './recommendation-cache';

export interface RecommendationInput {
  plant: { name: string; species: string };
  limits: PlantLimits;
  reading: EnvironmentReading;
  conditions: ConditionAnalysis;
}

export interface RecommendationOutcome {
  processingStatus: ProcessingStatus;
  source: RecommendationSource;
  diagnosis: string;
  accepted: RecommendationDraft[];
  discarded: DiscardedRecommendation[];
  llm: LlmTrace | null;
  cachedFromId: number | null;
}

@Injectable()
export class RecommendationsService {
  private readonly logger = new Logger(RecommendationsService.name);

  constructor(
    private readonly llm: LlmService,
    private readonly cache: RecommendationCache,
  ) {}

  async recommend(input: RecommendationInput): Promise<RecommendationOutcome> {
    const { violations } = input.conditions;

    if (violations.length === 0) {
      return {
        processingStatus: 'NOT_REQUIRED',
        source: 'NONE',
        diagnosis: buildRuleDiagnosis(violations),
        accepted: [],
        discarded: [],
        llm: null,
        cachedFromId: null,
      };
    }

    const cached = await this.fromCache(input);
    if (cached) return cached;

    const result = await this.llm.generateRecommendations({
      plant: input.plant,
      expected: input.limits,
      reading: input.reading,
      violations,
    });

    if (!result.ok) {
      this.logger.warn(`LLM indisponível, usando as recomendações padrão: ${result.error}`);
      return this.fallback(input, [], result.trace);
    }

    const review = reviewRecommendations(violations, result.output.recommendations);
    if (review.accepted.length === 0) {
      const error = 'Todas as recomendações do LLM foram descartadas pela validação';
      this.logger.warn(error);
      return this.fallback(input, review.discarded, { ...result.trace, error });
    }

    // Violações que o LLM não cobriu recebem a recomendação padrão.
    const complement = buildRuleRecommendations(review.uncovered);
    const partial = review.discarded.length > 0 || complement.length > 0;

    return {
      processingStatus: partial ? 'PARTIAL' : 'COMPLETED',
      source: 'LLM',
      diagnosis: result.output.diagnosis,
      accepted: attachCautions([...review.accepted, ...complement], violations),
      discarded: review.discarded,
      llm: result.trace,
      cachedFromId: null,
    };
  }

  // As regras podem ter mudado desde a análise original, então a resposta reaproveitada passa
  // pela mesma validação; se algo for descartado ou faltar, o LLM é chamado normalmente.
  private async fromCache(input: RecommendationInput): Promise<RecommendationOutcome | null> {
    const identity = this.llm.identity;
    const cached = await this.cache.find({ ...input, llm: identity });
    if (!cached) return null;

    const { violations } = input.conditions;
    const review = reviewRecommendations(violations, cached.recommendations);
    if (review.discarded.length > 0 || review.uncovered.length > 0) return null;

    return {
      processingStatus: 'COMPLETED',
      source: 'LLM',
      diagnosis: cached.diagnosis,
      accepted: attachCautions(review.accepted, violations),
      discarded: [],
      llm: { ...identity, latencyMs: 0, inputTokens: 0, outputTokens: 0, attempts: 0, error: null },
      cachedFromId: cached.analysisId,
    };
  }

  private fallback(
    input: RecommendationInput,
    discarded: DiscardedRecommendation[],
    trace: LlmTrace,
  ): RecommendationOutcome {
    const { violations } = input.conditions;
    return {
      processingStatus: 'FALLBACK',
      source: 'RULES',
      diagnosis: buildRuleDiagnosis(violations),
      accepted: attachCautions(buildRuleRecommendations(violations), violations),
      discarded,
      llm: trace,
      cachedFromId: null,
    };
  }
}
