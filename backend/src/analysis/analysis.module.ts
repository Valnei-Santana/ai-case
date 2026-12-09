import { Module } from '@nestjs/common';
import { LlmModule } from '../llm/llm.module';
import { AnalysisController } from './analysis.controller';
import { AnalysisService } from './analysis.service';
import { RecommendationCache } from './recommendation-cache';
import { RecommendationsService } from './recommendations.service';

@Module({
  imports: [LlmModule],
  controllers: [AnalysisController],
  providers: [AnalysisService, RecommendationsService, RecommendationCache],
})
export class AnalysisModule {}
