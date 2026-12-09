export type Luminosity = 'LOW' | 'INDIRECT' | 'DIRECT';
export type Severity = 'LOW' | 'MEDIUM' | 'HIGH';
export type NumericParameter = 'TEMPERATURE' | 'HUMIDITY';
export type Parameter = NumericParameter | 'LUMINOSITY';
export type ConditionStatus = 'OK' | 'ATTENTION';
export type Direction = 'INCREASE' | 'DECREASE';

export interface Range {
  min: number;
  max: number;
}

export interface PlantLimits {
  temperature: Range;
  humidity: Range;
  luminosity: Luminosity;
}

export interface EnvironmentReading {
  temperature: number;
  humidity: number;
  luminosity: Luminosity;
}

export interface NumericViolation {
  parameter: NumericParameter;
  condition: 'ABOVE_MAX' | 'BELOW_MIN';
  expected: Range;
  actual: number;
  /** Distância até o limite violado, em °C ou pontos percentuais. */
  deviation: number;
  severity: Severity;
}

export interface LuminosityViolation {
  parameter: 'LUMINOSITY';
  condition: 'MISMATCH';
  expected: Luminosity;
  actual: Luminosity;
  severity: Severity;
}

export type Violation = NumericViolation | LuminosityViolation;

export interface ConditionAnalysis {
  status: ConditionStatus;
  violations: Violation[];
  problemSignature: string;
}

export interface RecommendationDraft {
  parameter: Parameter;
  direction: Direction;
  action: string;
  reason: string;
  priority: Severity;
}

// Sugestão recebida de fora do domínio (LLM ou caso similar): justificativa e prioridade são opcionais
// porque o domínio sempre as recalcula a partir das violações.
export interface RecommendationSuggestion {
  parameter: Parameter;
  direction: Direction;
  action: string;
  reason?: string;
  priority?: Severity;
}

export interface DiscardedRecommendation {
  recommendation: RecommendationDraft;
  reason: string;
}
