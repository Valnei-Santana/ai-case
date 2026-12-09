import { Inject, Injectable } from '@nestjs/common';
import { ENV, type Env } from '../config/env';
import { PrismaService } from '../database/prisma.service';
import type { LlmIdentity } from '../llm/llm.service';
import type { EnvironmentReading, PlantLimits, RecommendationSuggestion } from './domain/types';

export interface CacheKey {
  plant: { name: string; species: string };
  limits: PlantLimits;
  reading: EnvironmentReading;
  llm: LlmIdentity;
}

export interface CachedRecommendations {
  analysisId: number;
  diagnosis: string;
  recommendations: RecommendationSuggestion[];
}

// Reaproveita a resposta do LLM para uma análise idêntica: mesma planta e limites, mesma leitura,
// mesmo modelo e mesma versão de prompt. Só respostas completas do LLM entram no cache.
@Injectable()
export class RecommendationCache {
  constructor(
    private readonly prisma: PrismaService,
    @Inject(ENV) private readonly env: Env,
  ) {}

  async find(key: CacheKey): Promise<CachedRecommendations | null> {
    if (this.env.LLM_CACHE_TTL_HOURS === 0) return null;

    const since = new Date(Date.now() - this.env.LLM_CACHE_TTL_HOURS * 60 * 60 * 1000);
    const hit = await this.prisma.analysis.findFirst({
      where: {
        plantName: key.plant.name,
        plantSpecies: key.plant.species,
        expectedTemperatureMin: key.limits.temperature.min,
        expectedTemperatureMax: key.limits.temperature.max,
        expectedHumidityMin: key.limits.humidity.min,
        expectedHumidityMax: key.limits.humidity.max,
        expectedLuminosity: key.limits.luminosity,
        temperature: key.reading.temperature,
        humidity: key.reading.humidity,
        luminosity: key.reading.luminosity,
        llmProvider: key.llm.provider,
        llmModel: key.llm.model,
        promptVersion: key.llm.promptVersion,
        processingStatus: 'COMPLETED',
        recommendationSource: 'LLM',
        cachedFromId: null,
        createdAt: { gte: since },
      },
      orderBy: { id: 'desc' },
      select: {
        id: true,
        diagnosis: true,
        recommendations: {
          where: { status: 'ACCEPTED' },
          orderBy: { position: 'asc' },
          select: { parameter: true, direction: true, action: true },
        },
      },
    });
    if (!hit?.diagnosis) return null;

    const recommendations: RecommendationSuggestion[] = [];
    for (const { parameter, direction, action } of hit.recommendations) {
      if (!parameter || !direction) return null;
      recommendations.push({ parameter, direction, action });
    }
    return { analysisId: hit.id, diagnosis: hit.diagnosis, recommendations };
  }
}
