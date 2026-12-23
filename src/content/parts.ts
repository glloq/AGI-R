/**
 * Pieces of the production lines (lot USINE-1, docs/161, ADR 0233): what a source may let fall, and
 * how a junction lets them in. Shared by the schema, the simulation and the drawing.
 */
/** The Lab's basic shapes that stand on a belt (geometry/primitives.ts, without the plane, the rings, the tube and the low-poly sphere), and what a grinder makes of them. */
export const PART_SHAPES = ['cube', 'cylinder', 'cone', 'frustum', 'prism', 'pyramid', 'icosphere', 'polygon', 'granules'] as const;
export type PartShape = (typeof PART_SHAPES)[number];
export const PART_MERGE_MODES = ['alternate', 'arrival', 'straight'] as const;
/** How a piece goes through a machine: stopped in its middle, fallen into it from above, on the move from end to end, pushed off its belt to the back of the machine, or lifted to a belt above, ahead of it. */
export const PART_PASSAGES = ['stop', 'top', 'through', 'push', 'lift'] as const;
/** What a machine leaves on a piece, seen until something else is made of it (a hole, an engraving, a label, a weld). */
export const PART_MARKS = ['hole', 'engraving', 'label', 'weld'] as const;
export type PartMark = (typeof PART_MARKS)[number];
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
/** Shares of the cycle of an arm: reaching the piece, taking it, over the pile, letting go, back. */
export const ARM_STEPS = { reach: 0.3, take: 0.38, over: 0.72, drop: 0.8 } as const;
