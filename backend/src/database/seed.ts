import { PrismaClient } from '@prisma/client';
import { SEED_PLANTS } from './seed-data';

// Dados iniciais: só entram com o banco vazio, para não recriar plantas que o usuário excluiu ou renomeou.
async function main(): Promise<void> {
  const prisma = new PrismaClient();
  try {
    const existing = await prisma.plant.count();
    if (existing > 0) {
      console.log(
        `[seed] O banco já tem ${existing} planta(s); nenhuma planta de exemplo foi criada.`,
      );
      return;
    }
    await prisma.plant.createMany({ data: SEED_PLANTS });
    console.log(`[seed] ${SEED_PLANTS.length} plantas de exemplo criadas.`);
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((error: unknown) => {
  console.error('[seed] falhou:', error);
  process.exit(1);
});
