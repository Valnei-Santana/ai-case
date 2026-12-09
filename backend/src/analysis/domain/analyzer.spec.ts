import { analyzeConditions } from './analyzer';
import type { EnvironmentReading, PlantLimits } from './types';

// Samambaia do enunciado: 18–28 °C, 50–80%, luz indireta.
const samambaia: PlantLimits = {
  temperature: { min: 18, max: 28 },
  humidity: { min: 50, max: 80 },
  luminosity: 'INDIRECT',
};

const idealReading: EnvironmentReading = { temperature: 22, humidity: 65, luminosity: 'INDIRECT' };

function reading(changes: Partial<EnvironmentReading>): EnvironmentReading {
  return { ...idealReading, ...changes };
}

describe('analyzeConditions', () => {
  it('reproduz o exemplo do enunciado (32 °C, 35%, luz direta)', () => {
    const result = analyzeConditions(samambaia, {
      temperature: 32,
      humidity: 35,
      luminosity: 'DIRECT',
    });

    expect(result.status).toBe('ATTENTION');
    expect(result.violations).toEqual([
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
        severity: 'MEDIUM',
      },
    ]);
  });

  it('retorna OK sem violações quando tudo está dentro da faixa', () => {
    const result = analyzeConditions(samambaia, idealReading);

    expect(result).toEqual({ status: 'OK', violations: [], problemSignature: 'NONE' });
  });

  it.each([
    ['temperatura no mínimo', { temperature: 18 }],
    ['temperatura no máximo', { temperature: 28 }],
    ['umidade no mínimo', { humidity: 50 }],
    ['umidade no máximo', { humidity: 80 }],
  ])('trata os limites como inclusivos: %s está OK', (_label, changes) => {
    expect(analyzeConditions(samambaia, reading(changes)).status).toBe('OK');
  });

  it('detecta valores logo acima do máximo, sem ruído de ponto flutuante', () => {
    const [violation] = analyzeConditions(samambaia, reading({ temperature: 28.1 })).violations;

    expect(violation).toMatchObject({ condition: 'ABOVE_MAX', deviation: 0.1, severity: 'LOW' });
  });

  it('detecta temperatura abaixo do mínimo (cenário especial dos 15 °C)', () => {
    const result = analyzeConditions(samambaia, reading({ temperature: 15 }));

    expect(result.violations).toEqual([
      expect.objectContaining({
        parameter: 'TEMPERATURE',
        condition: 'BELOW_MIN',
        deviation: 3,
        severity: 'MEDIUM',
      }),
    ]);
  });

  it('detecta umidade acima do máximo', () => {
    const [violation] = analyzeConditions(samambaia, reading({ humidity: 95 })).violations;

    expect(violation).toMatchObject({
      parameter: 'HUMIDITY',
      condition: 'ABOVE_MAX',
      deviation: 15,
      severity: 'MEDIUM',
    });
  });

  it('classifica como HIGH a luz direta em uma planta de sombra', () => {
    const shadePlant: PlantLimits = { ...samambaia, luminosity: 'LOW' };

    const [violation] = analyzeConditions(shadePlant, reading({ luminosity: 'DIRECT' })).violations;

    expect(violation).toMatchObject({ parameter: 'LUMINOSITY', severity: 'HIGH' });
  });

  it('gera a assinatura do problema junto com o resultado', () => {
    const result = analyzeConditions(samambaia, reading({ temperature: 32, humidity: 35 }));

    expect(result.problemSignature).toBe('TEMPERATURE:ABOVE_MAX:HIGH|HUMIDITY:BELOW_MIN:MEDIUM');
  });

  it('não altera os objetos recebidos', () => {
    const limits = structuredClone(samambaia);
    const input = reading({ temperature: 32 });

    analyzeConditions(limits, input);

    expect(limits).toEqual(samambaia);
    expect(input).toEqual(reading({ temperature: 32 }));
  });
});
