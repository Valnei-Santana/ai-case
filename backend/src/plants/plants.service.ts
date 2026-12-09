import { Injectable, NotFoundException } from '@nestjs/common';
import type { Plant } from '@prisma/client';
import { PrismaService } from '../database/prisma.service';
import { toPlantData, toPlantResponse } from './plants.mapper';
import type { PlantInput, PlantResponse } from './plants.schemas';

@Injectable()
export class PlantsService {
  constructor(private readonly prisma: PrismaService) {}

  async findAll(): Promise<PlantResponse[]> {
    const plants = await this.prisma.plant.findMany({ orderBy: { name: 'asc' } });
    return plants.map(toPlantResponse);
  }

  async findOne(id: number): Promise<PlantResponse> {
    return toPlantResponse(await this.getOrThrow(id));
  }

  async create(input: PlantInput): Promise<PlantResponse> {
    const plant = await this.prisma.plant.create({ data: toPlantData(input) });
    return toPlantResponse(plant);
  }

  async update(id: number, input: PlantInput): Promise<PlantResponse> {
    await this.getOrThrow(id);
    const plant = await this.prisma.plant.update({ where: { id }, data: toPlantData(input) });
    return toPlantResponse(plant);
  }

  // As análises da planta são mantidas: o banco apenas anula o vínculo (ON DELETE SET NULL).
  async remove(id: number): Promise<void> {
    await this.getOrThrow(id);
    await this.prisma.plant.delete({ where: { id } });
  }

  private async getOrThrow(id: number): Promise<Plant> {
    const plant = await this.prisma.plant.findUnique({ where: { id } });
    if (!plant) {
      throw new NotFoundException(`Planta ${id} não encontrada`);
    }
    return plant;
  }
}
