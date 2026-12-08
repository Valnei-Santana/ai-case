import { Controller, Get } from '@nestjs/common';

/** Formato da resposta do health check. */
export interface HealthResponse {
  status: 'ok';
  /** Momento da verificação, em ISO 8601. */
  timestamp: string;
  /** Tempo, em segundos, desde que o processo iniciou. */
  uptime: number;
}

/**
 * GET /api/health
 *
 * Responde 200 enquanto a API estiver de pé. Nos próximos passos, pode
 * passar a verificar também a conexão com o banco de dados.
 */
@Controller('health')
export class HealthController {
  @Get()
  check(): HealthResponse {
    return {
      status: 'ok',
      timestamp: new Date().toISOString(),
      uptime: Math.round(process.uptime()),
    };
  }
}
