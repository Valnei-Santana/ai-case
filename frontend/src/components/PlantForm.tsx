import { type FormEvent, useState } from 'react';
import { errorMessage, fieldErrors } from '../api/client';
import { useSavePlant } from '../api/plants';
import type { Luminosity, Plant } from '../api/types';
import { LUMINOSITY_OPTIONS } from '../lib/format';
import { type Errors, HUMIDITY_LIMITS, TEMPERATURE_LIMITS, checkNumber } from '../lib/validation';
import { Field, inputProps } from './Field';
import { Notice } from './Notice';

interface PlantFormProps {
  plant: Plant | null;
  onSaved: (plant: Plant) => void;
  onCancel: () => void;
}

interface FormState {
  name: string;
  species: string;
  temperatureMin: string;
  temperatureMax: string;
  humidityMin: string;
  humidityMax: string;
  luminosity: Luminosity;
}

const FIELD_KEYS: Record<keyof FormState, string> = {
  name: 'name',
  species: 'species',
  temperatureMin: 'parameters.temperature.min',
  temperatureMax: 'parameters.temperature.max',
  humidityMin: 'parameters.humidity.min',
  humidityMax: 'parameters.humidity.max',
  luminosity: 'parameters.luminosity',
};

function initialState(plant: Plant | null): FormState {
  if (!plant) {
    return {
      name: '',
      species: '',
      temperatureMin: '',
      temperatureMax: '',
      humidityMin: '',
      humidityMax: '',
      luminosity: 'INDIRECT',
    };
  }
  const { temperature, humidity, luminosity } = plant.parameters;
  return {
    name: plant.name,
    species: plant.species,
    temperatureMin: String(temperature.min),
    temperatureMax: String(temperature.max),
    humidityMin: String(humidity.min),
    humidityMax: String(humidity.max),
    luminosity,
  };
}

