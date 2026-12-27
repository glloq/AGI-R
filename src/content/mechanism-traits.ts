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
}

/** A control that stops at numbered steps: its number is said « est au cran 3 », not « vaut 3 » (LIENS-35, docs/140). */
export const hasSteps = (mechanism: Pick<Mechanism, 'type'> | undefined) =>
  mechanism?.type === 'lever' || mechanism?.type === 'crank' || mechanism?.type === 'selector' || mechanism?.type === 'step-button';
/** The words of a comparison with a step, by mode; the step's number follows. */
export const stepWords = { equal: 'est au cran', 'at-least': 'est au moins au cran', 'at-most': 'est au plus au cran' } as const;

const off = () => false;

export const mechanismTraits: Record<MechanismType, MechanismTraits> = {
  switch: { showsState: true, initial: mechanism => mechanism.type === 'switch' && mechanism.initial },
  exit: {},
  door: {},
  slider: {},
  terminal: { showsState: true, initial: off },
  'boolean-select': {},
  'number-select': {},
  'to-number': {},
  count: { initial: mechanism => (mechanism.type === 'count' ? mechanism.min : 0) },
  'game-state': { showsState: true, initial: off },
  lamp: { showsState: true },
  articulated: {},
  'photo-clue': {},
  'photo-reader': { showsState: true, initial: off },
  item: {},
  socket: { showsState: true, initial: off },
  not: {},
  and: {},
  or: {},
  xor: {},
  sum: {},
  compare: {},
  plate: { showsState: true },
  'push-block': {},
  'weight-plate': { showsState: true },
  'facing-sensor': { showsState: true },
  'security-camera': { showsState: true, initial: off },
  printer: { showsState: true, initial: off },
  clerk: { initial: off },
  'z-pet': { initial: off },
  speaker: { showsState: true, initial: off },
  'signal-timer': { showsState: true, initial: off },
  latch: { showsState: true, initial: mechanism => mechanism.type === 'latch' && mechanism.initial },
  'tick-delay': { showsState: true, initial: mechanism => mechanism.type === 'tick-delay' && mechanism.initial },
  sequence: { showsState: true, initial: off },
  counter: { showsState: true, initial: off },
  'timed-button': { showsState: true, initial: off },
  /** v18 (docs/35): multi-step controls; a selector and a step button start on step 1, a keypad on 0. */
  selector: { rotates: true, initial: () => 1 },
  'step-button': { initial: () => 1 },
  keypad: { initial: () => 0 },
  projector: {},
  receiver: { showsState: true },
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
  'photo-matrix': { showsState: true, initial: off },
  /** Output: platform at the top of its travel. */
  elevator: { initial: off },
  /** Lit fixture glows; an unlinked light keeps its configured `on` state (handled by World). */
  light: { showsState: true },
  'light-sensor': { showsState: true, initial: off },
  /** Output: the marking is visible (always, or once revealed by light). Computed by World. */
  decal: {},
  'ai-console': { initial: off },
  'photo-projector': { showsState: true, initial: off },
  /** Seen in play only as the sensor of a production line (docs/172), whose lamps shine. */
  zone: { showsState: true, initial: off },
  teleport: {},
  /** v74: a start capsule waits closed; a recharge station is open from the start. */
  capsule: { showsState: true, initial: mechanism => mechanism.type === 'capsule' && !mechanism.start },
  /** v25 (docs/39): outputs owned by the animation engine, written at each tick. */
  animation: { showsState: true, initial: off },
  'animation-state': { showsState: true, initial: off },
  'animation-value': { initial: () => 0 },
  /** Output: something stands on the belt. */
  conveyor: { initial: off },
  /** Production lines (docs/161): outputs owned by part-flow.ts. */
  'part-source': { initial: off },
  'part-station': { initial: off },
  'part-merge': { initial: off },
  'part-arm': { initial: off },
  'part-stock': { initial: off },
  'part-exit': { initial: off },
};
