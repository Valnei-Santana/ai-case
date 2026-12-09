import type {
  Analysis,
  Direction,
  Luminosity,
  Parameter,
  ProcessingStatus,
  RecommendationSource,
  Severity,
} from '../api/types';

export const LUMINOSITY_OPTIONS: { value: Luminosity; label: string }[] = [
  { value: 'LOW', label: 'Sombra' },
  { value: 'INDIRECT', label: 'Indireta' },
  { value: 'DIRECT', label: 'Direta' },
];

export const LUMINOSITY_LABEL: Record<Luminosity, string> = {
  LOW: 'sombra',
  INDIRECT: 'indireta',
  DIRECT: 'direta',
};

export const SEVERITY_LABEL: Record<Severity, string> = {
  LOW: 'Baixa',
  MEDIUM: 'Média',
  HIGH: 'Alta',
};

export const PARAMETER_LABEL: Record<Parameter, string> = {
  TEMPERATURE: 'Temperatura',
  HUMIDITY: 'Umidade',
  LUMINOSITY: 'Luminosidade',
};

export const DIRECTION_SYMBOL: Record<Direction, string> = { INCREASE: '↑', DECREASE: '↓' };

export const PROCESSING_LABEL: Record<ProcessingStatus, string> = {
  COMPLETED: 'Concluída',
  PARTIAL: 'Parcial',
  FALLBACK: 'Fallback',
  NOT_REQUIRED: 'Sem violações',
};

export const SOURCE_LABEL: Record<RecommendationSource, string> = {
  LLM: 'IA',
  SIMILAR_CASE: 'Caso similar',
  RULES: 'Regras',
  NONE: '—',
};

export function formatNumber(value: number): string {
  return value.toLocaleString('pt-BR', { maximumFractionDigits: 2 });
}

export function formatDateTime(iso: string): string {
  return new Date(iso).toLocaleString('pt-BR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function plantCode(id: number | null): string {
  return id ? `PLANT-${String(id).padStart(3, '0')}` : 'Planta excluída';
}

export type PlantHealth = 'ok' | 'attention' | 'critical';

export function plantHealth(analysis: Pick<Analysis, 'violations'> | undefined): PlantHealth {
  if (!analysis || analysis.violations.length === 0) return 'ok';
  return analysis.violations.some((violation) => violation.severity === 'HIGH')
    ? 'critical'
    : 'attention';
}
