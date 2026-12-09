import { type PlantInput, plantInputSchema } from './plants.schemas';

const valid: PlantInput = {
  name: 'Samambaia',
  species: 'Nephrolepis exaltata',
  parameters: {
    temperature: { min: 18, max: 28 },
    humidity: { min: 50, max: 80 },
    luminosity: 'INDIRECT',
  },
};

function withParameters(parameters: Partial<PlantInput['parameters']>) {
  return { ...valid, parameters: { ...valid.parameters, ...parameters } };
}

function errorFields(input: unknown): string[] {
  const result = plantInputSchema.safeParse(input);
  return result.success ? [] : result.error.issues.map((issue) => issue.path.join('.'));
}

describe('plantInputSchema', () => {
  it('aceita o exemplo do enunciado', () => {
    expect(plantInputSchema.safeParse(valid).success).toBe(true);
  });

  it('remove espaços extras de nome e espécie', () => {
    const result = plantInputSchema.parse({ ...valid, name: '  Samambaia  ' });

    expect(result.name).toBe('Samambaia');
  });

  it('rejeita nome vazio ou só com espaços', () => {
    expect(errorFields({ ...valid, name: '   ' })).toEqual(['name']);
  });

  it('rejeita mínimo maior ou igual ao máximo', () => {
    expect(errorFields(withParameters({ temperature: { min: 28, max: 18 } }))).toEqual([
      'parameters.temperature.min',
    ]);
    expect(errorFields(withParameters({ humidity: { min: 60, max: 60 } }))).toEqual([
      'parameters.humidity.min',
    ]);
  });

  it('aceita os limites físicos exatos', () => {
    const input = withParameters({
      temperature: { min: -20, max: 60 },
      humidity: { min: 0, max: 100 },
    });

    expect(plantInputSchema.safeParse(input).success).toBe(true);
  });

  it('rejeita valores fora dos limites físicos', () => {
    expect(errorFields(withParameters({ temperature: { min: -21, max: 28 } }))).toEqual([
      'parameters.temperature.min',
    ]);
    expect(errorFields(withParameters({ humidity: { min: 50, max: 101 } }))).toEqual([
      'parameters.humidity.max',
    ]);
  });

  it('rejeita números enviados como texto', () => {
    const input = withParameters({ temperature: { min: '18', max: 28 } as never });

    expect(errorFields(input)).toEqual(['parameters.temperature.min']);
  });

  it('rejeita luminosidade desconhecida', () => {
    expect(errorFields(withParameters({ luminosity: 'SOL' as never }))).toEqual([
      'parameters.luminosity',
    ]);
  });

  it('rejeita campos obrigatórios ausentes', () => {
    expect(errorFields({})).toEqual(expect.arrayContaining(['name', 'species', 'parameters']));
  });
});
