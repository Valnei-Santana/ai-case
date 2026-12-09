import { PrismaClient } from '@prisma/client';
import { SEED_PLANTS } from './seed-data';

async function main(): Promise<void> {
  const prisma = new PrismaClient();
  try {
    for (const plant of SEED_PLANTS) {
      // update vazio: idempotente e não sobrescreve plantas já editadas.
      await prisma.plant.upsert({
        where: { id: plant.id },
        create: plant,
        update: {},
      });
    }
    console.log(`[seed] ${SEED_PLANTS.length} plantas de exemplo garantidas.`);
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((error: unknown) => {
  console.error('[seed] falhou:', error);
  process.exit(1);
});
