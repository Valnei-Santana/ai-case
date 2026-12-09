import type { Plant } from '@prisma/client';

type PlantData = Omit<Plant, 'id' | 'createdAt' | 'updatedAt'>;

// Substitui o PrismaService nos testes e2e: testa a camada HTTP sem precisar de MySQL.
export class InMemoryPrisma {
  private plants: Plant[] = [];
  private nextId = 1;

  readonly plant = {
    findMany: async (): Promise<Plant[]> =>
      [...this.plants].sort((a, b) => a.name.localeCompare(b.name)),

    findUnique: async ({ where }: { where: { id: number } }): Promise<Plant | null> =>
      this.plants.find((plant) => plant.id === where.id) ?? null,

    create: async ({ data }: { data: PlantData }): Promise<Plant> => {
      const now = new Date();
      const plant: Plant = { id: this.nextId++, ...data, createdAt: now, updatedAt: now };
      this.plants.push(plant);
      return plant;
    },

    update: async ({ where, data }: { where: { id: number }; data: PlantData }): Promise<Plant> => {
      const plant = this.plants.find((item) => item.id === where.id);
      if (!plant) throw new Error(`Planta ${where.id} inexistente`);
      Object.assign(plant, data, { updatedAt: new Date() });
      return plant;
    },

    delete: async ({ where }: { where: { id: number } }): Promise<Plant> => {
      const index = this.plants.findIndex((item) => item.id === where.id);
      const [removed] = this.plants.splice(index, 1);
      return removed;
    },
  };

  async $disconnect(): Promise<void> {}
}
