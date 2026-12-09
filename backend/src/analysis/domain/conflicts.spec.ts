import { analyzeConditions } from './analyzer';
import { attachCautions, findCautions } from './conflicts';
import { buildRuleRecommendations } from './recommendations';
import type { EnvironmentReading, PlantLimits } from './types';

const samambaia: PlantLimits = {
  temperature: { min: 18, max: 28 },
  humidity: { min: 50, max: 80 },
  luminosity: 'INDIRECT',
};

function violationsFor(reading: EnvironmentReading) {
  return analyzeConditions(samambaia, reading).violations;
}

describe('findCautions', () => {
  it('alerta a recomendação de luz quando também falta umidade', () => {
    const cautions = findCautions(
      violationsFor({ temperature: 22, humidity: 35, luminosity: 'LOW' }),
    );

    expect([...cautions.keys()]).toEqual(['LUMINOSITY']);
    expect(cautions.get('LUMINOSITY')?.[0]).toContain('acompanhe a umidade');
  });

  it('junta os alertas quando a luz atrapalha dois parâmetros', () => {
    const cautions = findCautions(
      violationsFor({ temperature: 32, humidity: 35, luminosity: 'LOW' }),
    );

    expect(cautions.get('LUMINOSITY')).toHaveLength(2);
  });

  it('alerta o aquecimento quando falta umidade', () => {
    const cautions = findCautions(
      violationsFor({ temperature: 12, humidity: 35, luminosity: 'INDIRECT' }),
    );

    expect(cautions.get('TEMPERATURE')?.[0]).toContain('resseca o ar');
  });

  it('não alerta quando as correções não se atrapalham', () => {
    expect(
      findCautions(violationsFor({ temperature: 32, humidity: 35, luminosity: 'DIRECT' })).size,
    ).toBe(0);
    expect(
      findCautions(violationsFor({ temperature: 22, humidity: 60, luminosity: 'LOW' })).size,
    ).toBe(0);
    expect(findCautions([]).size).toBe(0);
  });
});

describe('attachCautions', () => {
  it('adiciona o alerta só na recomendação que causa o efeito colateral', () => {
    const violations = violationsFor({ temperature: 22, humidity: 35, luminosity: 'LOW' });
    const result = attachCautions(buildRuleRecommendations(violations), violations);

    expect(result.find((item) => item.parameter === 'LUMINOSITY')?.caution).toBeDefined();
    expect(result.find((item) => item.parameter === 'HUMIDITY')?.caution).toBeUndefined();
  });
});
