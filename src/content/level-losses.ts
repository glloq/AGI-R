import { levelWithout } from './level-journey';
import { strings } from './level-means';
import { WALK } from './level-play-checks';
import { levelPassages, passageWords } from './level-passages';
import { roomAtPoint } from './floor-plan';
import { stairsShape, storeyElevation } from './floor-plan-storeys';
import { walkSteps } from './reactions';
import type { Entity, Room } from './room';

/**
 * What the player may lose for good and cannot do without (docs/240): a key left behind a way that
 * only goes down, a crate pushed where nobody reaches it any more, a key the hands have no room for.
 *
 * An object is needed when the level no longer ends without it (`levelWithout`). Only what is sure is
 * said: silent does not mean that nothing can be lost. Pure: read from the room, never stored; the
 * game never imports it.
 */
export interface LevelLoss { readonly entity: string; readonly text: string }

/** What R-01 carries at most (`INVENTORY_CAPACITY` of the world; a test compares). */
export const CARRIED_MAX = 4;
/** Grid (m) of the places looked at over a hole. */
const GRID = 0.1;

type Rect = { readonly x0: number; readonly x1: number; readonly z0: number; readonly z1: number };
const rectOf = ({ position: [x, , z], size: [w, , d] }: Pick<Entity, 'position' | 'size'>): Rect => ({ x0: x - w / 2, x1: x + w / 2, z0: z - d / 2, z1: z + d / 2 });
const meet = (a: Rect, b: Rect) => a.x0 < b.x1 && b.x0 < a.x1 && a.z0 < b.z1 && b.z0 < a.z1;
const away = (rect: Rect, x: number, z: number) => Math.hypot(Math.max(rect.x0 - x, 0, x - rect.x1), Math.max(rect.z0 - z, 0, z - rect.z1));
const weightOf = (entity: Entity) => (entity.mechanism?.type === 'push-block' ? entity.mechanism.weight : 0);

export function levelLosses(room: Room): LevelLoss[] {
  const plan = room.floorPlan;
  if (!plan) return [];
  const without = new Map<string, ReturnType<typeof levelWithout>>();
  const less = (id: string) => { if (!without.has(id)) without.set(id, levelWithout(room, id)); return without.get(id); };
  const needed = (id: string) => less(id)?.ends === false;
  const losses: LevelLoss[] = [];
  const reactions = (room.reactions ?? []).filter(reaction => reaction.enabled !== false);
  const steps = reactions.flatMap(reaction => [...walkSteps(reaction.do)].map(({ step }) => step));

  // Keys, fuses, modules: what a socket waits for.
  const items = room.entities.filter(entity => entity.mechanism?.type === 'item' && !entity.mechanism.carry);
  const wanted = new Set(room.entities.flatMap(entity => (entity.mechanism?.type === 'socket' ? [entity.mechanism.item] : [])));
  // A terminal gives or takes an object: where it is, nobody knows.
  const given = strings(room.terminals ?? []);
  const useless = items.filter(entity => entity.mechanism?.type === 'item' && !entity.mechanism.disk && !wanted.has(entity.id) && !given.has(entity.id));
  for (const { id, label } of items) {
    if (!wanted.has(id) || given.has(id) || !needed(id)) continue;
    const leaves = less(id)!.leaves;
    if (leaves) losses.push({ entity: id, text: `« ${label} » peut rester derrière : R-01 peut partir sans (${leaves.name ?? passageWords[leaves.kind]}) et ne plus revenir la prendre. Sans elle, le niveau ne se finit pas. Prévoyez un retour, ou posez-la après ce passage.` });
    else if (useless.length >= CARRIED_MAX) losses.push({ entity: id, text: `« ${label} » peut devenir impossible à prendre : R-01 porte ${CARRIED_MAX} objets au plus, et ${useless.length} autres ne se posent nulle part (« ${useless[0]!.label} »…). Retirez-en, ou donnez-leur un socle.` });
  }

  // Crates: what a weight plate waits for.
  const blocks = room.entities.filter(entity => entity.mechanism?.type === 'push-block');
  if (!blocks.length) return losses;
  // « Remettre à sa place », by its name or through a block that is told which one; a robot that brings it.
  const placed = new Set(steps.flatMap(step => (step.do === 'place-block' ? [step.entity] : step.do === 'courier' && step.load !== undefined ? [step.load] : [])));
  if (placed.size) for (const step of steps) if (step.do === 'call') strings(step.with ?? [], placed);
  const total = blocks.reduce((sum, block) => sum + weightOf(block), 0);
  const plates = room.entities.filter(entity => entity.mechanism?.type === 'weight-plate');
  for (const block of blocks) {
    if (placed.has(block.id)) continue;
    const plate = plates.find(({ id, mechanism, ...at }) => mechanism?.type === 'weight-plate' && total - weightOf(block) < mechanism.threshold && total >= mechanism.threshold
      // One that stands on it from the start has done its work, or is there to be taken off.
      && !meet(rectOf(at), rectOf(block)) && needed(id));
    if (!plate) continue;
    const hole = darkHole(room, block);
    const back = 'Un bouton qui lance « Remettre à sa place » (Orchestrer) évite de recommencer le niveau.';
    const way = hole ? undefined : outOfWay(room, block, plate);
    if (hole) losses.push({ entity: block.id, text: `« ${block.label} » peut finir dans « ${hole.label} », où R-01 ne l’atteint plus. Sans elle, « ${plate.label} » ne s’active pas et le niveau ne se finit pas. ${back}` });
    else if (way === 'narrow') losses.push({ entity: block.id, text: `« ${block.label} » (${Math.round(Math.min(block.size[0], block.size[2]) * 100)} cm) est trop large pour les portes qui mènent à « ${plate.label} » : le niveau ne peut pas se finir. Élargissez un passage, ou réduisez-la.` });
    else if (way === 'falls') losses.push({ entity: block.id, text: `« ${block.label} » peut tomber à l’étage du dessous, et R-01 ne peut pas la remonter jusqu’à « ${plate.label} » : le niveau ne se finirait plus. ${back}` });
  }
  return losses;
}

