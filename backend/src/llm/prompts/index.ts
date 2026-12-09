import type { PromptTemplate } from './types';
import { promptV1 } from './v1';
import { promptV2 } from './v2';

const PROMPTS: Record<string, PromptTemplate> = {
  [promptV1.version]: promptV1,
  [promptV2.version]: promptV2,
};

export function getPrompt(version: string): PromptTemplate {
  const prompt = PROMPTS[version];
  if (!prompt) {
    const available = Object.keys(PROMPTS).join(', ');
    throw new Error(`PROMPT_VERSION "${version}" não existe. Disponíveis: ${available}`);
  }
  return prompt;
}

export type { PromptTemplate, RecommendationContext } from './types';
