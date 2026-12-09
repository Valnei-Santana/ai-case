import { Injectable, NotFoundException } from '@nestjs/common';
import type { Plant } from '@prisma/client';
import { PrismaService } from '../database/prisma.service';
import {
  LATEST_ANALYSIS_SELECT,
  type LatestAnalysis,
  toPlantData,
  toPlantResponse,
} from './plants.mapper';
import type { PlantInput, PlantResponse } from './plants.schemas';

@Injectable()
export class PlantsService {
  constructor(private readonly prisma: PrismaService) {}

  async findAll(): Promise<PlantResponse[]> {
    const plants = await this.prisma.plant.findMany({ orderBy: { name: 'asc' } });
    const latest = await this.latestAnalyses(plants.map((plant) => plant.id));
    return plants.map((plant) => toPlantResponse(plant, latest.get(plant.id)));
  }

  async findOne(id: number): Promise<PlantResponse> {
    const plant = await this.getOrThrow(id);
    const latest = await this.latestAnalyses([id]);
    return toPlantResponse(plant, latest.get(id));
  }

  async create(input: PlantInput): Promise<PlantResponse> {
    const plant = await this.prisma.plant.create({ data: toPlantData(input) });
    return toPlantResponse(plant);
  }

  async update(id: number, input: PlantInput): Promise<PlantResponse> {
    await this.getOrThrow(id);
    const plant = await this.prisma.plant.update({ where: { id }, data: toPlantData(input) });
    const latest = await this.latestAnalyses([id]);
    return toPlantResponse(plant, latest.get(id));
  }

  // As análises da planta são mantidas: o banco apenas anula o vínculo (ON DELETE SET NULL).
  async remove(id: number): Promise<void> {
    await this.getOrThrow(id);
    await this.prisma.plant.delete({ where: { id } });
  }

  // Duas consultas para qualquer quantidade de plantas: a maior id de análise por planta e depois essas análises.
  // O id é autoincremento, então a maior id é a leitura mais recente.
  private async latestAnalyses(plantIds: number[]): Promise<Map<number, LatestAnalysis>> {
    if (plantIds.length === 0) return new Map();

    const groups = await this.prisma.analysis.groupBy({
      by: ['plantId'],
      where: { plantId: { in: plantIds } },
      _max: { id: true },
    });
    const ids = groups.map((group) => group._max.id).filter((id): id is number => id !== null);
    if (ids.length === 0) return new Map();

    const analyses = await this.prisma.analysis.findMany({
      where: { id: { in: ids } },
      select: LATEST_ANALYSIS_SELECT,
    });
    return new Map(
      analyses
        .filter((analysis) => analysis.plantId !== null)
        .map((analysis) => [analysis.plantId as number, analysis]),
    );
  }

  private async getOrThrow(id: number): Promise<Plant> {
    const plant = await this.prisma.plant.findUnique({ where: { id } });
    if (!plant) {
      throw new NotFoundException(`Planta ${id} não encontrada`);
    }
    return plant;
  }
}