const roomOf = (room: Room, { position: [x, y, z], size: [, h] }: Entity) => roomAtPoint(room.floorPlan!, x, y - h / 2 + 0.05, z)?.id;
/** What moves crates by itself, or takes R-01 and a crate up. */
const carrier = (entity: Entity) => Boolean(entity.route || entity.spring || entity.courier) || ['elevator', 'conveyor'].includes(entity.mechanism?.type ?? '') || entity.shape === 'ramp' || entity.shape === 'curve';

/**
 * A hole into the dark, in the room of the crate, wide enough to keep it: R-01 falls at its edge, the
 * crate slides on over it. Lost where no arm reaches, from the edge or from what stands in the hole.
 */
function darkHole(room: Room, block: Entity): Entity | undefined {
  const reach = Math.max(WALK.reach * (room.robotScale ?? 1), Math.max(block.size[0], block.size[2]) / 2 + 0.25) + 0.1;
  const home = roomOf(room, block);
  return room.entities.find(hole => {
    if (hole.mechanism?.type !== 'zone' || !hole.mechanism.pit || home === undefined || roomOf(room, hole) !== home) return false;
    const rect = rectOf(hole);
    if (rect.x1 - rect.x0 <= 2 * reach || rect.z1 - rect.z0 <= 2 * reach) return false;
    // What R-01 may stand on over it: every solid but the floor, wherever its route takes it.
    const decks = room.entities.filter(entity => entity.solid && entity !== block && !entity.structure).flatMap(entity => {
      const own = rectOf(entity);
      return [own, ...(entity.route?.points ?? []).map(([dx, , dz]) => ({ x0: Math.min(own.x0, own.x0 + dx), x1: Math.max(own.x1, own.x1 + dx), z0: Math.min(own.z0, own.z0 + dz), z1: Math.max(own.z1, own.z1 + dz) }))];
    }).filter(deck => meet(deck, rect));
    for (let x = rect.x0 + reach; x <= rect.x1 - reach; x += GRID) for (let z = rect.z0 + reach; z <= rect.z1 - reach; z += GRID) if (decks.every(deck => away(deck, x, z) > reach)) return true;
    return false;
  });
}

/** The rooms where R-01 may bring the crate, from `home`: every doubtful way counts, whatever has to open. */
function pushedTo(room: Room, block: Entity, home: string): Set<string> {
  const plan = room.floorPlan!;
  const narrow = Math.min(block.size[0], block.size[2]);
  const storeyOf = (id: string) => plan.rooms.find(item => item.id === id)?.storey ?? 0;
  const ductOf = (id: string) => (id.startsWith('duct:') ? plan.ducts.find(duct => duct.id === id.split(':')[1]) : undefined);
  // Tried in the engine: a pushed crate stops at the first step, but one that slides down slopes.
  const climbs = block.physics?.slide === true || block.hold?.how === 'drag' || plan.stairs.some(stairs => stairs.belt);
  const passages = levelPassages(room).filter(({ from, to, width }) => (width === undefined || block.colliders || narrow <= width) && ![from, to].some(id => { const duct = ductOf(id); return duct !== undefined && (duct.width ?? Infinity) < narrow; }));
  const found = new Set([home]);
  for (const at of found) for (const { kind, from, to, oneWay } of passages) {
    const next = from === at ? to : to === at && !oneWay ? from : undefined;
    if (next === undefined || (kind === 'stairs' && !climbs && storeyOf(next) > storeyOf(at))) continue;
    found.add(next);
  }
  return found;
}

/** Why the crate never comes to its plate, or may stop coming to it: a door too narrow, a floor it falls from. */
function outOfWay(room: Room, block: Entity, plate: Entity): 'narrow' | 'falls' | undefined {
  const plan = room.floorPlan!;
  const [home, goal] = [roomOf(room, block), roomOf(room, plate)];
  // In R-01's hands, it goes wherever he goes.
  if (home === undefined || goal === undefined || block.grippable) return undefined;
  if (!pushedTo(room, block, home).has(goal)) {
    const wider = { ...block, size: [0.01, block.size[1], 0.01] } as Entity;
    return pushedTo(room, wider, home).has(goal) ? 'narrow' : undefined;
  }
  if (room.entities.some(carrier)) return undefined;
  const wide = Math.max(block.size[0], block.size[2]);
  const at = (x: number, y: number, z: number) => roomAtPoint(plan, x, y + 0.1, z)?.id;
  const under: (string | undefined)[] = [];
  for (const well of plan.wells ?? []) {
    const floor = storeyElevation(plan, well.storey);
    if (!well.rail && wide < Math.min(well.width, well.depth) && at(well.x + well.width / 2 + 0.05, floor, well.z) === home) under.push(at(well.x, storeyElevation(plan, well.storey - 1), well.z));
  }
  for (const stairs of plan.stairs) {
    const { cage, top, bottom, rise } = stairsShape(plan, stairs);
    if (!cage && wide < stairs.width && at(top[0], bottom + rise, top[1]) === home) under.push(at(stairs.x, bottom, stairs.z));
  }
  return under.some(id => id !== undefined && id !== home && !pushedTo(room, block, id).has(goal)) ? 'falls' : undefined;
}
