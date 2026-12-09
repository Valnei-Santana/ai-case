import { analyzeConditions } from './analyzer';
import {
  buildRuleDiagnosis,
  buildRuleRecommendations,
  describeViolation,
  requiredDirection,
} from './recommendations';
import type { PlantLimits, Violation } from './types';

const samambaia: PlantLimits = {
  temperature: { min: 18, max: 28 },
  humidity: { min: 50, max: 80 },
  luminosity: 'INDIRECT',
};

const exampleViolations = analyzeConditions(samambaia, {
  temperature: 32,
  humidity: 35,
  luminosity: 'DIRECT',
}).violations;

describe('requiredDirection', () => {
  it('pede para diminuir quando o valor está acima do máximo', () => {
    expect(requiredDirection(exampleViolations[0])).toBe('DECREASE');
  });

  it('pede para aumentar quando o valor está abaixo do mínimo', () => {
    expect(requiredDirection(exampleViolations[1])).toBe('INCREASE');
  });

  it('pede menos luz quando há luz demais e mais luz quando falta', () => {
    const tooLittleLight: Violation = { ...exampleViolations[2], actual: 'LOW' } as Violation;

    expect(requiredDirection(exampleViolations[2])).toBe('DECREASE');
    expect(requiredDirection(tooLittleLight)).toBe('INCREASE');
  });
});

describe('describeViolation', () => {
  it('cita o desvio, o limite e o valor lido', () => {
    expect(describeViolation(exampleViolations[0])).toBe(
      'Temperatura 4 °C acima do máximo de 28 °C (lido: 32 °C).',
    );
    expect(describeViolation(exampleViolations[1])).toBe(
      'Umidade 15 pontos abaixo do mínimo de 50% (lido: 35%).',
    );
    expect(describeViolation(exampleViolations[2])).toBe(
      'Luminosidade direta; a espécie precisa de luz indireta.',
    );
  });

  it('formata decimais com vírgula', () => {
    const [violation] = analyzeConditions(samambaia, {
      temperature: 28.5,
      humidity: 60,
      luminosity: 'INDIRECT',
    }).violations;

    expect(describeViolation(violation)).toBe(
      'Temperatura 0,5 °C acima do máximo de 28 °C (lido: 28,5 °C).',
    );
  });
});

describe('buildRuleRecommendations', () => {
  it('gera uma recomendação por violação, com direção e prioridade coerentes', () => {
    const recommendations = buildRuleRecommendations(exampleViolations);

    expect(
      recommendations.map(({ parameter, direction, priority }) => [parameter, direction, priority]),
    ).toEqual([
      ['TEMPERATURE', 'DECREASE', 'HIGH'],
      ['HUMIDITY', 'INCREASE', 'MEDIUM'],
      ['LUMINOSITY', 'DECREASE', 'MEDIUM'],
    ]);
    expect(recommendations[0].reason).toBe(describeViolation(exampleViolations[0]));
  });

  it('não gera recomendações sem violações', () => {
    expect(buildRuleRecommendations([])).toEqual([]);
  });
});

describe('buildRuleDiagnosis', () => {
  it('resume as violações', () => {
    expect(buildRuleDiagnosis(exampleViolations)).toBe(
      'Condições ambientais inadequadas: temperatura acima do máximo, umidade abaixo do mínimo e luminosidade inadequada.',
    );
  });

  it('indica condições adequadas quando não há violações', () => {
    expect(buildRuleDiagnosis([])).toBe('Condições ambientais adequadas para a planta.');
  });
});
