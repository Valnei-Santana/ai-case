import { Module } from '@nestjs/common';
import { LlmModule } from '../llm/llm.module';
import { AnalysisController } from './analysis.controller';
import { AnalysisService } from './analysis.service';
import { RecommendationsService } from './recommendations.service';

@Module({
  imports: [LlmModule],
  controllers: [AnalysisController],
  providers: [AnalysisService, RecommendationsService],
})
export class AnalysisModule {}
