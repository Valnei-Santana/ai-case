import type { Plant, Prisma } from '@prisma/client';
import type { PlantInput, PlantResponse } from './plants.schemas';

export function toPlantResponse(plant: Plant): PlantResponse {
  return {
    id: plant.id,
    name: plant.name,
    species: plant.species,
    parameters: {
      temperature: { min: plant.temperatureMin, max: plant.temperatureMax },
      humidity: { min: plant.humidityMin, max: plant.humidityMax },
      luminosity: plant.luminosity,
    },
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
