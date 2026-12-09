import { luminositySeverity, numericSeverity } from './severity';

describe('numericSeverity', () => {
  it.each([
    [0.1, 'LOW'],
    [1.99, 'LOW'],
    [2, 'MEDIUM'],
    [3.99, 'MEDIUM'],
    [4, 'HIGH'],
    [10, 'HIGH'],
  ])('temperatura: desvio de %s °C é %s', (deviation, expected) => {
    expect(numericSeverity('TEMPERATURE', deviation)).toBe(expected);
  });

  it.each([
    [1, 'LOW'],
    [9.99, 'LOW'],
    [10, 'MEDIUM'],
    [19.99, 'MEDIUM'],
    [20, 'HIGH'],
    [50, 'HIGH'],
  ])('umidade: desvio de %s p.p. é %s', (deviation, expected) => {
    expect(numericSeverity('HUMIDITY', deviation)).toBe(expected);
  });
});

describe('luminositySeverity', () => {
  it.each([
    ['INDIRECT', 'DIRECT', 'MEDIUM'],
    ['INDIRECT', 'LOW', 'MEDIUM'],
    ['DIRECT', 'INDIRECT', 'MEDIUM'],
    ['LOW', 'DIRECT', 'HIGH'],
    ['DIRECT', 'LOW', 'HIGH'],
  ] as const)('esperado %s, lido %s: %s', (expected, actual, severity) => {
    expect(luminositySeverity(expected, actual)).toBe(severity);
  });
});
