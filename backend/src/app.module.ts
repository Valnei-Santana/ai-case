import { Module } from '@nestjs/common';
import { AnalysisModule } from './analysis/analysis.module';
import { PrismaModule } from './database/prisma.module';
import { HealthModule } from './health/health.module';
import { PlantsModule } from './plants/plants.module';

@Module({
  imports: [PrismaModule, HealthModule, PlantsModule, AnalysisModule],
})
export class AppModule {}
