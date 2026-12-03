import type { Entity } from '../content/room';
import type { Signal } from '../runtime/signals';

/**
 * A signal change as the trace shows it (diagnostic, read by the e2e tests; docs/35): yes/no, the
 * step of a lever or crank, the turn of a moved part in degrees, a slider's travel or a
 * diaphragm's opening in percent, otherwise the number itself.
 */
export function signalText(entity: Entity | undefined, value: Signal) {
  if (typeof value !== 'number') return value ? 'actif' : 'inactif';
  const type = entity?.mechanism?.type;
  if (type === 'lever' || type === 'crank' || type === 'selector' || type === 'step-button') return `cran ${value}`;
  if (type === 'mirror' || type === 'lens' || type === 'splitter' || type === 'prism') return `${Number((value * 180 / Math.PI).toFixed(1))}°`;
  if (type === 'slider' || type === 'aperture') return `${Math.round(value * 100)} %`;
  return String(Number(value.toFixed(3)));
}
