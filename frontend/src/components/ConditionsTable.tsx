import type { LastReading, Parameter, Plant } from '../api/types';
import { LUMINOSITY_LABEL, formatNumber } from '../lib/format';

interface ConditionsTableProps {
  plant: Plant;
  last: LastReading | null;
}

function toneClass(analysis: LastReading | null, parameter: Parameter): string {
  if (!analysis) return 'muted';
  const violation = analysis.violations.find((item) => item.parameter === parameter);
  return violation ? `severity--${violation.severity.toLowerCase()}` : 'tone-ok';
}

export function ConditionsTable({ plant, last }: ConditionsTableProps) {
  const { temperature, humidity, luminosity } = plant.parameters;

  return (
    <table className="conditions-table">
      <thead>
        <tr>
          <th scope="col">
            <span className="sr-only">Parâmetro</span>
          </th>
          <th scope="col">Ideal</th>
          <th scope="col">Última leitura</th>
        </tr>
      </thead>
      <tbody>
        <tr>
          <th scope="row">Temperatura</th>
          <td>
            {formatNumber(temperature.min)} a {formatNumber(temperature.max)} °C
          </td>
          <td className={toneClass(last, 'TEMPERATURE')}>
            {last ? `${formatNumber(last.environment.temperature)} °C` : '—'}
          </td>
        </tr>
        <tr>
          <th scope="row">Umidade</th>
          <td>
            {formatNumber(humidity.min)} a {formatNumber(humidity.max)}%
          </td>
          <td className={toneClass(last, 'HUMIDITY')}>
            {last ? `${formatNumber(last.environment.humidity)}%` : '—'}
          </td>
        </tr>
        <tr>
          <th scope="row">Luz</th>
          <td>{LUMINOSITY_LABEL[luminosity]}</td>
          <td className={toneClass(last, 'LUMINOSITY')}>
            {last ? LUMINOSITY_LABEL[last.environment.luminosity] : '—'}
          </td>
        </tr>
      </tbody>
    </table>
  );
}
