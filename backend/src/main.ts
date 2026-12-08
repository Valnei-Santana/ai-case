import { Logger } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';

/**
 * Ponto de entrada da API.
 *
 * - Todas as rotas ficam sob o prefixo /api (ex.: /api/health). Isso facilita o
 *   proxy reverso do frontend (Nginx encaminha /api/* para este serviço).
 * - enableShutdownHooks: permite encerrar conexões (ex.: banco) de forma limpa
 *   quando o container recebe SIGTERM (docker compose down).
 */
async function bootstrap(): Promise<void> {
  const app = await NestFactory.create(AppModule);

  app.setGlobalPrefix('api');
  app.enableShutdownHooks();

  const port = Number(process.env.PORT ?? 3000);
  await app.listen(port);

  Logger.log(`API disponível em http://localhost:${port}/api`, 'Bootstrap');
}

void bootstrap();
