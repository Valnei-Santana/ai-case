import type { Analysis, Luminosity, Range, Violation } from '../api/types';
import {
  DIRECTION_SYMBOL,
  PARAMETER_LABEL,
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
  const { status, source, error } = analysis.processing;

  if (status === 'NOT_REQUIRED') {
    return (
      <Notice tone="success">
        Todas as condições estão dentro dos limites da planta. Nenhuma ação necessária.
      </Notice>
    );
  }
  if (status === 'FALLBACK') {
    const origin =
      source === 'SIMILAR_CASE'
        ? 'reaproveitada de um caso similar já validado'
        : 'gerada pelas regras do sistema';
    return (
      <Notice tone="warning">
        A IA não trouxe uma resposta válida, então a prescrição abaixo foi {origin}. O
        diagnóstico continua válido.
        {error && <span className="notice__detail mono">Motivo: {error}</span>}
      </Notice>
    );
  }
  if (status === 'PARTIAL') {
    return (
      <Notice tone="info">
        Parte das sugestões da IA foi descartada pela validação ou completada pelas regras do
        sistema.
      </Notice>
    );
  }
  return null;
}

interface AnalysisResultProps {
  analysis: Analysis;
  stacked?: boolean;
}

export function AnalysisResult({ analysis, stacked = false }: AnalysisResultProps) {
  const { processing } = analysis;
  const meta = [
    `origem: ${SOURCE_LABEL[processing.source]}`,
    processing.provider && `${processing.provider}${processing.model ? ` (${processing.model})` : ''}`,
    processing.promptVersion && `prompt ${processing.promptVersion}`,
    processing.latencyMs !== null && `${formatNumber(processing.latencyMs / 1000)} s`,
  ]
    .filter(Boolean)
    .join(' · ');

  return (
    <div className={stacked ? 'analysis-result analysis-result--stacked' : 'analysis-result'}>
      <section className="panel diagnosis" aria-labelledby={`diagnosis-${analysis.id}`}>
        <h2 id={`diagnosis-${analysis.id}`} className="panel__title">
          Diagnóstico
        </h2>
        <p className="panel__hint mono">Regras do backend · não depende da IA</p>
        {analysis.violations.length === 0 ? (
          <p className="muted">Nenhuma violação encontrada.</p>
        ) : (
          <ul className="violation-list">
            {analysis.violations.map((violation) => (
              <ViolationItem key={violation.parameter} violation={violation} />
            ))}
          </ul>
        )}
      </section>

      <section className="panel prescription" aria-labelledby={`prescription-${analysis.id}`}>
        <div className="prescription__head">
          <h2 id={`prescription-${analysis.id}`} className="panel__title">
            <span aria-hidden="true" className="rx">
              ℞
            </span>
            Prescrição de cuidados
          </h2>
          {processing.status !== 'NOT_REQUIRED' && <span className="panel__hint mono">{meta}</span>}
        </div>

        <ProcessingNotice analysis={analysis} />
        {analysis.diagnosis && analysis.violations.length > 0 && (
          <p className="prescription__diagnosis">{analysis.diagnosis}</p>
        )}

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

        {analysis.discardedRecommendations.map((discarded, index) => (
          <div key={`discarded-${index}`} className="rx-item rx-item--discarded">
            <span className="rx-item__number mono" aria-hidden="true">
              ✕
            </span>
            <div className="rx-item__body">
              <p className="rx-item__tags mono severity severity--high">
                Sugestão da IA descartada pela validação
              </p>
              <p className="rx-item__action">
                <s>{discarded.action}</s>
              </p>
              <p className="rx-item__reason mono">{discarded.discardReason}</p>
            </div>
          </div>
        ))}
      </section>
    </div>
  );
}
