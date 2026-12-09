import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { AppModule } from '../../src/app.module';
import { configureApp } from '../../src/app.setup';
import { ENV, loadEnv } from '../../src/config/env';
import { PrismaService } from '../../src/database/prisma.service';
import { FakeLlmProvider } from '../../src/llm/fake.provider';
import { LLM_PROVIDER, type LlmProvider } from '../../src/llm/llm-provider';
import { InMemoryPrisma } from './in-memory-prisma';

interface TestAppOptions {
  llm?: LlmProvider;
  prisma?: object;
  env?: Record<string, string>;
}

export async function createTestApp(
  options: TestAppOptions = {},
): Promise<{ app: INestApplication }> {
  const prisma = options.prisma ?? new InMemoryPrisma();
  const moduleRef = await Test.createTestingModule({ imports: [AppModule] })
    .overrideProvider(PrismaService)
    .useValue(prisma)
    .overrideProvider(ENV)
    .useValue(loadEnv({ LLM_RETRY_DELAY_MS: '0', LLM_CACHE_TTL_HOURS: '0', ...options.env }))
    .overrideProvider(LLM_PROVIDER)
    .useValue(options.llm ?? new FakeLlmProvider())
    .compile();

  const app = moduleRef.createNestApplication();
  configureApp(app);
  await app.init();
  return { app };
}
