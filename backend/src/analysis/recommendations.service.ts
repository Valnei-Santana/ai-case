import { Injectable } from '@nestjs/common';
import type { ProcessingStatus, RecommendationSource } from '@prisma/client';
import { buildRuleDiagnosis, buildRuleRecommendations } from './domain/recommendations';
import type {
  ConditionAnalysis,
  DiscardedRecommendation,
  RecommendationDraft,
} from './domain/types';

export interface LlmTrace {
  provider: string;
  model: string;
  promptVersion: string;
  latencyMs: number;
  inputTokens: number | null;
  outputTokens: number | null;
  error: string | null;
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
  async recommend(conditions: ConditionAnalysis): Promise<RecommendationOutcome> {
    const { violations } = conditions;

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

    return {
      processingStatus: 'COMPLETED',
      source: 'RULES',
      diagnosis: buildRuleDiagnosis(violations),
      accepted: buildRuleRecommendations(violations),
      discarded: [],
      llm: null,
    };
  }
}
