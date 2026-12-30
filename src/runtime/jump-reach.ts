/**
 * Aide au saut de l'éditeur (lot P-1, docs/73) : ce que R-01 peut atteindre depuis une surface,
 * à pied, d'un saut simple (un appui) ou d'un saut chargé, d'après les constantes du moteur (terrain.ts,
 * robot.ts). Calcul pur, sans rendu : l'éditeur en tire des traits colorés et des cotes.
 *
 * Prudent : un trajet marqué possible l'est au jeu (le robot part du bord, sans élan de travers).
 */
import { collisionBodies, worldBox } from '../content/collision-bodies';
import type { Entity } from '../content/room';
import { robotDimensions } from './robot';
import { GRAVITY, isSlope, JUMP_CHARGE, JUMP_HEIGHT, STEP_HEIGHT } from './terrain';

/** How R-01 goes up from the lower surface to the higher one. */
export type Climb = 'walk' | 'hop' | 'charged' | 'none';

/** A walkable top: its rectangle (x0, x1, z0, z1) and its height. */
export interface Top {
  readonly id: string;
  readonly x0: number;
  readonly x1: number;
  readonly z0: number;
  readonly z1: number;
  readonly y: number;
  /** Height of its underside (what it stands on is at most this high). */
  readonly bottom: number;
}

export interface JumpLink {
  /** The other surface (`floor` for the floor under the selection). */
  readonly to: string;
  /** Closest points of the two edges, in room coordinates (from the selection to the other). */
  readonly from: readonly [number, number, number];
  readonly end: readonly [number, number, number];
  /** Height of the other surface minus the selection's (m), and the gap between their edges (m). */
  readonly rise: number;
  readonly gap: number;
  /** Going up (from the lower to the higher), and going down. */
  readonly up: Climb;
  readonly down: boolean;
}

/** Horizontal speed used for the reach (m/s): a little under top speed, as at take-off. */
const SPEED = robotDimensions.speed * 0.9;
/** Gap the tracks bridge while driving (the footprint still rests on one side). */
const WALK_GAP = robotDimensions.radius * 1.5;
/** Neighbours looked at: tops whose edges are this close, and this far above or below. */
const NEAR = 1.6;
const SPAN = 1.2;
const MOST = 6;

/** How the level has R-01 drive (`robot-drive.ts`): shares of its usual speed and jump. */
export interface Leap { readonly speed: number; readonly jump: number }
const USUAL: Leap = { speed: 1, jump: 1 };

/** Margin kept under the engine's limits: a ledge right at them is missed now and then. */
const MARGIN = 0.02;

/** Distance travelled in a jump `height` high before landing `rise` higher (lands a step under its top). */
export function jumpReach(height: number, rise: number, scale = 1, pace = 1) {
  const land = rise - STEP_HEIGHT + MARGIN;
  if (land > height + 1e-9) return -1;
  const v = Math.sqrt(2 * GRAVITY * height);
  return SPEED * scale * pace * (v / GRAVITY + Math.sqrt(2 * Math.max(0, height - land) / GRAVITY));
}

/** How the robot climbs `rise` metres over a gap `gap` metres wide (rise ≥ 0). */
export function climb(rise: number, gap: number, scale = 1, { speed, jump }: Leap = USUAL): Climb {
  if (rise <= STEP_HEIGHT + 1e-9 && gap <= WALK_GAP * scale) return 'walk';
  if (gap <= jumpReach(JUMP_HEIGHT * jump, rise, scale, speed) + 1e-9) return 'hop';
  if (gap <= jumpReach(JUMP_CHARGE.max * jump, rise, scale, speed) + 1e-9) return 'charged';
  return 'none';
}

/** Can the robot get down `drop` metres (≥ 0) over a gap `gap` wide (a charged jump at most)? */
export function descend(drop: number, gap: number, scale = 1, { speed, jump }: Leap = USUAL) {
  return gap <= WALK_GAP * scale || gap <= jumpReach(JUMP_CHARGE.max * jump, -drop, scale, speed) + 1e-9;
}

const HIDDEN = new Set(['wall', 'ceiling', 'lintel', 'door', 'light', 'trigger']);

/** The top of an entity the robot can stand on, or undefined (walls, ceilings, slopes, rods). */
export function topOf(entity: Entity, at: readonly number[] = entity.position): Top | undefined {
  if (!entity.solid || isSlope(entity) || (entity.structure && HIDDEN.has(entity.structure))) return undefined;
  const [w, h, d] = entity.size;
  if (Math.min(w, d) < 0.12) return undefined;
  return { id: entity.id, x0: at[0]! - w / 2, x1: at[0]! + w / 2, z0: at[2]! - d / 2, z1: at[2]! + d / 2, y: at[1]! + h / 2, bottom: at[1]! - h / 2 };
}

/**
 * The tops of an entity as the physics sees it: one per collision box (a platform's decks, its
 * railings are too thin to stand on), or its world box when turned freely.
 */
export function topsOf(entity: Entity): Top[] {
  const bodies = entity.angle ? [{ ...entity, ...worldBox(entity) } as Entity] : collisionBodies([entity]);
  return bodies.map(body => topOf(body)).filter((top): top is Top => top !== undefined);
}

/** The highest top of an entity (what the jump aid measures from), or undefined. */
export function mainTop(entity: Entity): Top | undefined {
  return topsOf(entity).reduce<Top | undefined>((best, top) => (!best || top.y > best.y ? top : best), undefined);
}

