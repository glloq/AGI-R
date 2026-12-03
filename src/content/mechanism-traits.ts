import type { Mechanism } from './room';

type MechanismType = Mechanism['type'];
type Signal = boolean | number;

/**
 * Per-type behaviour shared by World, View and tools. The table is exhaustive: adding a mechanism
 * type to the schema does not compile until its traits are declared here.
 */
export interface MechanismTraits {
  /** The signal is a functional clue: the indicator must light up when it is active. */
  readonly showsState?: true;
  /** The visual turns around `mechanism.axis` with the angle signal. */
  readonly rotates?: true;
  /** Output owned by the mechanism itself (not computed from inputs), with its initial value. */
  readonly initial?: (mechanism: Mechanism) => Signal;
  /**
   * The visual never moves, turns, hides nor changes shape: only its indicator shows a state. In
   * play, its body joins the merged decor (content/static-entity.ts, docs/engine/21).
   */
  readonly still?: true;
}

const off = () => false;

export const mechanismTraits: Record<MechanismType, MechanismTraits> = {
  switch: { showsState: true, initial: mechanism => mechanism.type === 'switch' && mechanism.initial, still: true },
  exit: { still: true },
  door: {},
  slider: {},
  terminal: { showsState: true, initial: off, still: true },
  'boolean-select': { still: true },
  'number-select': { still: true },
  'to-number': { still: true },
  lamp: { showsState: true, still: true },
  articulated: {},
  'photo-clue': { still: true },
  'photo-reader': { showsState: true, initial: off, still: true },
  item: {},
  socket: { showsState: true, initial: off, still: true },
  not: { still: true },
  and: { still: true },
  or: { still: true },
  xor: { still: true },
  sum: { still: true },
  compare: { still: true },
  plate: { showsState: true, still: true },
  'push-block': {},
  'weight-plate': { showsState: true, still: true },
  'facing-sensor': { showsState: true, still: true },
  'signal-timer': { showsState: true, initial: off, still: true },
  latch: { showsState: true, initial: mechanism => mechanism.type === 'latch' && mechanism.initial, still: true },
  'tick-delay': { showsState: true, initial: mechanism => mechanism.type === 'tick-delay' && mechanism.initial, still: true },
  sequence: { showsState: true, initial: off, still: true },
  counter: { showsState: true, initial: off, still: true },
  'timed-button': { showsState: true, initial: off, still: true },
  /** v18 (docs/35): multi-step controls; a selector and a step button start on step 1, a keypad on 0. */
  selector: { rotates: true, initial: () => 1 },
  'step-button': { initial: () => 1, still: true },
  keypad: { initial: () => 0, still: true },
  projector: {},
  receiver: { showsState: true, still: true },
  'optical-filter': {},
  /** v16: a lever or crank sends its step, 1 at the start (docs/35). */
  crank: { rotates: true, initial: () => 1 },
  lever: { rotates: true, initial: () => 1 },
  gear: { rotates: true },
  mirror: { rotates: true },
  lens: { rotates: true },
  /** The opening follows the number received (its positions); the plate itself does not turn. */
  aperture: {},
  splitter: { rotates: true },
  prism: { rotates: true },
  'photo-matrix': { showsState: true, initial: off, still: true },
  /** Output: platform at the top of its travel. */
  elevator: { initial: off },
  /** Lit fixture glows; an unlinked light keeps its configured `on` state (handled by World). */
  light: { showsState: true, still: true },
  'light-sensor': { showsState: true, initial: off, still: true },
  /** Output: the marking is visible (always, or once revealed by light). Computed by World. */
  decal: {},
  'ai-console': { initial: off },
  'photo-projector': { showsState: true, initial: off },
  zone: { initial: off },
};
