import type { Plant, Prisma } from '@prisma/client';
import type { ConditionAnalysis, EnvironmentReading, PlantLimits } from './domain/types';
import type { AnalysisResponse } from './analysis.schemas';
import type { RecommendationOutcome } from './recommendations.service';

export const WITH_DETAILS = {
  violations: true,
  recommendations: { orderBy: { position: 'asc' } },
} satisfies Prisma.AnalysisInclude;

export type AnalysisWithDetails = Prisma.AnalysisGetPayload<{ include: typeof WITH_DETAILS }>;

export function toPlantLimits(plant: Plant): PlantLimits {
  return {
    temperature: { min: plant.temperatureMin, max: plant.temperatureMax },
    humidity: { min: plant.humidityMin, max: plant.humidityMax },
    luminosity: plant.luminosity,
  };
}

export function toAnalysisData(
  plant: Plant,
  reading: EnvironmentReading,
  conditions: ConditionAnalysis,
  outcome: RecommendationOutcome,
): Prisma.AnalysisCreateInput {
  const accepted = outcome.accepted.map((recommendation) => ({
    ...recommendation,
    status: 'ACCEPTED' as const,
  }));
  const discarded = outcome.discarded.map(({ recommendation, reason }) => ({
    ...recommendation,
    status: 'DISCARDED' as const,
    discardReason: reason.slice(0, 255),
  }));

  return {
    plant: { connect: { id: plant.id } },
    plantName: plant.name,
    plantSpecies: plant.species,
    expectedTemperatureMin: plant.temperatureMin,
    expectedTemperatureMax: plant.temperatureMax,
    expectedHumidityMin: plant.humidityMin,
    expectedHumidityMax: plant.humidityMax,
    expectedLuminosity: plant.luminosity,
    temperature: reading.temperature,
    humidity: reading.humidity,
    luminosity: reading.luminosity,
    conditionStatus: conditions.status,
    processingStatus: outcome.processingStatus,
    recommendationSource: outcome.source,
    diagnosis: outcome.diagnosis,
    llmProvider: outcome.llm?.provider ?? null,
    llmModel: outcome.llm?.model ?? null,
    promptVersion: outcome.llm?.promptVersion ?? null,
    llmLatencyMs: outcome.llm?.latencyMs ?? null,
    llmInputTokens: outcome.llm?.inputTokens ?? null,
    llmOutputTokens: outcome.llm?.outputTokens ?? null,
    llmAttempts: outcome.llm?.attempts ?? null,
    llmError: outcome.llm?.error?.slice(0, 500) ?? null,
    cachedFromId: outcome.cachedFromId,
    violations: {
      create: conditions.violations.map((violation) => ({
        parameter: violation.parameter,
        condition: violation.condition,
        deviation: 'deviation' in violation ? violation.deviation : null,
        severity: violation.severity,
      })),
    },
    recommendations: {
      create: [...accepted, ...discarded].map((recommendation, position) => ({
        ...recommendation,
        position,
      })),
    },
  };
}

function toViolationResponse(
  violation: AnalysisWithDetails['violations'][number],
  analysis: AnalysisWithDetails,
): AnalysisResponse['violations'][number] {
  const base = {
    parameter: violation.parameter,
    condition: violation.condition,
    deviation: violation.deviation,
    severity: violation.severity,
  };
  if (violation.parameter === 'LUMINOSITY') {
    return { ...base, expected: analysis.expectedLuminosity, actual: analysis.luminosity };
  }
  if (violation.parameter === 'TEMPERATURE') {
    return {
      ...base,
      expected: { min: analysis.expectedTemperatureMin, max: analysis.expectedTemperatureMax },
      actual: analysis.temperature,
    };
  }
  return {
    ...base,
    expected: { min: analysis.expectedHumidityMin, max: analysis.expectedHumidityMax },
    actual: analysis.humidity,
  };
}

export function toAnalysisResponse(analysis: AnalysisWithDetails): AnalysisResponse {
  const recommendations = [...analysis.recommendations].sort((a, b) => a.position - b.position);

  return {
    id: analysis.id,
    plant: { id: analysis.plantId, name: analysis.plantName, species: analysis.plantSpecies },
    expected: {
      temperature: { min: analysis.expectedTemperatureMin, max: analysis.expectedTemperatureMax },
      humidity: { min: analysis.expectedHumidityMin, max: analysis.expectedHumidityMax },
      luminosity: analysis.expectedLuminosity,
    },
    environment: {
      temperature: analysis.temperature,
      humidity: analysis.humidity,
      luminosity: analysis.luminosity,
    },
    status: analysis.conditionStatus,
    violations: analysis.violations.map((violation) => toViolationResponse(violation, analysis)),
    diagnosis: analysis.diagnosis,
    recommendations: recommendations
      .filter((recommendation) => recommendation.status === 'ACCEPTED')
      .map(({ parameter, direction, action, reason, priority, caution }) => ({
        parameter,
        direction,
        action,
        reason,
        priority,
        caution,
      })),
    discardedRecommendations: recommendations
      .filter((recommendation) => recommendation.status === 'DISCARDED')
      .map(({ parameter, direction, action, discardReason }) => ({
        parameter,
        direction,
        action,
        discardReason: discardReason ?? '',
      })),
    processing: {
      status: analysis.processingStatus,
      source: analysis.recommendationSource,
      provider: analysis.llmProvider,
      model: analysis.llmModel,
      promptVersion: analysis.promptVersion,
      latencyMs: analysis.llmLatencyMs,
      inputTokens: analysis.llmInputTokens,
      outputTokens: analysis.llmOutputTokens,
      attempts: analysis.llmAttempts,
      error: analysis.llmError,
      cachedFrom: analysis.cachedFromId,
    },
    createdAt: analysis.createdAt.toISOString(),
  };
}
