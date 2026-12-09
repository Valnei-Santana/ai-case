import { useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { useAnalyses } from '../api/analyses';
import { ApiError, errorMessage } from '../api/client';
import { useDeletePlant, usePlant } from '../api/plants';
import { AnalysisResult } from '../components/AnalysisResult';
import { ConditionsTable } from '../components/ConditionsTable';
import { Notice } from '../components/Notice';
import { PlantForm } from '../components/PlantForm';
import { PlantViewer } from '../components/PlantViewer';
import {
  formatDateTime,
  plantHealth,
  problemsSummary,
  readingSummary,
  situationLabel,
} from '../lib/format';
import '../styles/analysis.css';
import '../styles/plants.css';
import '../styles/plant-detail.css';

const PAGE_SIZE = 8;

export function PlantDetailPage() {
  const params = useParams();
  const plantId = Number(params.id);
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const plant = usePlant(plantId);
  const removePlant = useDeletePlant();
  const [page, setPage] = useState(1);
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const history = useAnalyses({ plantId, page, limit: PAGE_SIZE });

  const editing = searchParams.get('editar') === '1';
  const items = history.data?.items ?? [];
  const total = history.data?.total ?? 0;
  const totalPages = history.data?.totalPages ?? 0;
  const lastReading = useAnalyses({ plantId, page: 1, limit: 1 }).data?.items[0];
  const selected = items.find((item) => item.id === selectedId) ?? items[0];

  function setEditing(value: boolean) {
    setSearchParams(value ? { editar: '1' } : {}, { replace: true });
  }

  function changePage(next: number) {
    setPage(next);
    setSelectedId(null);
  }

  if (!Number.isInteger(plantId) || plantId <= 0 || (plant.error instanceof ApiError && plant.error.status === 404)) {
    return (
      <section className="panel empty-state">
        <h1 className="panel__title">Planta não encontrada.</h1>
        <p>
          Ela pode ter sido excluída. <Link to="/plantas">Voltar para as plantas</Link>
        </p>
      </section>
    );
  }

  if (plant.isLoading) return <p className="panel empty-state">Carregando planta…</p>;
  if (plant.isError || !plant.data) return <Notice tone="error">{errorMessage(plant.error)}</Notice>;

  const current = plant.data;

  function handleDelete() {
    const confirmed = window.confirm(
      `Excluir ${current.name}? O histórico de análises desta planta será mantido.`,
    );
    if (!confirmed) return;
    removePlant.mutate(current.id, { onSuccess: () => navigate('/plantas') });
  }

  return (
    <>
      <Link to="/plantas" className="back-link mono">
        ← Plantas
      </Link>

      <section className="plant-detail">
        <div className="plant-detail__viewer">
          <PlantViewer health={plantHealth(lastReading)} />
        </div>

        <div className="plant-detail__info">
          <div>
            <h1 className="plant-detail__name">{current.name}</h1>
            <p className="plant-card__species">{current.species}</p>
            <p className="mono muted plant-detail__status">
              {lastReading ? (
                <>
                  <span className={lastReading.status === 'OK' ? 'tone-ok' : 'severity--medium'}>
                    ● {situationLabel(lastReading)}
                  </span>{' '}
                  · última leitura {formatDateTime(lastReading.createdAt)}
                </>
              ) : (
                'Nenhuma leitura registrada'
              )}
            </p>
          </div>

          <div aria-live="polite">
            {message && <Notice tone="success">{message}</Notice>}
            {removePlant.isError && <Notice tone="error">{errorMessage(removePlant.error)}</Notice>}
          </div>

          {editing ? (
            <div className="panel">
              <PlantForm
                plant={current}
                onSaved={(saved) => {
                  setMessage(`${saved.name} atualizada.`);
                  setEditing(false);
                }}
                onCancel={() => setEditing(false)}
              />
            </div>
          ) : (
            <>
              <div className="plant-card__actions">
                <Link to={`/?plantId=${current.id}`} className="btn btn--primary">
                  Nova leitura →
                </Link>
                <button
                  type="button"
                  className="btn"
                  onClick={() => {
                    setMessage(null);
                    setEditing(true);
                  }}
                >
                  Editar
                </button>
                <button
                  type="button"
                  className="btn btn--danger"
                  onClick={handleDelete}
                  disabled={removePlant.isPending}
                >
                  Excluir
                </button>
              </div>
              <div className="panel">
                <ConditionsTable plant={current} last={lastReading} />
              </div>
            </>
          )}
        </div>
      </section>

      <section className="readings" aria-labelledby="readings-title">
        <h2 id="readings-title" className="readings__title">
          Histórico de leituras
        </h2>

        {history.isError && <Notice tone="error">{errorMessage(history.error)}</Notice>}
        {history.isSuccess && total === 0 && (
          <p className="panel empty-state">
            Nenhuma leitura ainda. <Link to={`/?plantId=${current.id}`}>Registre a primeira</Link>.
          </p>
        )}

        {total > 0 && (
          <div className="readings__layout">
            <div className="readings__list panel" aria-busy={history.isPlaceholderData}>
              <ul>
                {items.map((analysis) => (
                  <li key={analysis.id}>
                    <button
                      type="button"
                      className={analysis.id === selected?.id ? 'reading-item is-selected' : 'reading-item'}
                      aria-pressed={analysis.id === selected?.id}
                      onClick={() => setSelectedId(analysis.id)}
                    >
                      <span className="reading-item__top mono">
                        <span className="muted">{formatDateTime(analysis.createdAt)}</span>
                        <span className={analysis.status === 'OK' ? 'tone-ok' : 'severity--medium'}>
                          ● {situationLabel(analysis)}
                        </span>
                      </span>
                      <span className="reading-item__reading mono">{readingSummary(analysis)}</span>
                      <span className="reading-item__summary">{problemsSummary(analysis)}</span>
                    </button>
                  </li>
                ))}
              </ul>
              {totalPages > 1 && (
                <div className="readings__pager mono">
                  <button
                    type="button"
                    className="btn btn--small"
                    disabled={page <= 1}
                    onClick={() => changePage(page - 1)}
                  >
                    ←
                  </button>
                  <span>
                    {page} de {totalPages}
                  </span>
                  <button
                    type="button"
                    className="btn btn--small"
                    disabled={page >= totalPages}
                    onClick={() => changePage(page + 1)}
                  >
                    →
                  </button>
                </div>
              )}
            </div>

            {selected && (
              <div className="readings__detail">
                <p className="mono muted">{formatDateTime(selected.createdAt)}</p>
                <AnalysisResult analysis={selected} stacked />
              </div>
            )}
          </div>
        )}
      </section>
    </>
  );
}
