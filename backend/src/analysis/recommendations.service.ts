import { Injectable, Logger } from '@nestjs/common';
import type { ProcessingStatus, RecommendationSource } from '@prisma/client';
import { PrismaService } from '../database/prisma.service';
import { type LlmTrace, LlmService } from '../llm/llm.service';
import {
  type PreviousRecommendation,
  adaptPreviousRecommendations,
  reviewRecommendations,
} from './domain/consistency';
import { buildRuleDiagnosis, buildRuleRecommendations } from './domain/recommendations';
import type {
  ConditionAnalysis,
  DiscardedRecommendation,
  EnvironmentReading,
  PlantLimits,
  RecommendationDraft,
} from './domain/types';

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
}

@Injectable()
export class RecommendationsService {
  private readonly logger = new Logger(RecommendationsService.name);

  constructor(
    private readonly llm: LlmService,
    private readonly prisma: PrismaService,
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
      };
    }

    const result = await this.llm.generateRecommendations({
      plant: input.plant,
      expected: input.limits,
      reading: input.reading,
      violations,
    });

    if (!result.ok) {
      this.logger.warn(`LLM indisponível, usando fallback: ${result.error}`);
      return this.fallback(input, [], result.trace);
    }

    const review = reviewRecommendations(violations, result.output.recommendations);
    if (review.accepted.length === 0) {
      const error = 'Todas as recomendações do LLM foram descartadas pela validação';
      this.logger.warn(error);
      return this.fallback(input, review.discarded, { ...result.trace, error });
    }

    // Violações que o LLM não cobriu recebem a recomendação por regras.
    const complement = buildRuleRecommendations(review.uncovered);
    const partial = review.discarded.length > 0 || complement.length > 0;

    return {
      processingStatus: partial ? 'PARTIAL' : 'COMPLETED',
      source: 'LLM',
      diagnosis: result.output.diagnosis,
      accepted: [...review.accepted, ...complement],
      discarded: review.discarded,
      llm: result.trace,
    };
  }

  private async fallback(
    input: RecommendationInput,
    discarded: DiscardedRecommendation[],
    trace: LlmTrace,
  ): Promise<RecommendationOutcome> {
    const { violations, problemSignature } = input.conditions;
    const diagnosis = buildRuleDiagnosis(violations);

    const previous = await this.findSimilarCase(problemSignature, input.plant.species);
    if (previous) {
      const review = adaptPreviousRecommendations(previous, violations);
      if (review.accepted.length > 0) {
        return {
          processingStatus: 'FALLBACK',
          source: 'SIMILAR_CASE',
          diagnosis,
          accepted: [...review.accepted, ...buildRuleRecommendations(review.uncovered)],
          discarded,
          llm: trace,
        };
      }
    }

    return {
      processingStatus: 'FALLBACK',
      source: 'RULES',
      diagnosis,
      accepted: buildRuleRecommendations(violations),
      discarded,
      llm: trace,
    };
  }

  // Só reaproveita análises em que o LLM respondeu e todas as recomendações passaram na validação.
  private async findSimilarCase(
    problemSignature: string,
    species: string,
  ): Promise<PreviousRecommendation[] | null> {
    const analysis = await this.prisma.analysis.findFirst({
      where: {
        problemSignature,
        plantSpecies: species,
        recommendationSource: 'LLM',
        processingStatus: 'COMPLETED',
      },
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      include: { recommendations: { where: { status: 'ACCEPTED' } } },
    });
    if (!analysis) return null;

    return analysis.recommendations.flatMap(({ parameter, direction, action }) =>
      parameter && direction ? [{ parameter, direction, action }] : [],
    );
  }
}
