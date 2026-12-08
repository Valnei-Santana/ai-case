import { Module } from '@nestjs/common';
import { HealthController } from './health.controller';

/**
 * Módulo de health check: indica se a API está no ar.
 * Usado pelo healthcheck do Docker Compose.
 */
@Module({
  controllers: [HealthController],
})
export class HealthModule {}
