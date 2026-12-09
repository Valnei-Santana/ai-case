import type { RecommendationContext } from './types';

// Texto digitado pelo usuário: quebras de linha e espaços repetidos são normalizados para
// não imitar a estrutura de um prompt.
function normalize(text: string): string {
  return text.replace(/\s+/g, ' ').trim();
}

export function buildPayload(context: RecommendationContext) {
  return {
    userProvidedPlant: {
      name: normalize(context.plant.name),
      species: normalize(context.plant.species),
    },
    idealParameters: context.expected,
    reading: context.reading,
    violations: context.violations,
  };
}
