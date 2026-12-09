import type { Luminosity } from '../api/types';
import { LUMINOSITY_OPTIONS } from '../lib/format';

interface LuminosityScaleProps {
  ideal: Luminosity;
  actual?: Luminosity;
}

export function LuminosityScale({ ideal, actual }: LuminosityScaleProps) {
  return (
    <div className="lux-scale">
      {LUMINOSITY_OPTIONS.map((option) => {
        const isIdeal = option.value === ideal;
        const isActual = option.value === actual;
        const classes = ['lux-scale__cell'];
        if (isIdeal) classes.push('lux-scale__cell--ideal');
        if (isActual && !isIdeal) classes.push('lux-scale__cell--actual');
        return (
          <div key={option.value} className={classes.join(' ')}>
            {option.label.toLowerCase()}
            {isIdeal && ' · ideal'}
            {isActual && ' · lida'}
          </div>
        );
      })}
    </div>
  );
}
