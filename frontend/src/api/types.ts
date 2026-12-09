export type Luminosity = 'LOW' | 'INDIRECT' | 'DIRECT';
export type Severity = 'LOW' | 'MEDIUM' | 'HIGH';
export type Parameter = 'TEMPERATURE' | 'HUMIDITY' | 'LUMINOSITY';
export type Direction = 'INCREASE' | 'DECREASE';
export type ConditionStatus = 'OK' | 'ATTENTION';
export type ProcessingStatus = 'COMPLETED' | 'PARTIAL' | 'FALLBACK' | 'NOT_REQUIRED';
export type RecommendationSource = 'LLM' | 'RULES' | 'NONE';

export interface Range {
  min: number;
  max: number;
}

export interface PlantParameters {
  temperature: Range;
  humidity: Range;
  luminosity: Luminosity;
}

export interface LastReading {
  analysisId: number;
  createdAt: string;
  status: ConditionStatus;
  environment: EnvironmentReading;
  violations: { parameter: Parameter; severity: Severity }[];
}

export interface Plant {
  id: number;
  name: string;
  species: string;
  parameters: PlantParameters;
  lastReading: LastReading | null;
  createdAt: string;
  updatedAt: string;
}

export interface PlantInput {
  name: string;
  species: string;
  parameters: PlantParameters;
}

export interface EnvironmentReading {
  temperature: number;
  humidity: number;
  luminosity: Luminosity;
}

export interface AnalysisInput {
  plantId: number;
  environment: EnvironmentReading;
}

export interface Violation {
  parameter: Parameter;
  condition: 'ABOVE_MAX' | 'BELOW_MIN' | 'MISMATCH';
  expected: Range | Luminosity;
  actual: number | Luminosity;
  deviation: number | null;
  severity: Severity;
}

export interface Recommendation {
  parameter: Parameter | null;
  direction: Direction | null;
  action: string;
  reason: string;
  priority: Severity;
  caution: string | null;
}

export interface DiscardedRecommendation {
  parameter: Parameter | null;
  direction: Direction | null;
  action: string;
  discardReason: string;
}

export interface Analysis {
  id: number;
  plant: { id: number | null; name: string; species: string };
  expected: PlantParameters;
  environment: EnvironmentReading;
  status: ConditionStatus;
  violations: Violation[];
  diagnosis: string | null;
  recommendations: Recommendation[];
  discardedRecommendations: DiscardedRecommendation[];
  processing: {
    status: ProcessingStatus;
    source: RecommendationSource;
    provider: string | null;
    model: string | null;
    promptVersion: string | null;
    latencyMs: number | null;
    inputTokens: number | null;
    outputTokens: number | null;
    attempts: number | null;
    error: string | null;
    cachedFrom: number | null;
  };
  createdAt: string;
}

export interface AnalysisPage {
  items: Analysis[];
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}
