import { storeyCount, storeyElevation } from './floor-plan-storeys';
import { reactionEntities, type Reaction } from './reactions';
import type { Entity, FloorPlan } from './room';
import type { WiringGraph } from './wiring-graph';

/*
 * The wiring of a level seen on its plan (lot PV-1, docs/91): the objects of the room as their
 * footprint from above, and the wires between them as lines. A logic block has no place in the
 * room (it stands « en coulisses »): a wire through blocks is drawn from the object it starts from
 * to each object it ends at, dashed. Pure: the atelier « Automatiser » draws it, tests read it.
 */

/** The storey whose floor is under a height of the world (15 cm of margin for its slab). */
export function storeyAt(plan: Pick<FloorPlan, 'rooms' | 'height'> & Partial<Pick<FloorPlan, 'storeys'>>, y: number): number {
  for (let storey = storeyCount(plan) - 1; storey > 0; storey--) {
    if (y >= storeyElevation(plan, storey) - 0.15) return storey;
  }
  return 0;
}

export type PlanMarkRole = 'sensor' | 'actuator' | 'both' | 'other';

/** An object of the room on the plan: its footprint, and its part in the wiring. */
export interface PlanMark {
  readonly id: string;
  readonly label: string;
  readonly x: number;
  readonly z: number;
  readonly width: number;
  readonly depth: number;
  readonly angle: number;
  readonly storey: number;
  /** The object's own colour (Construire draws it so). */
  readonly color: string;
  /** Wired: a sensor (it sends), an actuator (it receives), both, or `other` (linked to nothing). */
  readonly role: PlanMarkRole;
}

/** A wire between two objects of the room, maybe through logic blocks (`through`: their number). */
export interface PlanWire {
  readonly from: string;
  readonly to: string;
  readonly through: number;
}

/** Smallest footprint drawn (m): a button of 10 cm stays clickable. */
const MIN_SIDE = 0.3;

/**
 * The marks of the room: every object with a mechanism, and every solid object that is not part of
 * the building (the furniture gives the author his bearings). Logic blocks and plan pieces are left
 * out, unless wired (a door of the plan, its approach zone): the wiring often opens a door.
 */
export function planMarks(room: { readonly entities: readonly Entity[]; readonly floorPlan?: FloorPlan | undefined }, graph: Pick<WiringGraph, 'nodes' | 'edges'>): PlanMark[] {
  const backstage = new Set(graph.nodes.filter(node => node.backstage || node.role === 'logic').map(node => node.id));
  const sends = new Set(graph.edges.map(edge => edge.from));
  const receives = new Set(graph.edges.map(edge => edge.to));
  const plan = room.floorPlan;
  const marks: PlanMark[] = [];
  for (const entity of room.entities) {
    if (backstage.has(entity.id)) continue;
    // A piece of the building counts when it is wired (a door of the plan, its approach zone).
    const wired = sends.has(entity.id) || receives.has(entity.id);
    if (entity.structure !== undefined && !wired && entity.mechanism?.type !== 'door') continue;
    if (!entity.mechanism && !entity.solid) continue;
    const [x, y, z] = entity.position;
    const [width, height] = entity.size;
    const role: PlanMarkRole = sends.has(entity.id) && receives.has(entity.id) ? 'both' : sends.has(entity.id) ? 'sensor' : receives.has(entity.id) ? 'actuator' : 'other';
    marks.push({
      id: entity.id, label: entity.label ?? entity.id, x, z,
      width: Math.max(MIN_SIDE, width), depth: Math.max(MIN_SIDE, entity.size[2]), angle: entity.angle ?? 0,
      storey: plan ? storeyAt(plan, y - height / 2) : 0, color: entity.color ?? '#9aa0a4', role,
    });
  }
  return marks;
}

/**
 * The wires between objects of the room: a wire from an object to an object as it is, a wire into
 * a logic block followed through the blocks to every object they command. Each pair once.
 */
