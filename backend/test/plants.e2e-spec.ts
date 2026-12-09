import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import type { App } from 'supertest/types';
import { createTestApp } from './utils/create-test-app';

// Exemplo do enunciado do case.
const samambaia = {
  name: 'Samambaia',
  species: 'Nephrolepis exaltata',
  parameters: {
    temperature: { min: 18, max: 28 },
    humidity: { min: 50, max: 80 },
    luminosity: 'INDIRECT',
  },
};

describe('Plants (e2e)', () => {
  let app: INestApplication;
  let server: App;

  beforeEach(async () => {
    ({ app } = await createTestApp());
    server = app.getHttpServer();
  });

  afterEach(async () => {
    await app.close();
  });

  describe('POST /api/plants', () => {
    it('cadastra a planta e responde 201 no formato do contrato', async () => {
      const response = await request(server).post('/api/plants').send(samambaia).expect(201);

      expect(response.body).toMatchObject({ id: 1, ...samambaia });
      expect(response.body.createdAt).toEqual(expect.any(String));
    });

    it('responde 400 com os campos inválidos detalhados', async () => {
      const invalid = {
        name: '   ',
        species: 'Nephrolepis exaltata',
        parameters: {
          temperature: { min: 28, max: 18 },
          humidity: { min: 50, max: 120 },
          luminosity: 'SOL',
        },
      };

      const response = await request(server).post('/api/plants').send(invalid).expect(400);

      expect(response.body).toMatchObject({
        statusCode: 400,
        error: 'BAD_REQUEST',
        message: 'Dados inválidos',
        path: '/api/plants',
      });
      const fields = response.body.details.map((detail: { field: string }) => detail.field);
      expect(fields).toEqual(
        expect.arrayContaining([
          'name',
          'parameters.temperature.min',
          'parameters.humidity.max',
          'parameters.luminosity',
        ]),
      );
    });

    it('responde 400 quando o corpo está vazio', async () => {
      await request(server).post('/api/plants').send({}).expect(400);
    });
  });

  describe('GET /api/plants', () => {
    it('lista as plantas em ordem alfabética', async () => {
      await request(server).post('/api/plants').send(samambaia).expect(201);
      await request(server)
        .post('/api/plants')
        .send({ ...samambaia, name: 'Jiboia', species: 'Epipremnum aureum' })
        .expect(201);

      const response = await request(server).get('/api/plants').expect(200);

      expect(response.body.map((plant: { name: string }) => plant.name)).toEqual([
        'Jiboia',
        'Samambaia',
      ]);
    });

    it('traz a última leitura de cada planta, ou null quando não há leitura', async () => {
      await request(server).post('/api/plants').send(samambaia).expect(201);
      await request(server)
        .post('/api/plants')
        .send({ ...samambaia, name: 'Jiboia', species: 'Epipremnum aureum' })
        .expect(201);
      const analyze = (temperature: number) =>
        request(server)
          .post('/api/analyses')
          .send({ plantId: 1, environment: { temperature, humidity: 60, luminosity: 'INDIRECT' } })
          .expect(201);
      await analyze(22);
      const latest = await analyze(32);

      const response = await request(server).get('/api/plants').expect(200);
      const [jiboia, samambaiaResponse] = response.body;

      expect(jiboia.lastReading).toBeNull();
      expect(samambaiaResponse.lastReading).toEqual({
        analysisId: latest.body.id,
        createdAt: latest.body.createdAt,
        status: 'ATTENTION',
        environment: { temperature: 32, humidity: 60, luminosity: 'INDIRECT' },
        violations: [{ parameter: 'TEMPERATURE', severity: 'HIGH' }],
      });
    });
  });

  describe('GET /api/plants/:id', () => {
    it('retorna a planta', async () => {
      await request(server).post('/api/plants').send(samambaia).expect(201);

      const response = await request(server).get('/api/plants/1').expect(200);

      expect(response.body.name).toBe('Samambaia');
    });

    it('responde 404 quando a planta não existe', async () => {
      const response = await request(server).get('/api/plants/99').expect(404);

      expect(response.body).toMatchObject({
        statusCode: 404,
        error: 'NOT_FOUND',
        message: 'Planta 99 não encontrada',
      });
    });

    it('responde 400 quando o id não é um inteiro positivo', async () => {
      await request(server).get('/api/plants/abc').expect(400);
      await request(server).get('/api/plants/0').expect(400);
    });
  });

  describe('PUT /api/plants/:id', () => {
    it('atualiza os dados da planta', async () => {
      await request(server).post('/api/plants').send(samambaia).expect(201);
      const changes = {
        ...samambaia,
        parameters: { ...samambaia.parameters, temperature: { min: 20, max: 26 } },
      };

      const response = await request(server).put('/api/plants/1').send(changes).expect(200);

      expect(response.body.parameters.temperature).toEqual({ min: 20, max: 26 });
    });

    it('responde 404 quando a planta não existe', async () => {
      await request(server).put('/api/plants/99').send(samambaia).expect(404);
    });

    it('responde 400 com dados inválidos', async () => {
      await request(server).post('/api/plants').send(samambaia).expect(201);

      await request(server)
        .put('/api/plants/1')
        .send({ ...samambaia, name: '' })
        .expect(400);
    });
  });

  describe('DELETE /api/plants/:id', () => {
    it('exclui a planta e responde 204', async () => {
      await request(server).post('/api/plants').send(samambaia).expect(201);

      await request(server).delete('/api/plants/1').expect(204);
      await request(server).get('/api/plants/1').expect(404);
    });

    it('responde 404 quando a planta não existe', async () => {
      await request(server).delete('/api/plants/99').expect(404);
    });
  });
});
