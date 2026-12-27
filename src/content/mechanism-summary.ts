import type { Entity, Mechanism } from './room';
import { comparesWith } from './signal-compare';

/** A number as an author writes it: at most three decimals, a French comma. */
export const plainNumber = (value: number) => String(Number(value.toFixed(3))).replace('.', ',').replace('-', '−');
export const plainSeconds = (value: number) => `${plainNumber(value)} s`;

/**
 * What a comparator asks of its number: « = 3 », « ≥ 3 », « 2 … 4 », « 1, 3 ou 5 ». `other`: the
 * name of the number linked to its input `with`, which then stands for the value (« ≥ Total »).
 */
export function comparisonSummary(mechanism: Extract<Mechanism, { type: 'compare' }>, other?: string): string {
  const value = other !== undefined && comparesWith(mechanism.mode) ? other : plainNumber(mechanism.value ?? 0);
  switch (mechanism.mode) {
    case 'equal': return `= ${value}${mechanism.tolerance ? ` ± ${plainNumber(mechanism.tolerance)}` : ''}`;
    case 'at-least': return `≥ ${value}`;
    case 'at-most': return `≤ ${value}`;
    case 'between': return `${value} … ${plainNumber(mechanism.max ?? mechanism.value ?? 0)}`;
    case 'one-of': {
      const values = (mechanism.values ?? []).map(plainNumber);
      return values.length > 1 ? `${values.slice(0, -1).join(', ')} ou ${values.at(-1)}` : `= ${values[0] ?? '?'}`;
    }
  }
}

const operations = { add: 'A + B', subtract: 'A − B', multiply: 'A × B', min: 'le plus petit', max: 'le plus grand' } as const;

/**
 * The setting of a mechanism in a few characters, as the graph of the atelier « Orchestrer »
 * writes it on a node (docs/44, B1): what the block does, not the name of its type. Undefined
 * when the type has nothing to say beyond its name and its inputs.
 */
export function mechanismSummary(mechanism: Mechanism | undefined): string | undefined {
  if (!mechanism) return undefined;
  switch (mechanism.type) {
    case 'and': return 'toutes';
    case 'or': return (mechanism.atLeast ?? 1) > 1 ? `au moins ${mechanism.atLeast}` : 'au moins une';
    case 'xor': return 'une seule';
    case 'not': return 'le contraire';
    case 'compare': return comparisonSummary(mechanism);
    case 'signal-timer': return `${mechanism.mode === 'pulse' ? 'pendant' : mechanism.mode === 'repeat' ? 'toutes les' : 'après'} ${plainSeconds(mechanism.seconds)}`;
    case 'sum': return operations[mechanism.operation];
    case 'to-number': return `${plainNumber(mechanism.high)} si actif, sinon ${plainNumber(mechanism.low)}`;
    case 'count': return `${plainNumber(mechanism.min)} … ${plainNumber(mechanism.max)}${mechanism.wrap ? ', reboucle' : ''}`;
    case 'sequence': {
      const steps = mechanism.steps;
      if (steps.every(step => step === steps[0])) return `${steps.length} fois`;
      const text = steps.map(step => step.toUpperCase()).join(' → ');
      return text.length > 22 ? `${steps.length} pas dans l’ordre` : text;
    }
    case 'tick-delay': return 'un pas plus tard';
    case 'game-state': return mechanism.read === 'started' ? 'le niveau a commencé' : mechanism.read === 'complete' ? 'objectifs atteints' : `étape « ${mechanism.step ?? '?'} »`;
    case 'timed-button': return `actif ${plainSeconds(mechanism.seconds)}`;
    case 'counter': return `${mechanism.presses} appuis`;
    case 'step-button': return `${mechanism.count} crans`;
    case 'selector': return `${mechanism.labels.length} positions`;
    case 'lever': return `${mechanism.detents.length} crans`;
    case 'crank': return `${mechanism.stops} crans`;
    case 'keypad': return `${mechanism.digits} chiffre${mechanism.digits > 1 ? 's' : ''}`;
    case 'weight-plate': return `à partir de ${plainNumber(mechanism.threshold)}`;
    case 'clerk': return mechanism.code ? `code ${mechanism.code}` : undefined;
    case 'z-pet': return mechanism.calm ? 'calme' : 'bavard';
    case 'part-source': return `${mechanism.count} pièces, une toutes les ${plainNumber(mechanism.every)} s`;
    case 'part-arm': return `${mechanism.columns} × ${mechanism.rows} × ${mechanism.layers} pièces`;
    case 'part-stock': return `${mechanism.count} palettes`;
    default: return undefined;
  }
}

/**
 * What a number input expects, for the author who types a value (docs/44, A11): its unit and its
 * range where the engine has one, the kind of number otherwise.
 */
export function inputRange(entity: Pick<Entity, 'mechanism'> | undefined, input: string): string {
  const mechanism = entity?.mechanism;
  if (!mechanism) return 'un nombre';
  if (mechanism.type === 'conveyor' && input === 'speed') return 'en m/s, de −3 à 3';
  if (mechanism.type === 'animation') return input === 'speed' ? 'un facteur : 1 = vitesse normale' : input === 'progress' ? 'de 0 (début) à 1 (fin)' : 'un nombre';
  if (mechanism.type === 'articulated' && input === 'value') return 'de 0 à 1';
  if ('positions' in mechanism) {
    const positions = mechanism.positions;
    if (positions && 'table' in positions) return `un cran, de 1 à ${positions.table.length}`;
    return 'un cran : 1, 2, 3…';
  }
  if (mechanism.type === 'compare') return `comparé : ${comparisonSummary(mechanism)}`;
  return 'un nombre';
}
