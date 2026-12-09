import { Module } from '@nestjs/common';
import { AnalysisModule } from './analysis/analysis.module';
import { ConfigModule } from './config/config.module';
import { PrismaModule } from './database/prisma.module';
import { HealthModule } from './health/health.module';
import { PlantsModule } from './plants/plants.module';

@Module({
  imports: [ConfigModule, PrismaModule, HealthModule, PlantsModule, AnalysisModule],
})
export class AppModule {}
