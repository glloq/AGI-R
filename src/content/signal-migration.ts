import { describePositions, positionAt, type Positions } from './positions';

/**
 * Migration v15 → v16 (docs/35, SN-1): signals between objects become numbers instead of angles.
 *
 * Before, a lever sent the angle of its detent, a crank `step × 2π / stops`, and a mirror took the
 * angle it received (through transmissions, sums, selectors and link ratios). Now a lever or a
 * crank sends its step (1, 2, 3…) and each moved part declares its own positions; angle windows
 * and thresholds become comparators on numbers.
 *
 * The migration is exact: for every moved part and comparator it evaluates the former chain for
 * every position of the controls it depends on, then writes positions (or a comparison) giving the
 * same result, and checks them. A part fed by a single control through transmissions and link
 * ratios is linked to that control directly. A room that cannot be translated exactly is refused
 * (an error), never changed silently. Pure, on the raw document (before schema validation).
 */
type Raw = Record<string, unknown>;
interface RawLink { from: string; to: string; input?: string; factor?: number }
interface RawEntity { id: string; mechanism?: Raw & { type: string } }
type Assignment = Map<string, number | boolean>;

const TWO_PI = 2 * Math.PI;
const turning = new Set(['mirror', 'lens', 'splitter', 'prism']);
/** Most combinations of control positions tried for one part (rooms have far fewer). */
const MAX_CASES = 20_000;

