import { Module } from '@nestjs/common';
import { ENV, type Env } from '../config/env';
import { FakeLlmProvider } from './fake.provider';
import { GeminiProvider } from './gemini.provider';
import { LLM_PROVIDER, type LlmProvider } from './llm-provider';
import { LlmService } from './llm.service';

@Module({
  providers: [
    {
      provide: LLM_PROVIDER,
      inject: [ENV],
      useFactory: (env: Env): LlmProvider =>
        env.LLM_PROVIDER === 'gemini'
          ? new GeminiProvider(
              env.GEMINI_API_KEY ?? '',
              env.GEMINI_MODEL,
              env.LLM_MAX_OUTPUT_TOKENS,
            )
          : new FakeLlmProvider(),
    },
    LlmService,
  ],
  exports: [LlmService],
})
export class LlmModule {}
