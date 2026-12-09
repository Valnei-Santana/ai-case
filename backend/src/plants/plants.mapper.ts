import type { Analysis, Plant, Prisma, Violation } from '@prisma/client';
import type { PlantInput, PlantResponse } from './plants.schemas';

export type LatestAnalysis = Pick<
  Analysis,
  'id' | 'plantId' | 'createdAt' | 'conditionStatus' | 'temperature' | 'humidity' | 'luminosity'
> & { violations: Pick<Violation, 'parameter' | 'severity'>[] };

export const LATEST_ANALYSIS_SELECT = {
  id: true,
  plantId: true,
  createdAt: true,
  conditionStatus: true,
  temperature: true,
  humidity: true,
  luminosity: true,
  violations: { select: { parameter: true, severity: true } },
} satisfies Prisma.AnalysisSelect;

export function toPlantResponse(plant: Plant, latest?: LatestAnalysis): PlantResponse {
  return {
    id: plant.id,
    name: plant.name,
    species: plant.species,
    parameters: {
      temperature: { min: plant.temperatureMin, max: plant.temperatureMax },
      humidity: { min: plant.humidityMin, max: plant.humidityMax },
      luminosity: plant.luminosity,
    },
    lastReading: latest
      ? {
          analysisId: latest.id,
          createdAt: latest.createdAt.toISOString(),
          status: latest.conditionStatus,
          environment: {
            temperature: latest.temperature,
            humidity: latest.humidity,
            luminosity: latest.luminosity,
          },
          violations: latest.violations.map(({ parameter, severity }) => ({ parameter, severity })),
        }
      : null,
    createdAt: plant.createdAt.toISOString(),
    updatedAt: plant.updatedAt.toISOString(),
  };
}

export function toPlantData(input: PlantInput): Prisma.PlantCreateInput {
  return {
    name: input.name,
    species: input.species,
    temperatureMin: input.parameters.temperature.min,
    temperatureMax: input.parameters.temperature.max,
    humidityMin: input.parameters.humidity.min,
    humidityMax: input.parameters.humidity.max,
    luminosity: input.parameters.luminosity,
  };
}
