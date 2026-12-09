import { type FormEvent, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useCreateAnalysis } from '../api/analyses';
import { errorMessage, fieldErrors } from '../api/client';
import { usePlants } from '../api/plants';
import type { Analysis, Luminosity, Parameter } from '../api/types';
import { AnalysisResult } from '../components/AnalysisResult';
import { Field, inputProps } from '../components/Field';
import { Notice } from '../components/Notice';
import { PageHeader } from '../components/PageHeader';
import { PlantViewer } from '../components/PlantViewer';
import {
  LUMINOSITY_LABEL,
  LUMINOSITY_OPTIONS,
  formatNumber,
  plantHealth,
} from '../lib/format';
import { type Errors, HUMIDITY_LIMITS, TEMPERATURE_LIMITS, checkNumber } from '../lib/validation';
import '../styles/analysis.css';
import '../styles/plant-detail.css';

interface FormState {
  plantId: string;
  temperature: string;
  humidity: string;
  luminosity: Luminosity | '';
}

const FIELD_KEYS = {
  plantId: 'plantId',
  temperature: 'environment.temperature',
  humidity: 'environment.humidity',
  luminosity: 'environment.luminosity',
} as const;

function readoutClass(analysis: Analysis | undefined, parameter: Parameter): string {
  const violation = analysis?.violations.find((item) => item.parameter === parameter);
  return violation ? `readout__value severity--${violation.severity.toLowerCase()}` : 'readout__value';
}

