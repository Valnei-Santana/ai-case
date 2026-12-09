import { analyzeConditions } from './analyzer';
import { adaptPreviousRecommendations, reviewRecommendations } from './consistency';
import type { PlantLimits, RecommendationDraft } from './types';

const samambaia: PlantLimits = {
  temperature: { min: 18, max: 28 },
  humidity: { min: 50, max: 80 },
  luminosity: 'INDIRECT',
};

function draft(changes: Partial<RecommendationDraft>): RecommendationDraft {
  return {
    parameter: 'TEMPERATURE',
    direction: 'INCREASE',
    action: 'Levar a planta para um local mais quente.',
    reason: 'Temperatura abaixo do mínimo.',
    priority: 'LOW',
    ...changes,
  };
}

describe('reviewRecommendations', () => {
  // Cenário especial do enunciado: 15 °C (abaixo do mínimo) e o LLM sugere reduzir.
  const coldViolations = analyzeConditions(samambaia, {
    temperature: 15,
    humidity: 65,
    luminosity: 'INDIRECT',
  }).violations;

  it('descarta a recomendação que contradiz a violação (cenário especial dos 15 °C)', () => {
    const wrong = draft({ direction: 'DECREASE', action: 'Reduzir a temperatura do ambiente.' });

    const result = reviewRecommendations(coldViolations, [wrong]);

    expect(result.accepted).toEqual([]);
    expect(result.discarded).toEqual([
      {
        recommendation: wrong,
        reason: 'Contradiz o diagnóstico: a temperatura está abaixo do mínimo; é preciso aumentar.',
      },
    ]);
    expect(result.uncovered).toEqual(coldViolations);
  });

  it('aceita a recomendação coerente com justificativa e prioridade calculadas pelo backend', () => {
    const suggestion = draft({ priority: 'LOW', reason: 'Temperatura 9 °C abaixo do mínimo.' });

    const result = reviewRecommendations(coldViolations, [suggestion]);

    expect(result.accepted).toEqual([
      {
        ...suggestion,
        reason: 'Temperatura 3 °C abaixo do mínimo de 18 °C (lido: 15 °C).',
        priority: 'MEDIUM',
      },
    ]);
    expect(result.discarded).toEqual([]);
    expect(result.uncovered).toEqual([]);
  });

  it('descarta recomendações para parâmetros sem violação', () => {
    const humidity = draft({ parameter: 'HUMIDITY', direction: 'INCREASE' });

    const result = reviewRecommendations(coldViolations, [draft({}), humidity]);

    expect(result.accepted).toHaveLength(1);
    expect(result.discarded).toEqual([
      { recommendation: humidity, reason: 'Não há violação de umidade nesta leitura.' },
    ]);
  });

  it('valida a direção da luminosidade', () => {
    const violations = analyzeConditions(samambaia, {
      temperature: 22,
      humidity: 65,
      luminosity: 'DIRECT',
    }).violations;
    const moreLight = draft({ parameter: 'LUMINOSITY', direction: 'INCREASE' });
    const lessLight = draft({ parameter: 'LUMINOSITY', direction: 'DECREASE' });

    const result = reviewRecommendations(violations, [moreLight, lessLight]);

    expect(result.accepted).toEqual([
      {
        ...lessLight,
        reason: 'Luminosidade direta; a espécie precisa de luz indireta.',
        priority: 'MEDIUM',
      },
    ]);
    expect(result.discarded[0].reason).toBe(
      'Contradiz o diagnóstico: a luminosidade está acima do ideal; é preciso diminuir.',
    );
  });

  it('aponta as violações que ficaram sem recomendação aceita', () => {
    const violations = analyzeConditions(samambaia, {
      temperature: 32,
      humidity: 35,
      luminosity: 'INDIRECT',
    }).violations;

    const result = reviewRecommendations(violations, [draft({ direction: 'DECREASE' })]);

    expect(result.uncovered.map((violation) => violation.parameter)).toEqual(['HUMIDITY']);
  });

  it('aceita sugestões sem justificativa nem prioridade', () => {
    const result = reviewRecommendations(coldViolations, [
      { parameter: 'TEMPERATURE', direction: 'INCREASE', action: 'Aquecer o ambiente.' },
    ]);

    expect(result.accepted[0]).toMatchObject({
      priority: 'MEDIUM',
      reason: expect.stringContaining('3 °C'),
    });
  });
});

describe('adaptPreviousRecommendations', () => {
  const violations = analyzeConditions(samambaia, {
    temperature: 33,
    humidity: 65,
    luminosity: 'INDIRECT',
  }).violations;

  it('reaproveita a ação e recalcula justificativa e prioridade com os valores atuais', () => {
    const result = adaptPreviousRecommendations(
      [{ parameter: 'TEMPERATURE', direction: 'DECREASE', action: 'Mover para a sombra.' }],
      violations,
    );

    expect(result.accepted).toEqual([
      {
        parameter: 'TEMPERATURE',
        direction: 'DECREASE',
        action: 'Mover para a sombra.',
        reason: 'Temperatura 5 °C acima do máximo de 28 °C (lido: 33 °C).',
        priority: 'HIGH',
      },
    ]);
  });

  it('ignora recomendações de parâmetros que não estão violados agora', () => {
    const result = adaptPreviousRecommendations(
      [{ parameter: 'HUMIDITY', direction: 'INCREASE', action: 'Borrifar água.' }],
      violations,
    );

    expect(result.accepted).toEqual([]);
    expect(result.uncovered).toEqual(violations);
  });
});
