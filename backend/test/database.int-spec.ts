import { INestApplication } from '@nestjs/common';
import { PrismaClient } from '@prisma/client';
import request from 'supertest';
import type { App } from 'supertest/types';
import { createTestApp } from './utils/create-test-app';
import { resetDatabase, testDatabaseUrl } from './utils/test-database';

const samambaia = {
  name: 'Samambaia',
  species: 'Nephrolepis exaltata',
  parameters: {
    temperature: { min: 18, max: 28 },
    humidity: { min: 50, max: 80 },
    luminosity: 'INDIRECT',
  },
};

describe('Persistência no MySQL (integração)', () => {
  const prisma = new PrismaClient({ datasourceUrl: testDatabaseUrl() });
  let app: INestApplication;
  let server: App;

  beforeAll(async () => {
    ({ app } = await createTestApp({ prisma, env: { LLM_CACHE_TTL_HOURS: '168' } }));
    server = app.getHttpServer();
  });

  beforeEach(async () => {
    await resetDatabase(prisma);
  });

  afterAll(async () => {
    await app.close();
    await prisma.$disconnect();
  });

  async function createPlant(name = samambaia.name): Promise<number> {
    const response = await request(server)
      .post('/api/plants')
      .send({ ...samambaia, name })
      .expect(201);
    return response.body.id as number;
  }

  function analyze(plantId: number, environment: object) {
    return request(server).post('/api/analyses').send({ plantId, environment }).expect(201);
  }

  it('relê do banco a análise exatamente como foi respondida', async () => {
    const plantId = await createPlant();
    const created = await analyze(plantId, { temperature: 28.5, humidity: 35, luminosity: 'LOW' });

    const stored = await request(server).get(`/api/analyses/${created.body.id}`).expect(200);

    expect(stored.body).toEqual(created.body);
    expect(stored.body.environment.temperature).toBe(28.5);
    expect(stored.body.violations.map((item: { parameter: string }) => item.parameter)).toEqual([
      'TEMPERATURE',
      'HUMIDITY',
      'LUMINOSITY',
    ]);
    expect(
      stored.body.recommendations.find(
        (item: { parameter: string }) => item.parameter === 'LUMINOSITY',
      ).caution,
    ).toContain('acompanhe a umidade');
  });

  it('mantém o histórico com o nome da planta depois que ela é excluída', async () => {
    const plantId = await createPlant();
    const created = await analyze(plantId, { temperature: 32, humidity: 35, luminosity: 'DIRECT' });

    await request(server).delete(`/api/plants/${plantId}`).expect(204);

    const stored = await request(server).get(`/api/analyses/${created.body.id}`).expect(200);
    expect(stored.body.plant).toEqual({
      id: null,
      name: 'Samambaia',
      species: 'Nephrolepis exaltata',
    });
    expect(stored.body.recommendations.length).toBeGreaterThan(0);
  });

  it('pagina e filtra o histórico por planta, do mais recente para o mais antigo', async () => {
    const first = await createPlant('Samambaia da sala');
    const second = await createPlant('Samambaia do quarto');
    const readings = [20, 21, 22].map((temperature) => ({
      temperature,
      humidity: 60,
      luminosity: 'INDIRECT',
    }));
    for (const reading of readings) await analyze(first, reading);
    await analyze(second, readings[0]);

    const page = await request(server)
      .get('/api/analyses')
      .query({ plantId: first, page: 1, limit: 2 })
      .expect(200);

    expect(page.body.total).toBe(3);
    expect(page.body.totalPages).toBe(2);
    expect(
      page.body.items.map(
        (item: { environment: { temperature: number } }) => item.environment.temperature,
      ),
    ).toEqual([22, 21]);
  });

  it('remove violações e recomendações junto com a análise', async () => {
    const plantId = await createPlant();
    await analyze(plantId, { temperature: 32, humidity: 35, luminosity: 'DIRECT' });

    await prisma.analysis.deleteMany();

    expect(await prisma.violation.count()).toBe(0);
    expect(await prisma.recommendation.count()).toBe(0);
  });

  it('traz a última leitura de cada planta na listagem', async () => {
    const first = await createPlant('Samambaia da sala');
    await createPlant('Samambaia do quarto');
    await analyze(first, { temperature: 22, humidity: 60, luminosity: 'INDIRECT' });
    const latest = await analyze(first, { temperature: 32, humidity: 35, luminosity: 'DIRECT' });

    const response = await request(server).get('/api/plants').expect(200);
    const [sala, quarto] = response.body;

    expect(sala.lastReading.analysisId).toBe(latest.body.id);
    expect(sala.lastReading.violations).toHaveLength(3);
    expect(quarto.lastReading).toBeNull();
  });

  it('encontra no banco a análise idêntica para o cache, inclusive com decimais', async () => {
    const plantId = await createPlant();
    const reading = { temperature: 28.7, humidity: 47.3, luminosity: 'DIRECT' };
    const first = await analyze(plantId, reading);

    const second = await analyze(plantId, reading);

    expect(second.body.processing.cachedFrom).toBe(first.body.id);
    expect(second.body.recommendations).toEqual(first.body.recommendations);
  });
});
