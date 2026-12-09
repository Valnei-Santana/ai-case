import { PrismaClient } from '@prisma/client';
import { SEED_PLANTS } from './seed-data';

async function main(): Promise<void> {
  const prisma = new PrismaClient();
  try {
    let created = 0;
    // Identifica a planta por nome e espécie: não depende dos ids e não sobrescreve edições.
    for (const plant of SEED_PLANTS) {
      const existing = await prisma.plant.findFirst({
        where: { name: plant.name, species: plant.species },
      });
      if (!existing) {
        await prisma.plant.create({ data: plant });
        created++;
      }
    }
    console.log(
      `[seed] ${created} planta(s) de exemplo criada(s); ${SEED_PLANTS.length - created} já existia(m).`,
    );
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((error: unknown) => {
  console.error('[seed] falhou:', error);
  process.exit(1);
});
