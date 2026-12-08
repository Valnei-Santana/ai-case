import { Module } from '@nestjs/common';
import { PrismaModule } from './infra/database/prisma.module';
import { HealthModule } from './modules/health/health.module';

@Module({
  imports: [PrismaModule, HealthModule],
})
export class AppModule {}
