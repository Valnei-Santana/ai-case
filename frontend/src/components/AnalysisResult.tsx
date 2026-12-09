import type { Analysis, Luminosity, Parameter, Violation } from '../api/types';
import {
  DIRECTION_SYMBOL,
  LUMINOSITY_OPTIONS,
  PARAMETER_LABEL,
  PROCESSING_LABEL,
  SEVERITY_LABEL,
  SOURCE_LABEL,
  formatNumber,
} from '../lib/format';
import { Notice } from './Notice';

const PARAMETERS: Parameter[] = ['TEMPERATURE', 'HUMIDITY', 'LUMINOSITY'];
const LUMINOSITY_LEVEL: Record<Luminosity, number> = { LOW: 0, INDIRECT: 1, DIRECT: 2 };

function luminosityName(value: Luminosity): string {
  return LUMINOSITY_OPTIONS.find((option) => option.value === value)?.label ?? value;
}

function differenceText(violation: Violation): string {
  if (violation.parameter === 'LUMINOSITY') {
    const more =
      LUMINOSITY_LEVEL[violation.actual as Luminosity] >
      LUMINOSITY_LEVEL[violation.expected as Luminosity];
    return more ? 'Mais luz do que a planta precisa' : 'Menos luz do que a planta precisa';
  }
  const amount =
    violation.parameter === 'TEMPERATURE'
      ? `${formatNumber(violation.deviation ?? 0)} °C`
      : `${formatNumber(violation.deviation ?? 0)} pontos`;
  return violation.condition === 'ABOVE_MAX'
    ? `${amount} acima do máximo`
    : `${amount} abaixo do mínimo`;
}

function ParameterCheck({ parameter, analysis }: { parameter: Parameter; analysis: Analysis }) {
  const violation = analysis.violations.find((item) => item.parameter === parameter);
  const { expected, environment } = analysis;

  let ideal: string;
  let read: string;
  if (parameter === 'TEMPERATURE') {
    ideal = `${formatNumber(expected.temperature.min)} a ${formatNumber(expected.temperature.max)} °C`;
    read = `${formatNumber(environment.temperature)} °C`;
  } else if (parameter === 'HUMIDITY') {
    ideal = `${formatNumber(expected.humidity.min)} a ${formatNumber(expected.humidity.max)}%`;
    read = `${formatNumber(environment.humidity)}%`;
  } else {
    ideal = luminosityName(expected.luminosity);
    read = luminosityName(environment.luminosity);
  }

  const tone = violation ? `severity--${violation.severity.toLowerCase()}` : 'tone-ok';

  return (
    <li className="check">
      <div className="check__head">
        <span className="check__name">{PARAMETER_LABEL[parameter]}</span>
        <span className={`severity ${tone}`}>
          {violation ? SEVERITY_LABEL[violation.severity] : '✓ OK'}
        </span>
      </div>
      <dl className="check__values">
        <div>
          <dt>Ideal</dt>
          <dd>{ideal}</dd>
        </div>
        <div>
          <dt>Lido</dt>
          <dd className={tone}>{read}</dd>
        </div>
      </dl>
      <p className={violation ? `check__note ${tone}` : 'check__note muted'}>
        {violation ? differenceText(violation) : 'Dentro do ideal'}
      </p>
    </li>
  );
}

function ProcessingNotice({ analysis }: { analysis: Analysis }) {
  const { status } = analysis.processing;

  if (status === 'NOT_REQUIRED') {
    return (
      <Notice tone="success">
        Tudo dentro dos limites ideais da planta. Nenhum cuidado extra é necessário agora.
      </Notice>
    );
  }
  if (status === 'FALLBACK') {
    return <p className="prescription__note">Recomendações padrão para cada problema encontrado.</p>;
  }
  return null;
}