/** Closest points of two intervals: where each one is nearest the other. */
function closest(a0: number, a1: number, b0: number, b1: number): [number, number] {
  if (a1 < b0) return [a1, b0];
  if (b1 < a0) return [a0, b1];
  const middle = (Math.max(a0, b0) + Math.min(a1, b1)) / 2;
  return [middle, middle];
}

/** The link between two tops (from `a`, the selection, to `b`). */
export function linkOf(a: Top, b: Top, scale = 1, leap?: Leap): JumpLink {
  const [ax, bx] = closest(a.x0, a.x1, b.x0, b.x1);
  const [az, bz] = closest(a.z0, a.z1, b.z0, b.z1);
  const gap = Math.hypot(bx - ax, bz - az);
  const rise = b.y - a.y;
  return {
    to: b.id, from: [ax, a.y, az], end: [bx, b.y, bz],
    rise, gap, up: climb(Math.abs(rise), gap, scale, leap), down: descend(Math.abs(rise), gap, scale, leap),
  };
}

/**
 * The links of a selected top: to the floor under it (when it is raised above it) and to the nearest tops
 * around it (at most six, edges at most 1,6 m apart, ±1,2 m high). `toward` places the floor link
 * on the edge facing it (the camera, say). `scale`: R-01's size in the level (`robotScale`); `leap`, how it drives there.
 */
export function jumpLinks(selected: Top, entities: readonly Entity[], toward?: readonly number[], scale = 1, leap?: Leap): JumpLink[] {
  const links: JumpLink[] = [];
  const tops = entities.filter(entity => entity.id !== selected.id).flatMap(entity => topsOf(entity).map(top => ({ entity, top })));
  // The floor under the selection: the highest top under its footprint (a storey's floor, a
  // raised room, a table), the base floor (0) when there is none.
  let under = 0;
  for (const { top } of tops) {
    if (top.y > selected.bottom + 0.01) continue;
    const overlap = top.x0 < selected.x1 && selected.x0 < top.x1 && top.z0 < selected.z1 && selected.z0 < top.z1;
    if (overlap) under = Math.max(under, top.y);
  }
  for (const { entity, top } of tops) {
    if (entity.structure === 'floor' || top.y < under + 0.02 || Math.abs(top.y - selected.y) > SPAN) continue;
    // A top under the selection, or over it: what the robot stands on or under, not a jump.
    const overlap = top.x0 < selected.x1 && selected.x0 < top.x1 && top.z0 < selected.z1 && selected.z0 < top.z1;
    if (overlap) continue;
    // Floors and slabs (a room wide or more): the floor, not a block to jump onto.
    if (Math.min(top.x1 - top.x0, top.z1 - top.z0) > 2.5) continue;
    const link = linkOf(selected, top, scale, leap);
    if (link.gap <= NEAR) links.push(link);
  }
  links.sort((a, b) => a.gap - b.gap || Math.abs(a.rise) - Math.abs(b.rise));
  // One link per object: its nearest surface (the decks of a platform are one object).
  const seen = new Set<string>();
  const near = links.filter(link => !seen.has(link.to) && seen.add(link.to)).slice(0, MOST);
  if (selected.y - under > STEP_HEIGHT) {
    // From the floor, at the middle of the edge that faces `toward` (the room's floor is at 0).
    const cx = (selected.x0 + selected.x1) / 2;
    const cz = (selected.z0 + selected.z1) / 2;
    const [tx, tz] = toward ? [toward[0]!, toward[2]!] : [cx, selected.z1 + 1];
    const alongX = Math.abs(tx - cx) * (selected.z1 - selected.z0) > Math.abs(tz - cz) * (selected.x1 - selected.x0);
    const edge: [number, number] = alongX ? [tx > cx ? selected.x1 : selected.x0, cz] : [cx, tz > cz ? selected.z1 : selected.z0];
    near.unshift({
      to: 'floor', from: [edge[0], selected.y, edge[1]], end: [edge[0], under, edge[1]],
      rise: under - selected.y, gap: 0, up: climb(selected.y - under, 0, 1, leap), down: true,
    });
  }
  return near;
}

/** Colours of the links (r, g, b in 0..1) and the words of their labels. */
export const CLIMB_COLOURS: Record<Climb, readonly [number, number, number]> = {
  walk: [0.2, 0.78, 0.35],
  hop: [0.2, 0.78, 0.35],
  charged: [1, 0.6, 0.1],
  none: [0.92, 0.22, 0.2],
};

const cm = (metres: number) => `${Math.round(Math.abs(metres) * 100)} cm`;

/** Short label of a link: height and gap seen from the selection, and how the robot climbs from the lower surface. */
export function linkLabel(link: JumpLink) {
  const how = link.up === 'walk' ? 'à pied' : link.up === 'hop' ? 'montée : saut simple' : link.up === 'charged' ? 'montée : saut chargé' : link.down ? 'trop haut pour y monter' : 'trop loin';
  const height = Math.abs(link.rise) < 0.01 ? 'même hauteur' : `${link.rise > 0 ? '↑' : '↓'} ${cm(link.rise)}`;
  return link.gap < 0.01 ? `${height} · ${how}` : `${height} · ↔ ${cm(link.gap)} · ${how}`;
}
