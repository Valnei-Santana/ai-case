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

export type PlantHealth = 'ok' | 'attention' | 'critical';

export function plantHealth(
  analysis: { violations: { severity: Severity }[] } | null | undefined,
): PlantHealth {
  if (!analysis || analysis.violations.length === 0) return 'ok';
  return analysis.violations.some((violation) => violation.severity === 'HIGH')
    ? 'critical'
    : 'attention';
}

export function readingSummary(analysis: Pick<Analysis, 'environment'>): string {
  const { temperature, humidity, luminosity } = analysis.environment;
  return `${formatNumber(temperature)} °C · ${formatNumber(humidity)}% · luz ${LUMINOSITY_LABEL[luminosity]}`;
}

export function problemsSummary(analysis: Pick<Analysis, 'violations'>): string {
  const count = analysis.violations.length;
  if (count === 0) return 'Tudo dentro dos limites';
  return count === 1 ? '1 problema' : `${count} problemas`;
}

export function situationLabel(analysis: Pick<Analysis, 'status'>): string {
  return analysis.status === 'OK' ? 'Estável' : 'Atenção';
}