export function toNumberSignals(document: Raw): Raw {
  const entities = (Array.isArray(document.entities) ? document.entities : []).map(entity => structuredClone(entity) as RawEntity);
  const links = (Array.isArray(document.links) ? document.links : []).map(link => ({ ...(link as RawLink) }));
  const byId = new Map(entities.map(entity => [entity.id, entity]));
  const type = (id: string) => byId.get(id)?.mechanism?.type;
  const port = (link: RawLink) => link.input ?? 'in';
  const linkTo = (id: string, name: string) => links.find(link => link.to === id && port(link) === name);
  const config = (id: string) => byId.get(id)!.mechanism!;

  /** Positions a control can take: lever detents and crank steps by index, select switches on or off. */
  const domain = (id: string): (number | boolean)[] => {
    const mechanism = byId.get(id)?.mechanism;
    if (mechanism?.type === 'lever') return (mechanism.detents as number[]).map((_, index) => index);
    if (mechanism?.type === 'crank') return Array.from({ length: mechanism.stops as number }, (_, index) => index);
    return [false, true];
  };
  /** Controls and switches a value depends on. */
  const variables = (id: string, seen = new Set<string>()): Set<string> => {
    const found = new Set<string>();
    if (seen.has(id)) return found;
    seen.add(id);
    const kind = type(id);
    if (kind === 'lever' || kind === 'crank') return found.add(id);
    for (const link of links.filter(item => item.to === id)) {
      if (kind === 'angle-select' && port(link) === 'select') found.add(link.from);
      else for (const variable of variables(link.from, seen)) found.add(variable);
    }
    return found;
  };
  const switchOn = (link: RawLink | undefined, set: Assignment) => link !== undefined && set.get(link.from) === true;

  /** The former angle engine (v15), for the value of an entity. */
  const oldValue = (id: string, set: Assignment): number => {
    const mechanism = config(id);
    const input = (name: string) => {
      const link = linkTo(id, name);
      return link ? oldValue(link.from, set) * (link.factor ?? 1) : 0;
    };
    switch (mechanism.type) {
      case 'lever': return (mechanism.detents as number[])[Number(set.get(id) ?? 0)]!;
      case 'crank': return Number(set.get(id) ?? 0) * TWO_PI / (mechanism.stops as number);
      case 'gear': return input('in') * (mechanism.ratio as number) + Number(mechanism.phase ?? 0);
      case 'angle-sum': return input('a') + input('b');
      case 'angle-select': return switchOn(linkTo(id, 'select'), set) ? input('b') : input('a');
      default: return 0;
    }
  };
  const oldAt = (link: RawLink, set: Assignment) => oldValue(link.from, set) * (link.factor ?? 1);

  /** The number engine (v16), for the value of an entity (transmissions lose their phase and link ratios). */
  const newValue = (id: string, set: Assignment): number => {
    const mechanism = config(id);
    const input = (name: string) => {
      const link = linkTo(id, name);
      return link ? newValue(link.from, set) : 0;
    };
    switch (mechanism.type) {
      case 'lever':
      case 'crank': return Number(set.get(id) ?? 0) + 1;
      case 'gear': return input('in') * (mechanism.ratio as number);
      case 'angle-sum': return input('a') + input('b');
      case 'angle-select': return switchOn(linkTo(id, 'select'), set) ? input('b') : input('a');
      default: return 0;
    }
  };

  /** The one control a value comes from through transmissions only, if so. */
  const singleControl = (id: string): string | undefined => {
    const kind = type(id);
    if (kind === 'lever' || kind === 'crank') return id;
    if (kind !== 'gear') return undefined;
    const link = linkTo(id, 'in');
    return link ? singleControl(link.from) : undefined;
  };

  function* cases(ids: readonly string[]): Generator<Assignment> {
    const total = ids.reduce((product, id) => product * domain(id).length, 1);
    if (total > MAX_CASES) throw new Error(`Migration v16 : trop de combinaisons de commandes (${total}).`);
    const set: Assignment = new Map();
    function* walk(index: number): Generator<Assignment> {
      if (index === ids.length) {
        yield new Map(set);
        return;
      }
      for (const value of domain(ids[index]!)) {
        set.set(ids[index]!, value);
        yield* walk(index + 1);
      }
    }
    yield* walk(0);
  }

  /**
   * For the link reaching a moved part or a comparator: where it should come from now, and the
   * pairs (number received now, angle received before) over every position of its controls.
   */
  const translate = (link: RawLink) => {
    const control = singleControl(link.from);
    const ids = control ? [control] : [...variables(link.from)];
    const pairs: [number, number][] = [];
    for (const set of cases(ids)) pairs.push([control ? Number(set.get(control) ?? 0) + 1 : newValue(link.from, set), oldAt(link, set)]);
    return { from: control ?? link.from, pairs };
  };
  const fail = (id: string, why: string): never => {
    throw new Error(`Migration v16 impossible pour « ${id} » : ${why}.`);
  };
  /** Exact positions for pairs (number, value); checked on every pair. */
  const positionsFor = (id: string, pairs: readonly [number, number][]): Positions => {
    const values = new Map<number, number>();
    for (const [number, value] of pairs) {
      const known = values.get(number);
      if (known !== undefined && Math.abs(known - value) > 1e-9) fail(id, `le même nombre ${number} donnait deux positions`);
      values.set(number, value);
    }
    const numbers = [...values.keys()].sort((a, b) => a - b);
    // Regular when evenly spaced along the numbers received.
    let positions: Positions | undefined;
    if (numbers.length === 1) positions = { start: Number(values.get(numbers[0]!)!.toFixed(9)), step: 0 };
    else {
      const [first, second] = [numbers[0]!, numbers[1]!];
      const step = (values.get(second)! - values.get(first)!) / (second - first);
      const start = values.get(first)! - (first - 1) * step;
      const regular = { start: Number(start.toFixed(9)), step: Number(step.toFixed(9)) };
      if (numbers.every(number => Math.abs(positionAt(regular, number) - values.get(number)!) < 1e-7)) positions = regular;
    }
    if (!positions) {
      if (!numbers.every(Number.isInteger) || numbers.at(-1)! > 32) fail(id, 'positions non entières ou trop nombreuses');
      // Steps never reached take the nearest reached one.
      const last = Math.max(1, numbers.at(-1)!);
      const table = Array.from({ length: last }, (_, index) => {
        const nearest = numbers.reduce((best, number) => Math.abs(number - (index + 1)) < Math.abs(best - (index + 1)) ? number : best, numbers[0]!);
        return values.get(nearest)!;
      });
      positions = describePositions(table);
    }
    for (const number of numbers) if (Math.abs(positionAt(positions, number) - values.get(number)!) > 1e-7) fail(id, 'positions inexactes');
    return positions;
  };
  /** The comparison giving the same yes/no as before for every number received. */
  const comparisonFor = (id: string, pairs: readonly [number, boolean][]) => {
    const truth = new Map<number, boolean>();
    for (const [number, active] of pairs) {
      if (truth.has(number) && truth.get(number) !== active) fail(id, `le même nombre ${number} donnait oui et non`);
      truth.set(number, active);
    }
    const numbers = [...truth.keys()].sort((a, b) => a - b);
    const on = numbers.filter(number => truth.get(number));
    let comparison: Raw;
    if (!on.length) comparison = { mode: 'equal', value: Math.max(0, ...numbers) + 1 };
    else if (on.length === numbers.length) comparison = { mode: 'at-least', value: numbers[0]! };
    else {
      const first = numbers.indexOf(on[0]!);
      const contiguous = on.every((number, index) => numbers[first + index] === number);
      if (!contiguous) comparison = { mode: 'one-of', values: on };
      else if (on.length === 1) comparison = { mode: 'equal', value: on[0]! };
      else if (on[0] === numbers[0]) comparison = { mode: 'at-most', value: on.at(-1)! };
      else if (on.at(-1) === numbers.at(-1)) comparison = { mode: 'at-least', value: on[0]! };
      else comparison = { mode: 'between', value: on[0]!, max: on.at(-1)! };
    }
    for (const number of numbers) if (compareNumber(comparison as Comparison, number) !== truth.get(number)) fail(id, 'comparaison inexacte');
    return comparison;
  };

  for (const entity of entities) {
    const mechanism = entity.mechanism;
    if (!mechanism) continue;
    const kind = mechanism.type;
    if (turning.has(kind) || kind === 'aperture' || kind === 'slider') {
      for (const name of kind === 'mirror' ? ['in', 'tilt'] : ['in']) {
        const link = linkTo(entity.id, name);
        if (!link) continue;
        const { from, pairs } = translate(link);
        const unit = (angle: number) => turning.has(kind) ? angle * 180 / Math.PI
          : kind === 'aperture' ? Math.min(1, Math.max(0.1, angle / (Math.PI / 2))) * 100
            : Math.min(1, Math.max(0, angle / (mechanism.radians as number))) * 100;
        mechanism[name === 'tilt' ? 'tiltPositions' : 'positions'] = positionsFor(entity.id, pairs.map(([number, angle]) => [number, unit(angle)]));
        link.from = from;
      }
      if (kind === 'slider') delete mechanism.radians;
    } else if (kind === 'angle-window' || kind === 'threshold') {
      const link = linkTo(entity.id, 'in');
      const active = (angle: number) => kind === 'threshold' ? angle >= (mechanism.radians as number)
        : Math.abs(Math.atan2(Math.sin(angle - (mechanism.target as number)), Math.cos(angle - (mechanism.target as number)))) <= (mechanism.tolerance as number);
      let comparison: Raw = { mode: 'equal', value: 1 };
      if (link) {
        const { from, pairs } = translate(link);
        comparison = comparisonFor(entity.id, pairs.map(([number, angle]) => [number, active(angle)]));
        link.from = from;
      }
      entity.mechanism = { type: 'compare', ...comparison };
    }
  }
  // A transmission keeps its visible turn (a gear, a shadow-casting shape): positions by the
  // number it receives now, giving the angle it had before.
  for (const entity of entities) {
    const mechanism = entity.mechanism;
    if (mechanism?.type !== 'gear') continue;
    const link = linkTo(entity.id, 'in');
    if (!link) {
      const phase = Number(mechanism.phase ?? 0);
      if (phase) mechanism.positions = { start: Number((phase * 180 / Math.PI).toFixed(9)), step: 0 };
      continue;
    }
    const ids = [...variables(link.from)];
    const pairs: [number, number][] = [];
    for (const set of cases(ids)) pairs.push([newValue(link.from, set), oldValue(entity.id, set) * 180 / Math.PI]);
    mechanism.positions = positionsFor(entity.id, pairs);
  }
  // Former operators keep their place, on numbers now.
  for (const entity of entities) {
    const mechanism = entity.mechanism;
    if (mechanism?.type === 'angle-sum') mechanism.type = 'sum';
    else if (mechanism?.type === 'angle-select') mechanism.type = 'number-select';
    else if (mechanism?.type === 'gear') delete mechanism.phase;
  }
  // Link ratios are part of the positions now.
  for (const link of links) delete link.factor;
  return { ...document, entities, links, schemaVersion: 16 };
}

