import type { EnvironmentReading, PlantLimits, Violation } from '../../analysis/domain/types';

export interface RecommendationContext {
  plant: { name: string; species: string };
  expected: PlantLimits;
  reading: EnvironmentReading;
  violations: Violation[];
}

export interface PromptTemplate {
  version: string;
  changelog: string;
  build(context: RecommendationContext): { system: string; user: string };
}
