import { PrismaClient } from '@prisma/client';

// Os testes de integração apagam os dados: só rodam num banco cujo nome termina em _test.
export function testDatabaseUrl(): string {
  const explicit = process.env.TEST_DATABASE_URL;
  if (explicit) return assertTestDatabase(explicit);

  const base = process.env.DATABASE_URL;
  if (!base)
    throw new Error('Defina TEST_DATABASE_URL ou DATABASE_URL para os testes de integração');
  const url = new URL(base);
  url.pathname = '/smartgarden_test';
  return url.toString();
}

function assertTestDatabase(raw: string): string {
  const name = new URL(raw).pathname.slice(1);
  if (!name.endsWith('_test')) {
    throw new Error(`Banco "${name}" recusado: o nome precisa terminar em _test`);
  }
  return raw;
}

export async function resetDatabase(prisma: PrismaClient): Promise<void> {
  await prisma.recommendation.deleteMany();
  await prisma.violation.deleteMany();
  await prisma.analysis.deleteMany();
  await prisma.plant.deleteMany();
}
