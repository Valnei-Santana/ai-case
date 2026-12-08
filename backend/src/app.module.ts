import { Module } from '@nestjs/common';
import { HealthModule } from './modules/health/health.module';

/**
 * Módulo raiz da aplicação.
 *
 * Cada funcionalidade é um módulo próprio em src/modules/ (plants, analysis,
 * history...). Este módulo apenas os compõe.
 */
@Module({
  imports: [HealthModule],
})
export class AppModule {}
