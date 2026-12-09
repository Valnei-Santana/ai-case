import { Link } from 'react-router-dom';
import { useAnalyses } from '../api/analyses';
import type { Plant } from '../api/types';
import { formatDateTime, plantHealth, situationLabel } from '../lib/format';
import { ConditionsTable } from './ConditionsTable';
import { PlantViewer } from './PlantViewer';

interface PlantCardProps {
  plant: Plant;
  onDelete: (plant: Plant) => void;
  deleting: boolean;
}

export function PlantCard({ plant, onDelete, deleting }: PlantCardProps) {
  const latest = useAnalyses({ plantId: plant.id, page: 1, limit: 1 });
  const last = latest.data?.items[0];
  const detailPath = `/plantas/${plant.id}`;

  return (
    <article className="plant-card">
      <header className="plant-card__bar mono">
        <span>{last ? `Última leitura ${formatDateTime(last.createdAt)}` : 'Nenhuma leitura'}</span>
        {last && (
          <span className={last.status === 'OK' ? 'plant-card__status tone-ok' : 'plant-card__status severity--medium'}>
            ● {situationLabel(last)}
          </span>
        )}
      </header>

      <div className="plant-card__viewer">
        <PlantViewer health={plantHealth(last)} />
      </div>

      <div className="plant-card__body">
        <div>
          <h2 className="plant-card__name">
            <Link to={detailPath}>
              {plant.name} <span aria-hidden="true">→</span>
            </Link>
          </h2>
          <p className="plant-card__species">{plant.species}</p>
        </div>

        <ConditionsTable plant={plant} last={last} />

        <div className="plant-card__actions">
          <Link to={`/?plantId=${plant.id}`} className="btn btn--primary btn--grow">
            Nova leitura →
          </Link>
          <Link
            to={`${detailPath}?editar=1`}
            className="btn btn--icon"
            aria-label={`Editar ${plant.name}`}
          >
            <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
              <path d="M4 20h4L19 9l-4-4L4 16v4z" />
            </svg>
          </Link>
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