function TechnicalDetails({ analysis }: { analysis: Analysis }) {
  const { processing, discardedRecommendations } = analysis;
  if (processing.status === 'NOT_REQUIRED') return null;

  const rows = [
    ['Processamento', PROCESSING_LABEL[processing.status]],
    ['Origem das recomendações', SOURCE_LABEL[processing.source]],
    [
      'Resposta da IA',
      processing.cachedFrom !== null
        ? 'Reaproveitada de uma análise idêntica (sem nova chamada)'
        : null,
    ],
    [
      'Modelo',
      processing.provider
        ? `${processing.provider}${processing.model ? ` (${processing.model})` : ''}`
        : null,
    ],
    ['Versão do prompt', processing.promptVersion],
    [
      'Tempo de resposta',
      processing.latencyMs !== null ? `${formatNumber(processing.latencyMs / 1000)} s` : null,
    ],
    [
      'Tokens (entrada / saída)',
      processing.inputTokens !== null
        ? `${processing.inputTokens} / ${processing.outputTokens ?? 0}`
        : null,
    ],
    ['Tentativas', processing.attempts !== null ? String(processing.attempts) : null],
    ['Falha da IA', processing.error],
  ].filter((row): row is [string, string] => Boolean(row[1]));

  return (
    <details className="tech-details">
      <summary className="mono">Detalhes técnicos</summary>
      <dl className="tech-details__list mono">
        {rows.map(([label, value]) => (
          <div key={label}>
            <dt>{label}</dt>
            <dd>{value}</dd>
          </div>
        ))}
      </dl>
      {discardedRecommendations.length > 0 && (
        <div className="tech-details__discarded">
          <p className="tech-details__subtitle mono">Sugestões da IA descartadas pela validação</p>
          {discardedRecommendations.map((discarded, index) => (
            <div key={`discarded-${index}`} className="rx-item rx-item--discarded">
              <span className="rx-item__number mono" aria-hidden="true">
                ✕
              </span>
              <div className="rx-item__body">
                <p className="rx-item__action">
                  <s>{discarded.action}</s>
                </p>
                <p className="rx-item__reason mono">{discarded.discardReason}</p>
              </div>
            </div>
          ))}
        </div>
      )}
    </details>
  );
}

interface AnalysisResultProps {
  analysis: Analysis;
  stacked?: boolean;
}

export function AnalysisResult({ analysis, stacked = false }: AnalysisResultProps) {
  return (
    <div className={stacked ? 'analysis-result analysis-result--stacked' : 'analysis-result'}>
      <section className="panel diagnosis" aria-labelledby={`diagnosis-${analysis.id}`}>
        <h2 id={`diagnosis-${analysis.id}`} className="panel__title">
          Diagnóstico
        </h2>
        <p className="panel__hint">Leitura comparada com os limites ideais da planta.</p>
        <ul className="check-list">
          {PARAMETERS.map((parameter) => (
            <ParameterCheck key={parameter} parameter={parameter} analysis={analysis} />
          ))}
        </ul>
      </section>

      <section className="panel prescription" aria-labelledby={`prescription-${analysis.id}`}>
        <h2 id={`prescription-${analysis.id}`} className="panel__title">
          <span aria-hidden="true" className="rx">
            ℞
          </span>
          Prescrição de cuidados
        </h2>

        {analysis.diagnosis && analysis.violations.length > 0 && (
          <p className="prescription__diagnosis">{analysis.diagnosis}</p>
        )}
        <ProcessingNotice analysis={analysis} />

        {analysis.recommendations.length > 0 && (
          <ol className="rx-list">
            {analysis.recommendations.map((recommendation, index) => (
              <li key={`${recommendation.parameter}-${index}`} className="rx-item">
                <span className="rx-item__number mono" aria-hidden="true">
                  {String(index + 1).padStart(2, '0')}
                </span>
                <div className="rx-item__body">
                  <p className="rx-item__tags mono">
                    <span className={`severity severity--${recommendation.priority.toLowerCase()}`}>
                      Prioridade {SEVERITY_LABEL[recommendation.priority].toLowerCase()}
                    </span>
                    {recommendation.parameter && recommendation.direction && (
                      <span className="muted">
                        {DIRECTION_SYMBOL[recommendation.direction]}{' '}
                        {PARAMETER_LABEL[recommendation.parameter].toLowerCase()}
                      </span>
                    )}
                  </p>
                  <p className="rx-item__action">{recommendation.action}</p>
                  <p className="rx-item__reason mono">{recommendation.reason}</p>
                  {recommendation.caution && (
                    <p className="rx-item__caution">
                      <span aria-hidden="true">⚠ </span>
                      {recommendation.caution}
                    </p>
                  )}
                </div>
              </li>
            ))}
          </ol>
        )}

        <TechnicalDetails analysis={analysis} />
      </section>
    </div>
  );
}
