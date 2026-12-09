import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { AppModule } from '../../src/app.module';
import { configureApp } from '../../src/app.setup';
import { ENV, loadEnv } from '../../src/config/env';
import { PrismaService } from '../../src/database/prisma.service';
import { FakeLlmProvider } from '../../src/llm/fake.provider';
import { LLM_PROVIDER, type LlmProvider } from '../../src/llm/llm-provider';
import { InMemoryPrisma } from './in-memory-prisma';

export async function createTestApp(
  options: { llm?: LlmProvider } = {},
): Promise<{ app: INestApplication; prisma: InMemoryPrisma }> {
  const prisma = new InMemoryPrisma();
  const moduleRef = await Test.createTestingModule({ imports: [AppModule] })
    .overrideProvider(PrismaService)
    .useValue(prisma)
    .overrideProvider(ENV)
    .useValue(loadEnv({ LLM_RETRY_DELAY_MS: '0' }))
    .overrideProvider(LLM_PROVIDER)
    .useValue(options.llm ?? new FakeLlmProvider())
    .compile();

  const app = moduleRef.createNestApplication();
  configureApp(app);
  await app.init();
  return { app, prisma };
}
