import type { Analysis, Luminosity, Range, Violation } from '../api/types';
import {
  DIRECTION_SYMBOL,
  PARAMETER_LABEL,
  PROCESSING_LABEL,
  SEVERITY_LABEL,
  SOURCE_LABEL,
  formatNumber,
} from '../lib/format';
import { LuminosityScale } from './LuminosityScale';
import { Notice } from './Notice';
import { RangeGauge } from './RangeGauge';

const SCALES: Record<'TEMPERATURE' | 'HUMIDITY', Range> = {
  TEMPERATURE: { min: 0, max: 40 },
  HUMIDITY: { min: 0, max: 100 },
};

const CONDITION_TITLE: Record<Violation['condition'], string> = {
  ABOVE_MAX: 'acima do máximo',
  BELOW_MIN: 'abaixo do mínimo',
  MISMATCH: 'inadequada',
};

function ViolationItem({ violation }: { violation: Violation }) {
  const title = `${PARAMETER_LABEL[violation.parameter]} ${CONDITION_TITLE[violation.condition]}`;
  const severity = (
    <span className={`severity severity--${violation.severity.toLowerCase()}`}>
      {SEVERITY_LABEL[violation.severity]}
    </span>
  );

  if (violation.parameter === 'LUMINOSITY') {
    return (
      <li className="violation">
        <div className="violation__head">
          <span>{title}</span>
          {severity}
        </div>
        <LuminosityScale
          ideal={violation.expected as Luminosity}
          actual={violation.actual as Luminosity}
        />
      </li>
    );
  }

  const unit = violation.parameter === 'TEMPERATURE' ? ' °C' : '%';
  const deltaUnit = violation.parameter === 'TEMPERATURE' ? ' °C' : ' p.p.';
  const expected = violation.expected as Range;
  const actual = violation.actual as number;
  const sign = violation.condition === 'ABOVE_MAX' ? '+' : '−';

  return (
    <li className="violation">
      <div className="violation__head">
        <span>{title}</span>
        {severity}
      </div>
      <RangeGauge
        scale={SCALES[violation.parameter]}
        ideal={expected}
        value={actual}
        severity={violation.severity}
      />
      <div className="violation__detail mono">
        <span>
          lido {formatNumber(actual)}
          {unit} · ideal {formatNumber(expected.min)}–{formatNumber(expected.max)}
          {unit}
        </span>
        <span className={`severity severity--${violation.severity.toLowerCase()}`}>
          {sign}
          {formatNumber(violation.deviation ?? 0)}
          {deltaUnit}
        </span>
      </div>
    </li>
  );
}

function ProcessingNotice({ analysis }: { analysis: Analysis }) {
  const { status, source } = analysis.processing;

  if (status === 'NOT_REQUIRED') {
    return (
      <Notice tone="success">
        Tudo dentro dos limites ideais da planta. Nenhum cuidado extra é necessário agora.
      </Notice>
    );
  }
  if (status === 'FALLBACK') {
    return (
      <p className="prescription__note">
        {source === 'SIMILAR_CASE'
          ? 'Recomendações baseadas em um caso parecido já analisado.'
          : 'Recomendações padrão para cada problema encontrado.'}
      </p>
    );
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
        {analysis.violations.length === 0 ? (
          <p className="muted">Nenhum problema encontrado.</p>
        ) : (
          <ul className="violation-list">
            {analysis.violations.map((violation) => (
              <ViolationItem key={violation.parameter} violation={violation} />
            ))}
          </ul>
        )}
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
