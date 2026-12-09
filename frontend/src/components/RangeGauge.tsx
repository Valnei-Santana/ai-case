import type { Range, Severity } from '../api/types';

interface RangeGaugeProps {
  scale: Range;
  ideal: Range;
  value?: number;
  severity?: Severity | null;
}

function percent(value: number, scale: Range): number {
  return Math.max(0, Math.min(100, ((value - scale.min) / (scale.max - scale.min)) * 100));
}

export function RangeGauge({ scale, ideal, value, severity }: RangeGaugeProps) {
  const start = percent(ideal.min, scale);
  const end = percent(ideal.max, scale);
  const tone = severity ? `gauge__marker--${severity.toLowerCase()}` : 'gauge__marker--ok';

  return (
    <div className="gauge" aria-hidden="true">
      <div className="gauge__band" style={{ left: `${start}%`, width: `${end - start}%` }} />
      {value !== undefined && (
        <div className={`gauge__marker ${tone}`} style={{ left: `${percent(value, scale)}%` }} />
      )}
    </div>
  );
}
