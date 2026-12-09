import { Test } from '@nestjs/testing';
import { HealthController } from './health.controller';

describe('HealthController', () => {
  let controller: HealthController;

  beforeEach(async () => {
    const moduleRef = await Test.createTestingModule({
      controllers: [HealthController],
    }).compile();

    controller = moduleRef.get(HealthController);
  });

  it('retorna status ok', () => {
    const result = controller.check();

    expect(result.status).toBe('ok');
  });

  it('retorna timestamp em formato ISO 8601', () => {
    const result = controller.check();

    expect(new Date(result.timestamp).toISOString()).toBe(result.timestamp);
  });

  it('retorna uptime como número não negativo', () => {
    const result = controller.check();

    expect(result.uptime).toBeGreaterThanOrEqual(0);
  });
});
