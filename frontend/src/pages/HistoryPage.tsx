import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useAnalyses } from '../api/analyses';
import { errorMessage } from '../api/client';
import { usePlants } from '../api/plants';
import type { Analysis, ProcessingStatus, Severity } from '../api/types';
import { AnalysisResult } from '../components/AnalysisResult';
import { Notice } from '../components/Notice';
import { PageHeader } from '../components/PageHeader';
import {
  LUMINOSITY_LABEL,
  PROCESSING_LABEL,
  SEVERITY_LABEL,
  SOURCE_LABEL,
  formatDateTime,
  formatNumber,
} from '../lib/format';
import '../styles/analysis.css';
import '../styles/history.css';

const PAGE_SIZE = 10;

const STATUS_TONE: Record<ProcessingStatus, string> = {
  COMPLETED: 'tone-ok',
  NOT_REQUIRED: 'tone-info',
  PARTIAL: 'severity--medium',
  FALLBACK: 'severity--high',
};

const SEVERITY_ORDER: Severity[] = ['HIGH', 'MEDIUM', 'LOW'];

function violationSummary(analysis: Analysis): string {
  if (analysis.violations.length === 0) return '—';
  const worst = SEVERITY_ORDER.find((severity) =>
    analysis.violations.some((violation) => violation.severity === severity),
  );
  return `${analysis.violations.length} · ${worst ? SEVERITY_LABEL[worst].toLowerCase() : ''}`;
}

function readingSummary(analysis: Analysis): string {
  const { temperature, humidity, luminosity } = analysis.environment;
  return `${formatNumber(temperature)} °C · ${formatNumber(humidity)}% · ${LUMINOSITY_LABEL[luminosity]}`;
}

export function HistoryPage() {
  const plants = usePlants();
  const [plantId, setPlantId] = useState<number | undefined>(undefined);
  const [page, setPage] = useState(1);
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const history = useAnalyses({ plantId, page, limit: PAGE_SIZE });

  const items = history.data?.items ?? [];
  const total = history.data?.total ?? 0;
  const totalPages = history.data?.totalPages ?? 0;
  const selected = items.find((item) => item.id === selectedId) ?? items[0];
  const firstItem = total === 0 ? 0 : (page - 1) * PAGE_SIZE + 1;
  const lastItem = Math.min(page * PAGE_SIZE, total);

  function changePlant(value: string) {
    setPlantId(value ? Number(value) : undefined);
    setPage(1);
    setSelectedId(null);
  }

  function changePage(next: number) {
    setPage(next);
    setSelectedId(null);
  }

  return (
    <>
      <div className="history-header">
        <PageHeader kicker="Histórico" title="Tudo o que foi analisado." />
        <div className="field history-filter">
          <label htmlFor="history-plant" className="field__label">
            Planta
          </label>
          <select
            id="history-plant"
            className="input"
            value={plantId ?? ''}
            onChange={(event) => changePlant(event.target.value)}
          >
            <option value="">Todas</option>
            {(plants.data ?? []).map((plant) => (
              <option key={plant.id} value={plant.id}>
                {plant.name}
              </option>
            ))}
          </select>
        </div>
      </div>

      {history.isError && <Notice tone="error">{errorMessage(history.error)}</Notice>}
      {history.isLoading && <p className="panel empty-state">Carregando histórico…</p>}
      {history.isSuccess && total === 0 && (
        <p className="panel empty-state">
          Nenhuma análise encontrada. <Link to="/">Registre uma leitura</Link> para começar.
        </p>
      )}

      {total > 0 && (
        <div className="history-layout">
          <section
            className="history-table panel"
            aria-label="Lista de análises"
            aria-busy={history.isPlaceholderData}
          >
            <div className="history-table__scroll">
              <table>
                <thead>
                  <tr>
                    <th scope="col">Data</th>
                    <th scope="col">Planta</th>
                    <th scope="col">Leitura</th>
                    <th scope="col">Violações</th>
                    <th scope="col">Origem</th>
                    <th scope="col">Status</th>
                    <th scope="col">
                      <span className="sr-only">Ações</span>
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {items.map((analysis) => (
                    <tr
                      key={analysis.id}
                      className={analysis.id === selected?.id ? 'is-selected' : undefined}
                    >
                      <td className="mono muted nowrap">{formatDateTime(analysis.createdAt)}</td>
                      <td className="strong">{analysis.plant.name}</td>
                      <td className="mono nowrap">{readingSummary(analysis)}</td>
                      <td className="mono">{violationSummary(analysis)}</td>
                      <td className="muted">{SOURCE_LABEL[analysis.processing.source]}</td>
                      <td className={`mono nowrap status-cell ${STATUS_TONE[analysis.processing.status]}`}>
                        ● {PROCESSING_LABEL[analysis.processing.status]}
                      </td>
                      <td className="actions-cell">
                        <button
                          type="button"
                          className="btn btn--small"
                          aria-label={`Abrir análise de ${formatDateTime(analysis.createdAt)}`}
                          aria-pressed={analysis.id === selected?.id}
                          onClick={() => setSelectedId(analysis.id)}
                        >
                          Abrir →
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="history-table__footer mono">
              <span>
                {firstItem}–{lastItem} de {total} análises
              </span>
              <div className="form__actions">
                <button
                  type="button"
                  className="btn btn--small"
                  disabled={page <= 1}
                  onClick={() => changePage(page - 1)}
                >
                  ← Anterior
                </button>
                <button
                  type="button"
                  className="btn btn--small"
                  disabled={page >= totalPages}
                  onClick={() => changePage(page + 1)}
                >
                  Próxima →
                </button>
              </div>
            </div>
          </section>

          {selected && (
            <aside className="history-detail" aria-labelledby="history-detail-title">
              <div className="panel history-detail__head">
                <p className="mono muted">
                  {formatDateTime(selected.createdAt)}
                  {selected.plant.id === null && ' · planta excluída'}
                </p>
                <h2 id="history-detail-title" className="panel__title">
                  {selected.plant.name}
                </h2>
                <p className="muted history-detail__species">{selected.plant.species}</p>
                <dl className="history-detail__reading mono">
                  <div>
                    <dt>Leitura</dt>
                    <dd>{readingSummary(selected)}</dd>
                  </div>
                  <div>
                    <dt>Ideal</dt>
                    <dd>
                      {formatNumber(selected.expected.temperature.min)}–
                      {formatNumber(selected.expected.temperature.max)} °C ·{' '}
                      {formatNumber(selected.expected.humidity.min)}–
                      {formatNumber(selected.expected.humidity.max)}% ·{' '}
                      {LUMINOSITY_LABEL[selected.expected.luminosity]}
                    </dd>
                  </div>
                </dl>
              </div>
              <AnalysisResult analysis={selected} stacked />
            </aside>
          )}
        </div>
      )}
    </>
  );
}
