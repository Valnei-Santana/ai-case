import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../database/prisma.service';
import { analyzeConditions } from './domain/analyzer';
import { WITH_DETAILS, toAnalysisData, toAnalysisResponse, toPlantLimits } from './analysis.mapper';
import type {
  AnalysisInput,
  AnalysisPage,
  AnalysisResponse,
  HistoryQuery,
} from './analysis.schemas';
import { RecommendationsService } from './recommendations.service';

@Injectable()
export class AnalysisService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly recommendations: RecommendationsService,
  ) {}

  async create(input: AnalysisInput): Promise<AnalysisResponse> {
    const plant = await this.prisma.plant.findUnique({ where: { id: input.plantId } });
    if (!plant) {
      throw new NotFoundException(`Planta ${input.plantId} não encontrada`);
    }

    const limits = toPlantLimits(plant);
    const conditions = analyzeConditions(limits, input.environment);
    const outcome = await this.recommendations.recommend({
      plant: { name: plant.name, species: plant.species },
      limits,
      reading: input.environment,
      conditions,
    });

    // Análise, violações e recomendações são gravadas num único create aninhado (atômico).
    const analysis = await this.prisma.analysis.create({
      data: toAnalysisData(plant, input.environment, conditions, outcome),
      include: WITH_DETAILS,
    });
    return toAnalysisResponse(analysis);
  }

  async findAll(query: HistoryQuery): Promise<AnalysisPage> {
    const where = query.plantId ? { plantId: query.plantId } : {};
    const [analyses, total] = await Promise.all([
      this.prisma.analysis.findMany({
        where,
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
        skip: (query.page - 1) * query.limit,
        take: query.limit,
        include: WITH_DETAILS,
      }),
      this.prisma.analysis.count({ where }),
    ]);

    return {
      items: analyses.map(toAnalysisResponse),
      page: query.page,
      limit: query.limit,
      total,
      totalPages: Math.ceil(total / query.limit),
    };
  }

  async findOne(id: number): Promise<AnalysisResponse> {
    const analysis = await this.prisma.analysis.findUnique({
      where: { id },
      include: WITH_DETAILS,
    });
    if (!analysis) {
      throw new NotFoundException(`Análise ${id} não encontrada`);
    }
    return toAnalysisResponse(analysis);
  }
}
