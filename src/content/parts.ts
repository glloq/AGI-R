/**
 * Pieces of the production lines (lot USINE-1, docs/161, ADR 0233): what a source may let fall, and
 * how a junction lets them in. Shared by the schema, the simulation and the drawing.
 */
/** The Lab's basic shapes that stand on a belt (geometry/primitives.ts, without the plane, the rings, the tube and the low-poly sphere), and what a grinder makes of them. */
export const PART_SHAPES = ['cube', 'cylinder', 'cone', 'frustum', 'prism', 'pyramid', 'icosphere', 'polygon', 'granules'] as const;
export type PartShape = (typeof PART_SHAPES)[number];
/** The sources that stand on the floor, astride the belt, and let their pieces fall from inside them: how high, as a share of their box. The others let them fall from under them. */
const MOUTHS: Readonly<Partial<Record<string, number>>> = { 'cube-molder': 0.65 };
interface Mouthed { readonly model?: string | undefined; readonly size: readonly number[]; readonly mechanism?: { readonly type: string } | undefined }
export const standing = ({ model, mechanism }: Pick<Mouthed, 'model' | 'mechanism'>) => mechanism?.type === 'part-source' && !!model && model in MOUTHS;
/** Where the pieces of a source leave it, from its middle (m, negative below). */
export const mouthOf = (source: Mouthed) => ((standing(source) ? MOUTHS[source.model!]! : 0) - 0.5) * source.size[1]!;
export const PART_MERGE_MODES = ['alternate', 'arrival', 'straight'] as const;
/** How a piece goes through a machine: stopped in its middle, fallen into it from above, on the move from end to end, pushed off its belt to the back of the machine, lifted to a belt above, ahead of it, or (`wrap`) never in it: it wraps what a vehicle stopped in it carries. */
export const PART_PASSAGES = ['stop', 'top', 'through', 'push', 'lift', 'wrap'] as const;
/** What a machine leaves on a piece, seen until something else is made of it (a hole, an engraving, a label, a weld, two straps, a film, a screwed cap, a red cross). */
export const PART_MARKS = ['hole', 'engraving', 'label', 'weld', 'strap', 'film', 'cap', 'reject', 'pips'] as const;
export type PartMark = (typeof PART_MARKS)[number];
/** Whether a machine makes one piece of several: only one that stops them. */
export const gathers = ({ gather = 1, passage = 'stop' }: { readonly gather?: number | undefined; readonly passage?: string | undefined }) => (passage === 'stop' ? gather : 1);
/** How many pieces a machine makes of each one: only where they stop. */
export const spreads = ({ spread = 1, passage = 'stop' }: { readonly spread?: number | undefined; readonly passage?: string | undefined }) => (passage === 'stop' ? spread : 1);
/** One piece out of how many a machine that checks finds bad: only where each stops for itself. */
export const rejects = (mechanism: { readonly reject?: number | undefined; readonly gather?: number | undefined; readonly spread?: number | undefined; readonly passage?: string | undefined }) =>
  ((mechanism.passage ?? 'stop') === 'stop' && gathers(mechanism) === 1 && spreads(mechanism) === 1 ? mechanism.reject ?? 0 : 0);
/** What each mark is, in words. */
export const MARK_WORDS: Readonly<Record<PartMark, string>> = {
  hole: 'un trou percé', engraving: 'une gravure', label: 'une étiquette', weld: 'un cordon de soudure', strap: 'deux feuillards', film: 'un film', cap: 'un bouchon vissé', reject: 'une croix de rebut', pips: 'les points d’un dé',
};
/** The shapes that show it: flat on top, straight sides. */
export const MARKED_SHAPES: readonly PartShape[] = ['cube', 'cylinder', 'polygon'];
/** The way a pusher sends the pieces, by its quarter turns: its back (−z as modelled), as [x, z]. */
export const PUSH_WAYS = [[0, -1], [-1, 0], [0, 1], [1, 0]] as const;
/** Share of its time a pusher takes to push; the rest, it draws back. Past the edge of its box, how far it sends them (m). */
export const PUSHED = 0.6;
export const PUSH_PAST = 0.05;
/** The way a lift sends the pieces, by its quarter turns: its +x as modelled, as [x, z]; the band above, as a share of its height. */
export const LIFT_WAYS = [[1, 0], [0, -1], [-1, 0], [0, 1]] as const;
export const LIFT_HIGH = 0.73;
/** Where a lift has a piece at `share` of its time: how far up, then how far ahead (0 to 1). It comes back empty from two thirds on. */
const ease = (t: number) => { const c = Math.max(0, Math.min(1, t)); return c * c * (3 - 2 * c); };
export const liftAt = (share: number) => ({ up: ease((share - 0.08) / 0.36), ahead: ease((share - 0.44) / 0.18) });
/** As many pieces as the view draws in one lot (rendering/parts/lot.ts), all sources together. */
export const MAX_PARTS = 120;
/** The vehicles a zone may watch for instead of R-01. */
export const ZONE_VEHICLES = ['any', 'loaded', 'full', 'empty'] as const;

/** How far from the colour asked for a piece may be, on each of red, green and blue, for a zone to take it (0 to 255). */
export const SENSED_TINT = 40;

/** How a level that has such a machine reads as text. */
export const PART_MECHANISM = /"type":"part-(source|station|merge|arm|stock|exit)"/;
/** Whether a room document uses the production line (read as text, before validation). */
export const hasParts = (room: unknown) => PART_MECHANISM.test(JSON.stringify(room ?? null));

/** Models an arm may load: a place on the ground, a vehicle, a plain pallet (the inspector lists them). */
export const PALLET_CARRIERS: readonly string[] = ['pallet-place', 'pallet-agv', 'pallet-truck', 'pallet'];
/** Every place and vehicle an arm works with: what it fills, what it unloads, what brings it empty pallets. */
export const armPlaces = (arm: { readonly onto: readonly string[]; readonly from?: readonly string[] | undefined; readonly empties?: readonly string[] | undefined }) => [...arm.onto, ...arm.from ?? [], ...arm.empties ?? []];
/** Where an arm at `foot` puts its pieces down on a belt: the nearest point of its middle line, `size` off its ends; undefined out of its `reach`. */
export function beltSpot(foot: readonly number[], reach: number, belt: { readonly position: readonly number[]; readonly size: readonly number[]; readonly mechanism: { readonly axis: 'x' | 'z'; readonly curve?: unknown } }, size = 0.3): [number, number] | undefined {
  // Never on a turn: its pieces would meet those that come round it.
  if (belt.mechanism.curve) return undefined;
  const axis = belt.mechanism.axis === 'x' ? 0 : 2;
  const half = Math.max(0, belt.size[axis]! / 2 - size);
  const at: [number, number] = [belt.position[0]!, belt.position[2]!];
  at[axis / 2] = Math.max(belt.position[axis]! - half, Math.min(belt.position[axis]! + half, foot[axis]!));
  return Math.hypot(at[0] - foot[0]!, at[1] - foot[2]!) <= reach ? at : undefined;
}
/** Shares of the cycle of an arm: reaching the piece, taking it, over the pile, letting go, back. */
export const ARM_STEPS = { reach: 0.3, take: 0.38, over: 0.72, drop: 0.8 } as const;
