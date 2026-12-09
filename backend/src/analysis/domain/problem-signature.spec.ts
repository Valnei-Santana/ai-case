import { buildProblemSignature } from './problem-signature';
import type { Violation } from './types';

const temperatureHigh: Violation = {
  parameter: 'TEMPERATURE',
  condition: 'ABOVE_MAX',
  expected: { min: 18, max: 28 },
  actual: 32,
  deviation: 4,
  severity: 'HIGH',
};

const humidityMedium: Violation = {
  parameter: 'HUMIDITY',
  condition: 'BELOW_MIN',
  expected: { min: 50, max: 80 },
  actual: 35,
  deviation: 15,
  severity: 'MEDIUM',
};

const tooMuchLight: Violation = {
  parameter: 'LUMINOSITY',
  condition: 'MISMATCH',
  expected: 'INDIRECT',
  actual: 'DIRECT',
  severity: 'MEDIUM',
};

describe('buildProblemSignature', () => {
  it('retorna NONE quando não há violações', () => {
    expect(buildProblemSignature([])).toBe('NONE');
  });

  it('usa uma ordem fixa de parâmetros, independentemente da ordem recebida', () => {
    const expected =
      'TEMPERATURE:ABOVE_MAX:HIGH|HUMIDITY:BELOW_MIN:MEDIUM|LUMINOSITY:INDIRECT>DIRECT:MEDIUM';

    expect(buildProblemSignature([tooMuchLight, humidityMedium, temperatureHigh])).toBe(expected);
    expect(buildProblemSignature([temperatureHigh, humidityMedium, tooMuchLight])).toBe(expected);
  });

  it('diferencia excesso e falta de luz', () => {
    const tooLittleLight: Violation = { ...tooMuchLight, actual: 'LOW' };

    expect(buildProblemSignature([tooMuchLight])).not.toBe(buildProblemSignature([tooLittleLight]));
  });

  it('não depende do valor exato lido, só do tipo e da severidade', () => {
    const slightlyHotter: Violation = { ...temperatureHigh, actual: 33, deviation: 5 };

    expect(buildProblemSignature([slightlyHotter])).toBe(buildProblemSignature([temperatureHigh]));
  });
});
