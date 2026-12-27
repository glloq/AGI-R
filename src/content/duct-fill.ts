import { ductName } from './duct-name';
import type { Entity } from './room';

/**
 * The two gauges and the insides of a duct (lot CONDUITS-2, note 36 of greg, 2026-12-16):
 * - « R-01 replié » (34 cm inside), the compact robot's: an air duct, a technical duct (cables and
 *   pipes) or the robot's own duct, lit by small LED points;
 * - « Tank levé » (60 cm inside), the robot standing on its tracks: technical, empty or with cables
 *   and/or pipes, with or without LED points.
 * The insides are decor of the plan (its `structure`, rebuilt with it): a few boxes gathered into one entity per
 * kind (cables, pipes, LEDs), never a light more; the LEDs glow by their surface (an emission), the
 * duct's own `light` stays the one that lights.
 */
export type DuctFill = 'cables' | 'pipes' | 'both';
export type DuctGauge = 'compact' | 'raised';

export const DUCT_GAUGES: Record<DuctGauge, { readonly label: string; readonly height: number; readonly help: string }> = {
  compact: { label: 'R-01 replié', height: 0.34, help: 'le gabarit du robot replié (34 cm à l’intérieur)' },
  raised: { label: 'Tank levé', height: 0.6, help: 'R-01 y passe debout sur ses chenilles (60 cm à l’intérieur)' },
};
/** The gauge of a duct of that inside height: the tank's from 45 cm (R-01 standing). */
export const ductGauge = (height: number): DuctGauge => (height >= 0.45 ? 'raised' : 'compact');

export const DUCT_FILLS: Record<DuctFill | 'none', string> = {
  none: 'Vide (aération)',
  cables: 'Câbles',
  pipes: 'Tuyaux',
  both: 'Câbles et tuyaux',
};

type Point = readonly [number, number];
type Side = { readonly axis: 'x' | 'z'; readonly from: Point; readonly to: Point };
type Piece = { readonly centre: readonly [number, number, number]; readonly size: readonly [number, number, number] };

const round = (value: number) => Math.round(value * 1000) / 1000;
/** Kept clear at each end of a side (its corners, mouths and joints): the inside's half-width and the shell. */
const CLEAR = 0.36;
const LED_STEP = 0.45;
const CABLE = { width: 0.08, height: 0.035, color: '#2b2f33' } as const;
const PIPE = { width: 0.07, color: '#8d969b' } as const;
const LED = { size: 0.035, color: '#9fe8ff', emission: 1.6 } as const;

/** The boxes of a duct's insides, side by side, before they are gathered into entities. */
export function fillPieces(sides: readonly Side[], levels: readonly number[], height: number, half: number, fill: DuctFill | undefined, leds: boolean) {
  const cables: Piece[] = [];
  const pipes: Piece[] = [];
  const points: Piece[] = [];
  sides.forEach((side, index) => {
    // A side that climbs keeps its ramp or stairs bare.
    const level = levels[index] ?? 0;
    if (Math.abs((levels[index + 1] ?? level) - level) > 1e-6) return;
    const [a, b] = side.axis === 'x' ? [side.from[0], side.to[0]] : [side.from[1], side.to[1]];
    const [low, high] = [Math.min(a, b) + CLEAR, Math.max(a, b) - CLEAR];
    if (high - low < 0.2) return;
    const across = side.axis === 'x' ? side.from[1] : side.from[0];
    const middle = (low + high) / 2;
    const length = high - low;
    const place = (offset: number, y: number, width: number, tall: number): Piece => side.axis === 'x'
      ? { centre: [round(middle), round(y), round(across + offset)], size: [round(length), tall, width] }
      : { centre: [round(across + offset), round(y), round(middle)], size: [width, tall, round(length)] };
    // Cables along the foot of one wall, pipes along the other, a little off the floor.
    if (fill === 'cables' || fill === 'both') cables.push(place(half - CABLE.width / 2 - 0.01, level + CABLE.height / 2, CABLE.width, CABLE.height));
    if (fill === 'pipes' || fill === 'both') pipes.push(place(-(half - PIPE.width / 2 - 0.01), level + 0.03 + PIPE.width / 2, PIPE.width, PIPE.width));
    if (leds) {
      const count = Math.max(1, Math.floor(length / LED_STEP));
      for (let step = 0; step < count; step++) {
        const along = low + (step + 0.5) * (length / count);
        const y = level + height - LED.size / 4;
        points.push(side.axis === 'x'
          ? { centre: [round(along), round(y), round(across)], size: [LED.size, LED.size / 2, LED.size] }
          : { centre: [round(across), round(y), round(along)], size: [LED.size, LED.size / 2, LED.size] });
      }
    }
  });
  return { cables, pipes, points };
}