export function PlantForm({ plant, onSaved, onCancel }: PlantFormProps) {
  const save = useSavePlant();
  const [form, setForm] = useState<FormState>(() => initialState(plant));
  const [errors, setErrors] = useState<Errors>({});

  const serverErrors = fieldErrors(save.error);
  const errorFor = (field: keyof FormState) => errors[FIELD_KEYS[field]] ?? serverErrors[FIELD_KEYS[field]];

  function update<K extends keyof FormState>(field: K, value: FormState[K]) {
    setForm((current) => ({ ...current, [field]: value }));
    setErrors((current) => ({ ...current, [FIELD_KEYS[field]]: '' }));
  }

  function handleSubmit(event: FormEvent) {
    event.preventDefault();
    const next: Errors = {};
    const name = form.name.trim();
    const species = form.species.trim();
    if (!name) next.name = 'O nome é obrigatório';
    if (!species) next.species = 'A espécie é obrigatória';

    const tMin = checkNumber(next, FIELD_KEYS.temperatureMin, 'Temperatura mínima', form.temperatureMin, TEMPERATURE_LIMITS, ' °C');
    const tMax = checkNumber(next, FIELD_KEYS.temperatureMax, 'Temperatura máxima', form.temperatureMax, TEMPERATURE_LIMITS, ' °C');
    const hMin = checkNumber(next, FIELD_KEYS.humidityMin, 'Umidade mínima', form.humidityMin, HUMIDITY_LIMITS, '%');
    const hMax = checkNumber(next, FIELD_KEYS.humidityMax, 'Umidade máxima', form.humidityMax, HUMIDITY_LIMITS, '%');
    if (tMin !== null && tMax !== null && tMin >= tMax && !next[FIELD_KEYS.temperatureMin]) {
      next[FIELD_KEYS.temperatureMin] = 'A temperatura mínima deve ser menor que a máxima';
    }
    if (hMin !== null && hMax !== null && hMin >= hMax && !next[FIELD_KEYS.humidityMin]) {
      next[FIELD_KEYS.humidityMin] = 'A umidade mínima deve ser menor que a máxima';
    }

    setErrors(next);
    if (Object.keys(next).length > 0 || tMin === null || tMax === null || hMin === null || hMax === null) {
      return;
    }

    save.mutate(
      {
        id: plant?.id,
        input: {
          name,
          species,
          parameters: {
            temperature: { min: tMin, max: tMax },
            humidity: { min: hMin, max: hMax },
            luminosity: form.luminosity,
          },
        },
      },
      { onSuccess: onSaved },
    );
  }

  const hasServerFieldErrors = Object.keys(serverErrors).length > 0;

  return (
    <form className="form" onSubmit={handleSubmit} noValidate aria-labelledby="plant-form-title">
      <h2 id="plant-form-title" className="panel__title">
        {plant ? `Editar ${plant.name}` : 'Nova planta'}
      </h2>

      <Field id="plant-name" label="Nome" error={errorFor('name')}>
        <input
          {...inputProps('plant-name', errorFor('name'))}
          maxLength={100}
          placeholder="Ex.: Samambaia da sala"
          value={form.name}
          onChange={(event) => update('name', event.target.value)}
        />
      </Field>

      <Field id="plant-species" label="Espécie" error={errorFor('species')}>
        <input
          {...inputProps('plant-species', errorFor('species'))}
          className={`${inputProps('plant-species', errorFor('species')).className} input--italic`}
          maxLength={150}
          placeholder="Ex.: Nephrolepis exaltata"
          value={form.species}
          onChange={(event) => update('species', event.target.value)}
        />
      </Field>

      <div className="form__row">
        <Field id="plant-tmin" label="Temp. mín. °C" error={errorFor('temperatureMin')}>
          <input
            {...inputProps('plant-tmin', errorFor('temperatureMin'))}
            type="number"
            inputMode="decimal"
            step="0.1"
            value={form.temperatureMin}
            onChange={(event) => update('temperatureMin', event.target.value)}
          />
        </Field>
        <Field id="plant-tmax" label="Temp. máx. °C" error={errorFor('temperatureMax')}>
          <input
            {...inputProps('plant-tmax', errorFor('temperatureMax'))}
            type="number"
            inputMode="decimal"
            step="0.1"
            value={form.temperatureMax}
            onChange={(event) => update('temperatureMax', event.target.value)}
          />
        </Field>
        <Field id="plant-hmin" label="Umidade mín. %" error={errorFor('humidityMin')}>
          <input
            {...inputProps('plant-hmin', errorFor('humidityMin'))}
            type="number"
            inputMode="decimal"
            step="1"
            value={form.humidityMin}
            onChange={(event) => update('humidityMin', event.target.value)}
          />
        </Field>
        <Field id="plant-hmax" label="Umidade máx. %" error={errorFor('humidityMax')}>
          <input
            {...inputProps('plant-hmax', errorFor('humidityMax'))}
            type="number"
            inputMode="decimal"
            step="1"
            value={form.humidityMax}
            onChange={(event) => update('humidityMax', event.target.value)}
          />
        </Field>
      </div>

      <Field id="plant-luminosity" label="Luminosidade ideal" error={errorFor('luminosity')}>
        <select
          {...inputProps('plant-luminosity', errorFor('luminosity'))}
          value={form.luminosity}
          onChange={(event) => update('luminosity', event.target.value as Luminosity)}
        >
          {LUMINOSITY_OPTIONS.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
      </Field>

      {save.isError && !hasServerFieldErrors && (
        <Notice tone="error">{errorMessage(save.error)}</Notice>
      )}

      <div className="form__actions">
        <button type="button" className="btn" onClick={onCancel} disabled={save.isPending}>
          {plant ? 'Cancelar' : 'Limpar'}
        </button>
        <button type="submit" className="btn btn--primary btn--grow" disabled={save.isPending}>
          {save.isPending ? 'Salvando…' : 'Salvar planta'}
        </button>
      </div>
    </form>
  );
}
