import { buildRuleDiagnosis, buildRuleRecommendations } from '../analysis/domain/recommendations';
import type { Violation } from '../analysis/domain/types';
import type { LlmProvider, LlmRawResponse, LlmRequest } from './llm-provider';

// Provedor local e determinístico (LLM_PROVIDER=fake): permite rodar a aplicação sem chave de API.
export class FakeLlmProvider implements LlmProvider {
  readonly name = 'fake';
  readonly model = 'fake-rules-1';

  async generate({ user }: LlmRequest): Promise<LlmRawResponse> {
    const payload = JSON.parse(user.split('\n\n')[0]) as { violations: Violation[] };
    const response = {
      diagnosis: buildRuleDiagnosis(payload.violations),
      recommendations: buildRuleRecommendations(payload.violations).map(
        ({ parameter, direction, action }) => ({ parameter, direction, action }),
      ),
    };
    return { text: JSON.stringify(response) };
  }
}
