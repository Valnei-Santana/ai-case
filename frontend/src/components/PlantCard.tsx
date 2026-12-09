import { Link } from 'react-router-dom';
import { useAnalyses } from '../api/analyses';
import type { Analysis, Parameter, Plant } from '../api/types';
import {
  LUMINOSITY_LABEL,
  formatDateTime,
  formatNumber,
  plantCode,
  plantHealth,
} from '../lib/format';
import { PlantViewer } from './PlantViewer';
import { RangeGauge } from './RangeGauge';

interface PlantCardProps {
  plant: Plant;
  onEdit: (plant: Plant) => void;
  onDelete: (plant: Plant) => void;
  deleting: boolean;
}

function severityOf(analysis: Analysis | undefined, parameter: Parameter) {
  return analysis?.violations.find((violation) => violation.parameter === parameter)?.severity ?? null;
}

function toneClass(analysis: Analysis | undefined, parameter: Parameter): string {
  if (!analysis) return 'muted';
  const severity = severityOf(analysis, parameter);
  return severity ? `severity--${severity.toLowerCase()}` : 'tone-ok';
}

export function PlantCard({ plant, onEdit, onDelete, deleting }: PlantCardProps) {
  const latest = useAnalyses({ plantId: plant.id, page: 1, limit: 1 });
  const last = latest.data?.items[0];
  const { temperature, humidity, luminosity } = plant.parameters;

  let status = <span className="muted">Sem leituras</span>;
  if (last) {
    status =
      last.status === 'OK' ? (
        <span className="tone-ok">● Estável</span>
      ) : (
        <span className="severity--medium">● Atenção</span>
      );
  }

  return (
    <article className="plant-card">
      <header className="plant-card__bar mono">
        <span>
          {plantCode(plant.id)}
          {last && ` · ${formatDateTime(last.createdAt)}`}
        </span>
        <span className="plant-card__status">{status}</span>
      </header>

      <div className="plant-card__viewer">
        <PlantViewer health={plantHealth(last)} />
      </div>

      <div className="plant-card__body">
        <div>
          <h2 className="plant-card__name">{plant.name}</h2>
          <p className="plant-card__species">{plant.species}</p>
        </div>

        <div className="plant-card__metric">
          <div className="plant-card__metric-row mono">
            <span className="muted">Temp.</span>
            <span>
              {last && (
                <span className={toneClass(last, 'TEMPERATURE')}>
                  {formatNumber(last.environment.temperature)} °C
                </span>
              )}
              <span className="muted">
                {last ? ' · ' : ''}ideal {formatNumber(temperature.min)}–{formatNumber(temperature.max)} °C
              </span>
            </span>
          </div>
          <RangeGauge
            scale={{ min: 0, max: 40 }}
            ideal={temperature}
            value={last?.environment.temperature}
            severity={severityOf(last, 'TEMPERATURE')}
          />
        </div>

        <div className="plant-card__metric">
          <div className="plant-card__metric-row mono">
            <span className="muted">Umidade</span>
            <span>
              {last && (
                <span className={toneClass(last, 'HUMIDITY')}>
                  {formatNumber(last.environment.humidity)}%
                </span>
              )}
              <span className="muted">
                {last ? ' · ' : ''}ideal {formatNumber(humidity.min)}–{formatNumber(humidity.max)}%
              </span>
            </span>
          </div>
          <RangeGauge
            scale={{ min: 0, max: 100 }}
            ideal={humidity}
            value={last?.environment.humidity}
            severity={severityOf(last, 'HUMIDITY')}
          />
        </div>

        <div className="plant-card__metric-row mono">
          <span className="muted">Luz</span>
          <span>
            {last && (
              <span className={toneClass(last, 'LUMINOSITY')}>
                {LUMINOSITY_LABEL[last.environment.luminosity]}
              </span>
            )}
            <span className="muted">
              {last ? ' · ' : ''}ideal {LUMINOSITY_LABEL[luminosity]}
            </span>
          </span>
        </div>

        <div className="plant-card__actions">
          <Link to={`/?plantId=${plant.id}`} className="btn btn--primary btn--grow">
            Nova leitura →
          </Link>
          <button
            type="button"
            className="btn btn--icon"
            aria-label={`Editar ${plant.name}`}
            onClick={() => onEdit(plant)}
          >
            <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
              <path d="M4 20h4L19 9l-4-4L4 16v4z" />
            </svg>
          </button>
          <button
            type="button"
            className="btn btn--icon btn--danger"
            aria-label={`Excluir ${plant.name}`}
            onClick={() => onDelete(plant)}
            disabled={deleting}
          >
            <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
              <path d="M4 7h16" />
              <path d="M9 7V4h6v3" />
              <path d="M6 7l1 13h10l1-13" />
            </svg>
          </button>
        </div>
      </div>
    </article>
  );
}
