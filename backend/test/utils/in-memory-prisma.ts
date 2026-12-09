import type { Analysis, Plant, Recommendation, Violation } from '@prisma/client';

type PlantData = Omit<Plant, 'id' | 'createdAt' | 'updatedAt'>;

type StoredAnalysis = Analysis & { violations: Violation[]; recommendations: Recommendation[] };

interface AnalysisCreateData extends Omit<Analysis, 'id' | 'createdAt' | 'plantId'> {
  plant: { connect: { id: number } };
  violations: { create: Omit<Violation, 'id' | 'analysisId'>[] };
  recommendations: {
    create: Omit<Recommendation, 'id' | 'analysisId' | 'discardReason' | 'caution'>[] &
      { discardReason?: string | null; caution?: string | null }[];
  };
}

type Filter = number | { in: number[] } | undefined;

interface AnalysisWhere {
  id?: Filter;
  plantId?: Filter;
}

// Substitui o PrismaService nos testes e2e: testa a camada HTTP sem precisar de MySQL.
export class InMemoryPrisma {
  private plants: Plant[] = [];
  private analyses: StoredAnalysis[] = [];
  private nextId = { plant: 1, analysis: 1, violation: 1, recommendation: 1 };
  // Relógio próprio, crescente, para ordenar o histórico de forma determinística.
  private clock = Date.now();

  private now(): Date {
    this.clock += 1000;
    return new Date(this.clock);
  }

  readonly plant = {
    findMany: async (): Promise<Plant[]> =>
      [...this.plants].sort((a, b) => a.name.localeCompare(b.name)),

    findUnique: async ({ where }: { where: { id: number } }): Promise<Plant | null> =>
      this.plants.find((plant) => plant.id === where.id) ?? null,

    create: async ({ data }: { data: PlantData }): Promise<Plant> => {
      const now = this.now();
      const plant: Plant = { id: this.nextId.plant++, ...data, createdAt: now, updatedAt: now };
      this.plants.push(plant);
      return plant;
    },

    update: async ({ where, data }: { where: { id: number }; data: PlantData }): Promise<Plant> => {
      const plant = this.plants.find((item) => item.id === where.id);
      if (!plant) throw new Error(`Planta ${where.id} inexistente`);
      Object.assign(plant, data, { updatedAt: this.now() });
      return plant;
    },

    delete: async ({ where }: { where: { id: number } }): Promise<Plant> => {
      const index = this.plants.findIndex((item) => item.id === where.id);
      const [removed] = this.plants.splice(index, 1);
      this.analyses
        .filter((analysis) => analysis.plantId === where.id)
        .forEach((analysis) => (analysis.plantId = null));
      return removed;
    },
  };

  readonly analysis = {
    create: async ({ data }: { data: AnalysisCreateData }): Promise<StoredAnalysis> => {
      const id = this.nextId.analysis++;
      const { plant, violations, recommendations, ...fields } = data;
      const analysis: StoredAnalysis = {
        ...fields,
        id,
        plantId: plant.connect.id,
        createdAt: this.now(),
        violations: violations.create.map((violation) => ({
          ...violation,
          id: this.nextId.violation++,
          analysisId: id,
        })),
        recommendations: recommendations.create.map((recommendation) => ({
          discardReason: null,
          caution: null,
          ...recommendation,
          id: this.nextId.recommendation++,
          analysisId: id,
        })),
      };
      this.analyses.push(analysis);
      return structuredClone(analysis);
    },

    findMany: async ({
      where,
      skip = 0,
      take,
    }: {
      where: AnalysisWhere;
      skip?: number;
      take?: number;
    }): Promise<StoredAnalysis[]> =>
      this.filter(where)
        .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime() || b.id - a.id)
        .slice(skip, take === undefined ? undefined : skip + take)
        .map((analysis) => structuredClone(analysis)),

    count: async ({ where }: { where: AnalysisWhere }): Promise<number> =>
      this.filter(where).length,

    groupBy: async ({ where }: { by: ['plantId']; where: AnalysisWhere; _max: { id: true } }) => {
      const maxByPlant = new Map<number | null, number>();
      for (const analysis of this.filter(where)) {
        maxByPlant.set(
          analysis.plantId,
          Math.max(maxByPlant.get(analysis.plantId) ?? 0, analysis.id),
        );
      }
      return [...maxByPlant].map(([plantId, id]) => ({ plantId, _max: { id } }));
    },

    // Igualdade em cada campo, mais createdAt >= gte: o suficiente para a busca do cache.
    findFirst: async ({
      where,
    }: {
      where: Record<string, unknown> & { createdAt?: { gte: Date } };
    }): Promise<StoredAnalysis | null> => {
      const { createdAt, ...fields } = where;
      const match = this.analyses
        .filter(
          (analysis) =>
            (!createdAt || analysis.createdAt >= createdAt.gte) &&
            Object.entries(fields).every(
              ([key, value]) => analysis[key as keyof StoredAnalysis] === value,
            ),
        )
        .sort((a, b) => b.id - a.id)[0];
      if (!match) return null;
      return structuredClone({
        ...match,
        recommendations: match.recommendations
          .filter((recommendation) => recommendation.status === 'ACCEPTED')
          .sort((a, b) => a.position - b.position),
      });
    },

    findUnique: async ({ where }: { where: { id: number } }): Promise<StoredAnalysis | null> => {
      const analysis = this.analyses.find((item) => item.id === where.id);
      return analysis ? structuredClone(analysis) : null;
    },
  };

  private filter(where: AnalysisWhere = {}): StoredAnalysis[] {
    const matches = (value: number | null, filter: Filter) =>
      filter === undefined ||
      (typeof filter === 'number' ? value === filter : value !== null && filter.in.includes(value));
    return this.analyses.filter(
      (analysis) => matches(analysis.id, where.id) && matches(analysis.plantId, where.plantId),
    );
  }

  async $disconnect(): Promise<void> {}
}
