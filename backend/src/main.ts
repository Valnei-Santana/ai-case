import { Logger } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import { configureApp, setupSwagger } from './app.setup';

async function bootstrap(): Promise<void> {
  try {
    // .env único na raiz do repositório; no Docker ele não existe e valem as variáveis do compose.
    process.loadEnvFile('../.env');
  } catch {
    // Sem arquivo .env: valem as variáveis já definidas no ambiente.
  }

  const app = await NestFactory.create(AppModule);

  configureApp(app);
  setupSwagger(app);
  app.enableShutdownHooks();

  const port = Number(process.env.PORT ?? 3000);
  await app.listen(port);

  Logger.log(`API disponível em http://localhost:${port}/api`, 'Bootstrap');
  Logger.log(`Swagger disponível em http://localhost:${port}/api/docs`, 'Bootstrap');
}

void bootstrap();