export function AnalysisPage() {
  const [searchParams] = useSearchParams();
  const plants = usePlants();
  const createAnalysis = useCreateAnalysis();
  const [form, setForm] = useState<FormState>({
    plantId: searchParams.get('plantId') ?? '',
    temperature: '',
    humidity: '',
    luminosity: '',
  });
  const [errors, setErrors] = useState<Errors>({});

  const plantList = plants.data ?? [];
  const selectedId = form.plantId || (plantList[0] ? String(plantList[0].id) : '');
  const selectedPlant = plantList.find((plant) => String(plant.id) === selectedId);
  const result = createAnalysis.data;
  const serverErrors = fieldErrors(createAnalysis.error);
  const hasServerFieldErrors = Object.keys(serverErrors).length > 0;

  const errorFor = (field: keyof FormState) => errors[FIELD_KEYS[field]] ?? serverErrors[FIELD_KEYS[field]];

  function update<K extends keyof FormState>(field: K, value: FormState[K]) {
    setForm((current) => ({ ...current, [field]: value }));
    setErrors((current) => ({ ...current, [FIELD_KEYS[field]]: '' }));
  }

  function handleSubmit(event: FormEvent) {
    event.preventDefault();
    const next: Errors = {};
    if (!selectedId) next.plantId = 'Escolha uma planta';
    const temperature = checkNumber(next, FIELD_KEYS.temperature, 'Temperatura', form.temperature, TEMPERATURE_LIMITS, ' °C');
    const humidity = checkNumber(next, FIELD_KEYS.humidity, 'Umidade', form.humidity, HUMIDITY_LIMITS, '%');
    const luminosity = form.luminosity;
    if (!luminosity) next[FIELD_KEYS.luminosity] = 'Informe a luminosidade';
    setErrors(next);
    if (Object.keys(next).length > 0 || temperature === null || humidity === null || !luminosity) return;

    createAnalysis.mutate({
      plantId: Number(selectedId),
      environment: { temperature, humidity, luminosity },
    });
  }

  const shownPlant = result?.plant ?? selectedPlant;

  return (
    <>
      <PageHeader kicker="Análise" title="O que o ambiente diz sobre a planta." />

      <div className="analysis-top">
        <form className="panel form" onSubmit={handleSubmit} noValidate aria-labelledby="reading-title">
          <h2 id="reading-title" className="panel__title">
            Registrar leitura
          </h2>

          {plants.isError && <Notice tone="error">{errorMessage(plants.error)}</Notice>}
          {plants.isSuccess && plantList.length === 0 && (
            <Notice tone="info">
              Nenhuma planta cadastrada. <Link to="/plantas">Cadastre uma planta</Link> para
              começar.
            </Notice>
          )}

          <Field id="reading-plant" label="Planta" error={errorFor('plantId')}>
            <select
              {...inputProps('reading-plant', errorFor('plantId'))}
              value={selectedId}
              disabled={plants.isLoading || plantList.length === 0}
              onChange={(event) => update('plantId', event.target.value)}
            >
              {plants.isLoading && <option value="">Carregando plantas…</option>}
              {plantList.map((plant) => (
                <option key={plant.id} value={plant.id}>
                  {plant.name} ({plant.species})
                </option>
              ))}
            </select>
          </Field>

          <div className="form__row">
            <Field id="reading-temperature" label="Temp. °C" error={errorFor('temperature')}>
              <input
                {...inputProps('reading-temperature', errorFor('temperature'))}
                type="number"
                inputMode="decimal"
                step="0.1"
                placeholder="Ex.: 24"
                value={form.temperature}
                onChange={(event) => update('temperature', event.target.value)}
              />
            </Field>
            <Field id="reading-humidity" label="Umidade %" error={errorFor('humidity')}>
              <input
                {...inputProps('reading-humidity', errorFor('humidity'))}
                type="number"
                inputMode="decimal"
                step="1"
                placeholder="Ex.: 60"
                value={form.humidity}
                onChange={(event) => update('humidity', event.target.value)}
              />
            </Field>
          </div>

          <Field id="reading-luminosity" label="Luminosidade" error={errorFor('luminosity')}>
            <select
              {...inputProps('reading-luminosity', errorFor('luminosity'))}
              value={form.luminosity}
              onChange={(event) => update('luminosity', event.target.value as Luminosity)}
            >
              <option value="" disabled>
                Selecione…
              </option>
              {LUMINOSITY_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </Field>

          {selectedPlant && (
            <p className="form__hint mono">
              Ideal: {formatNumber(selectedPlant.parameters.temperature.min)}–
              {formatNumber(selectedPlant.parameters.temperature.max)} °C ·{' '}
              {formatNumber(selectedPlant.parameters.humidity.min)}–
              {formatNumber(selectedPlant.parameters.humidity.max)}% · luz{' '}
              {LUMINOSITY_LABEL[selectedPlant.parameters.luminosity]}
            </p>
          )}

          <button
            type="submit"
            className="btn btn--primary btn--large"
            disabled={createAnalysis.isPending || plantList.length === 0}
          >
            {createAnalysis.isPending ? 'Analisando…' : 'Analisar leitura'}
          </button>
        </form>

        <section className="specimen" aria-label="Planta analisada">
          <PlantViewer health={plantHealth(result)} />
          {shownPlant && (
            <div className="specimen__id mono">
              <span className="specimen__name">
                {shownPlant.name}
              </span>
              <em>{shownPlant.species}</em>
            </div>
          )}
          {result && (
            <p
              className={
                result.status === 'OK'
                  ? 'specimen__status mono specimen__status--ok'
                  : 'specimen__status mono specimen__status--attention'
              }
            >
              ●{' '}
              {result.status === 'OK'
                ? 'ESTÁVEL'
                : `ATENÇÃO · ${result.violations.length} ${result.violations.length === 1 ? 'PROBLEMA' : 'PROBLEMAS'}`}
            </p>
          )}
          <dl className="specimen__readouts mono">
            <div className="readout">
              <dt>Temp.</dt>
              <dd className={readoutClass(result, 'TEMPERATURE')}>
                {result ? `${formatNumber(result.environment.temperature)} °C` : '—'}
              </dd>
            </div>
            <div className="readout">
              <dt>Umidade</dt>
              <dd className={readoutClass(result, 'HUMIDITY')}>
                {result ? `${formatNumber(result.environment.humidity)} %` : '—'}
              </dd>
            </div>
            <div className="readout">
              <dt>Luz</dt>
              <dd className={readoutClass(result, 'LUMINOSITY')}>
                {result ? LUMINOSITY_LABEL[result.environment.luminosity].toUpperCase() : '—'}
              </dd>
            </div>
          </dl>
        </section>
      </div>

      <div aria-live="polite">
        {createAnalysis.isPending && (
          <Notice tone="info">
            Analisando a leitura e preparando os cuidados recomendados (pode levar alguns segundos).
          </Notice>
        )}
        {createAnalysis.isError && !hasServerFieldErrors && (
          <Notice tone="error">{errorMessage(createAnalysis.error)}</Notice>
        )}
      </div>

      {result && !createAnalysis.isPending ? (
        <>
          <AnalysisResult analysis={result} />
          {result.plant.id !== null && (
            <Link to={`/plantas/${result.plant.id}`} className="back-link mono analysis-history-link">
              Ver histórico desta planta →
            </Link>
          )}
        </>
      ) : (
        !createAnalysis.isPending && (
          <p className="panel empty-state">
            Escolha uma planta e registre as condições do ambiente para ver o diagnóstico e a
            prescrição de cuidados.
          </p>
        )
      )}
    </>
  );
}
