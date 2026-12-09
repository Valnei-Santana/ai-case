import { Module } from '@nestjs/common';
import { AnalysisController } from './analysis.controller';
import { AnalysisService } from './analysis.service';
import { RecommendationsService } from './recommendations.service';

@Module({
  controllers: [AnalysisController],
  providers: [AnalysisService, RecommendationsService],
})
export class AnalysisModule {}