/** The comparisons a second number can take part in (v32): the others read values written in the block. */
export const comparesWith = (mode: string) => mode === 'equal' || mode === 'at-least' || mode === 'at-most';

/** How a comparator reads a number (v16). */
export type Comparison =
  | { readonly mode: 'equal'; readonly value: number; readonly tolerance?: number }
  | { readonly mode: 'at-least' | 'at-most'; readonly value: number }
  | { readonly mode: 'between'; readonly value: number; readonly max: number }
  | { readonly mode: 'one-of'; readonly values: readonly number[] };

export function compareNumber(comparison: Comparison, number: number): boolean {
  switch (comparison.mode) {
    // Without a tolerance the comparison is exact, as it always was.
    case 'equal': return comparison.tolerance ? Math.abs(number - comparison.value) <= comparison.tolerance : number === comparison.value;
    case 'at-least': return number >= comparison.value;
    case 'at-most': return number <= comparison.value;
    case 'between': return number >= comparison.value && number <= comparison.max;
    case 'one-of': return comparison.values.includes(number);
  }
}

/**
 * A comparison in words (inspector, docs/35): « est au cran 3 », « est au cran 3 ou plus »…
 * With `steps` false (a sum, a transmission), the number is « vaut ».
 */
export function comparisonText(comparison: Comparison, steps = true) {
  const at = steps ? 'est au cran' : 'vaut';
  switch (comparison.mode) {
    case 'equal': return comparison.tolerance ? `${at} ${comparison.value} à ${comparison.tolerance} près` : `${at} ${comparison.value}`;
    case 'at-least': return `${at} ${comparison.value} ou plus`;
    case 'at-most': return `${at} ${comparison.value} ou moins`;
    case 'between': return steps ? `est entre les crans ${comparison.value} et ${comparison.max}` : `vaut entre ${comparison.value} et ${comparison.max}`;
    case 'one-of': return `${at} ${comparison.values.join(' ou ')}`;
  }
}
