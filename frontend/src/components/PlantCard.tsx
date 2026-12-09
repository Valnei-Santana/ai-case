import { Link } from 'react-router-dom';
import { useAnalyses } from '../api/analyses';
import type { Analysis, Parameter, Plant } from '../api/types';
import {
  LUMINOSITY_LABEL,
  formatDateTime,
  formatNumber,
  plantHealth,
} from '../lib/format';
import { PlantViewer } from './PlantViewer';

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

  let status = <span className="muted">—</span>;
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
        <span>{last ? `Última leitura ${formatDateTime(last.createdAt)}` : 'Nenhuma leitura'}</span>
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

        <table className="plant-card__table">
          <thead>
            <tr>
              <th scope="col">
                <span className="sr-only">Parâmetro</span>
              </th>
              <th scope="col">Ideal</th>
              <th scope="col">Última leitura</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <th scope="row">Temperatura</th>
              <td>
                {formatNumber(temperature.min)} a {formatNumber(temperature.max)} °C
              </td>
              <td className={toneClass(last, 'TEMPERATURE')}>
                {last ? `${formatNumber(last.environment.temperature)} °C` : '—'}
              </td>
            </tr>
            <tr>
              <th scope="row">Umidade</th>
              <td>
                {formatNumber(humidity.min)} a {formatNumber(humidity.max)}%
              </td>
              <td className={toneClass(last, 'HUMIDITY')}>
                {last ? `${formatNumber(last.environment.humidity)}%` : '—'}
              </td>
            </tr>
            <tr>
              <th scope="row">Luz</th>
              <td>{LUMINOSITY_LABEL[luminosity]}</td>
              <td className={toneClass(last, 'LUMINOSITY')}>
                {last ? LUMINOSITY_LABEL[last.environment.luminosity] : '—'}
              </td>
            </tr>
          </tbody>
        </table>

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