export function planWires(graph: Pick<WiringGraph, 'nodes' | 'edges'>): PlanWire[] {
  const backstage = new Set(graph.nodes.filter(node => node.backstage || node.role === 'logic').map(node => node.id));
  const out = new Map<string, string[]>();
  for (const edge of graph.edges) out.set(edge.from, [...(out.get(edge.from) ?? []), edge.to]);
  const wires = new Map<string, PlanWire>();
  for (const edge of graph.edges) {
    if (backstage.has(edge.from)) continue;
    // Through blocks, breadth first: the shortest way to each object gives its count of blocks.
    const seen = new Set<string>([edge.from]);
    let front: string[] = [edge.to];
    for (let depth = 0; front.length && depth < 32; depth++) {
      const next: string[] = [];
      for (const id of front) {
        if (seen.has(id)) continue;
        seen.add(id);
        if (!backstage.has(id)) {
          const key = `${edge.from}>${id}`;
          if (!wires.has(key)) wires.set(key, { from: edge.from, to: id, through: depth });
          continue;
        }
        next.push(...(out.get(id) ?? []));
      }
      front = next;
    }
  }
  return [...wires.values()];
}

/** The mark under a point of the ground on a storey: inside its footprint (turned), else the nearest within `reach` m. */
export function markAt(marks: readonly PlanMark[], storey: number, x: number, z: number, reach = 0.4): PlanMark | undefined {
  let best: PlanMark | undefined;
  let bestScore = Infinity;
  for (const mark of marks) {
    if (mark.storey !== storey) continue;
    const turn = (mark.angle * Math.PI) / 180;
    const dx = x - mark.x;
    const dz = z - mark.z;
    // Into the mark's own axes (the plan draws it turned by -angle on screen, the ground by +angle).
    const u = dx * Math.cos(turn) - dz * Math.sin(turn);
    const v = dx * Math.sin(turn) + dz * Math.cos(turn);
    const outside = Math.max(0, Math.abs(u) - mark.width / 2) + Math.max(0, Math.abs(v) - mark.depth / 2);
    if (outside > reach) continue;
    // Inside: the smallest wins (a button on a desk); outside: the nearest.
    const score = outside > 0 ? 1000 + outside : mark.width * mark.depth;
    if (score < bestScore) { bestScore = score; best = mark; }
  }
  return best;
}

/**
 * A reaction on the plan (lot PV-2): the objects that start it (its triggers) and the ones it
 * reads or commands (conditions, actions), and a wire from each of the first to each of the others.
 */
export function reactionWires(reaction: Pick<Reaction, 'when' | 'if' | 'do'>): { readonly from: readonly string[]; readonly to: readonly string[]; readonly wires: readonly PlanWire[] } {
  const from = [...new Set(reaction.when.flatMap(trigger => ('entity' in trigger ? [trigger.entity] : [])))];
  const to = [...reactionEntities(reaction)].filter(id => !from.includes(id));
  return { from, to, wires: from.flatMap(source => to.map(target => ({ from: source, to: target, through: 0 }))) };
}

/** A point of the level's route on the plan (lot PV-4): the start, then each objective's object. */
export interface RouteMark {
  /** `start`, or the id of the objective step. */
  readonly id: string;
  /** « D » for the start, else the step's number. */
  readonly text: string;
  readonly x: number;
  readonly z: number;
  readonly storey: number;
  /** The object a step watches (absent for the start). */
  readonly entity?: string;
}

/**
 * The route of a level on its plan (lot PV-4, docs/91): where R-01 starts (its capsule when it
 * starts in one), then the object of each objective step in order. A step whose object is gone is
 * left out (the tab says it).
 */
export function levelRoute(room: { readonly entities: readonly Entity[]; readonly spawn: readonly number[]; readonly floorPlan?: FloorPlan | undefined; readonly objectives?: { readonly steps: readonly { readonly id: string; readonly signal: string }[] } | undefined }): RouteMark[] {
  const plan = room.floorPlan;
  const storeyOfY = (y: number) => (plan ? storeyAt(plan, y) : 0);
  const capsule = room.entities.find(entity => entity.mechanism?.type === 'capsule' && (entity.mechanism as { start?: boolean }).start);
  const start = capsule ? capsule.position : room.spawn;
  const marks: RouteMark[] = [{ id: 'start', text: 'D', x: start[0]!, z: start[2]!, storey: storeyOfY(capsule ? capsule.position[1] - capsule.size[1] / 2 : start[1]!) }];
  (room.objectives?.steps ?? []).forEach((step, index) => {
    const entity = room.entities.find(item => item.id === step.signal);
    if (!entity) return;
    marks.push({ id: step.id, text: String(index + 1), x: entity.position[0], z: entity.position[2], storey: storeyOfY(entity.position[1] - entity.size[1] / 2), entity: entity.id });
  });
  return marks;
}
