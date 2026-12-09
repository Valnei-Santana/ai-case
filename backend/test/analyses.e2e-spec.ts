import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import type { App } from 'supertest/types';
import { createTestApp } from './utils/create-test-app';

const samambaia = {
  name: 'Samambaia',
  species: 'Nephrolepis exaltata',
  parameters: {
    temperature: { min: 18, max: 28 },
    humidity: { min: 50, max: 80 },
    luminosity: 'INDIRECT',
  },
};

const exampleReading = { temperature: 32, humidity: 35, luminosity: 'DIRECT' };
const idealReading = { temperature: 22, humidity: 65, luminosity: 'INDIRECT' };

describe('Analyses (e2e)', () => {
  let app: INestApplication;
  let server: App;

  beforeEach(async () => {
    ({ app } = await createTestApp());
    server = app.getHttpServer();
    await request(server).post('/api/plants').send(samambaia).expect(201);
  });

  afterEach(async () => {
    await app.close();
  });

  function analyze(environment: object, plantId = 1) {
    return request(server).post('/api/analyses').send({ plantId, environment });
  }

  describe('POST /api/analyses', () => {
    it('analisa o exemplo do enunciado e responde 201', async () => {
      const response = await analyze(exampleReading).expect(201);

      expect(response.body).toMatchObject({
        id: 1,
        plant: { id: 1, name: 'Samambaia', species: 'Nephrolepis exaltata' },
        environment: exampleReading,
        status: 'ATTENTION',
      });
      expect(response.body.violations).toEqual([
        {
          parameter: 'TEMPERATURE',
          condition: 'ABOVE_MAX',
          expected: { min: 18, max: 28 },
          actual: 32,
          deviation: 4,
          severity: 'HIGH',
        },
        {
          parameter: 'HUMIDITY',
          condition: 'BELOW_MIN',
          expected: { min: 50, max: 80 },
          actual: 35,
          deviation: 15,
          severity: 'MEDIUM',
        },
        {
          parameter: 'LUMINOSITY',
          condition: 'MISMATCH',
          expected: 'INDIRECT',
          actual: 'DIRECT',
          deviation: null,
          severity: 'MEDIUM',
        },
      ]);
      expect(response.body.recommendations).toHaveLength(3);
      expect(response.body.diagnosis).toEqual(expect.any(String));
    });

    it('não gera recomendações quando não há violações', async () => {
      const response = await analyze(idealReading).expect(201);

      expect(response.body).toMatchObject({
        status: 'OK',
        violations: [],
        recommendations: [],
        processing: { status: 'NOT_REQUIRED', source: 'NONE' },
      });
    });

    it('guarda o snapshot dos parâmetros da planta', async () => {
      await analyze(exampleReading).expect(201);
      const changed = {
        ...samambaia,
        parameters: { ...samambaia.parameters, temperature: { min: 10, max: 40 } },
      };
      await request(server).put('/api/plants/1').send(changed).expect(200);

      const response = await request(server).get('/api/analyses/1').expect(200);

      expect(response.body.expected.temperature).toEqual({ min: 18, max: 28 });
    });

    it('responde 404 quando a planta não existe', async () => {
      const response = await analyze(exampleReading, 99).expect(404);

      expect(response.body.message).toBe('Planta 99 não encontrada');
    });

    it('responde 400 com leitura inválida', async () => {
      const response = await analyze({ temperature: 'quente', humidity: 120 }).expect(400);

      const fields = response.body.details.map((detail: { field: string }) => detail.field);
      expect(fields).toEqual(
        expect.arrayContaining([
          'environment.temperature',
          'environment.humidity',
          'environment.luminosity',
        ]),
      );
    });
  });

  describe('GET /api/analyses', () => {
    it('lista o histórico da mais recente para a mais antiga, com paginação', async () => {
      await analyze(exampleReading).expect(201);
      await analyze(idealReading).expect(201);
      await analyze({ ...idealReading, temperature: 15 }).expect(201);

      const response = await request(server).get('/api/analyses?page=1&limit=2').expect(200);

      expect(response.body).toMatchObject({ page: 1, limit: 2, total: 3, totalPages: 2 });
      expect(response.body.items.map((item: { id: number }) => item.id)).toEqual([3, 2]);
    });

    it('filtra por planta', async () => {
      await request(server)
        .post('/api/plants')
        .send({ ...samambaia, name: 'Jiboia', species: 'Epipremnum aureum' })
        .expect(201);
      await analyze(exampleReading, 1).expect(201);
      await analyze(exampleReading, 2).expect(201);

      const response = await request(server).get('/api/analyses?plantId=2').expect(200);

      expect(response.body.total).toBe(1);
      expect(response.body.items[0].plant.name).toBe('Jiboia');
    });

    it('mantém o histórico quando a planta é excluída', async () => {
      await analyze(exampleReading).expect(201);
      await request(server).delete('/api/plants/1').expect(204);

      const response = await request(server).get('/api/analyses/1').expect(200);

      expect(response.body.plant).toEqual({
        id: null,
        name: 'Samambaia',
        species: 'Nephrolepis exaltata',
      });
    });

    it('responde 400 com paginação inválida', async () => {
      await request(server).get('/api/analyses?limit=500').expect(400);
    });
  });

  describe('GET /api/analyses/:id', () => {
    it('responde 404 quando a análise não existe', async () => {
      const response = await request(server).get('/api/analyses/99').expect(404);

      expect(response.body.message).toBe('Análise 99 não encontrada');
    });
  });
});