/** Boxes gathered into entities of up to 12: their bounding box, each box a collider drawn alone. */
function gathered(pieces: readonly Piece[], base: (index: number) => Omit<Entity, 'position' | 'size'>): Entity[] {
  const entities: Entity[] = [];
  for (let start = 0, index = 0; start < pieces.length; start += 12, index++) {
    const chunk = pieces.slice(start, start + 12);
    const low = [0, 1, 2].map(axis => Math.min(...chunk.map(item => item.centre[axis]! - item.size[axis]! / 2)));
    const high = [0, 1, 2].map(axis => Math.max(...chunk.map(item => item.centre[axis]! + item.size[axis]! / 2)));
    const size = [0, 1, 2].map(axis => round(high[axis]! - low[axis]!)) as [number, number, number];
    const fraction = (value: number, axis: number) => Math.min(1, Math.max(0, (value - low[axis]!) / size[axis]!));
    entities.push({
      ...base(index),
      position: [0, 1, 2].map(axis => round((low[axis]! + high[axis]!) / 2)) as [number, number, number],
      size,
      ...(chunk.length > 1 ? {
        colliders: chunk.map(item => ({
          min: [0, 1, 2].map(axis => fraction(item.centre[axis]! - item.size[axis]! / 2, axis)) as [number, number, number],
          max: [0, 1, 2].map(axis => fraction(item.centre[axis]! + item.size[axis]! / 2, axis)) as [number, number, number],
        })),
      } : {}),
    } as Entity);
  }
  return entities;
}

/** The entities of a duct's insides (cables, pipes, LED points); none for an empty air duct. */
export function ductFillEntities(duct: { readonly id: string; readonly fill?: DuctFill | undefined; readonly leds?: true | undefined }, sides: readonly Side[], levels: readonly number[], height: number, half: number): Entity[] {
  if (!duct.fill && !duct.leds) return [];
  const { cables, pipes, points } = fillPieces(sides, levels, height, half, duct.fill, duct.leds === true);
  const id = (kind: string, index: number) => `plan-duct-${duct.id}-${kind}${index ? `-${index + 1}` : ''}`;
  return [
    ...gathered(cables, index => ({ id: id('cables', index), label: `Câbles · conduit ${ductName(duct.id)}`, structure: 'floor', solid: true, castShadow: false, color: CABLE.color, surface: { material: 'rubber-floor', tint: CABLE.color } } as Entity)),
    ...gathered(pipes, index => ({ id: id('pipes', index), label: `Tuyaux · conduit ${ductName(duct.id)}`, structure: 'floor', solid: true, castShadow: false, color: PIPE.color, surface: { material: 'brushed-metal', tint: PIPE.color } } as Entity)),
    ...gathered(points, index => ({ id: id('leds', index), label: `LED · conduit ${ductName(duct.id)}`, structure: 'ceiling', solid: true, castShadow: false, color: LED.color, surface: { material: 'plaster', tint: LED.color, emission: LED.emission } } as Entity)),
  ];
}
