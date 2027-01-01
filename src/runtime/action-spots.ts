import { manyTurns } from '../content/hand-traits';
import { ports, type Entity } from '../content/room';
import { inspectable } from './affordance';
import type { World } from './world';

/** What a button on a thing does (TACTILE-1, ADR 0214): E on it, G, or R and T on the held one. */
export type SpotAct = 'throw' | 'use' | 'back' | 'grip' | 'drop' | 'turn-left' | 'turn-right';

export interface ActionSpot {
  readonly entity: Entity;
  readonly act: SpotAct;
  /** The word on the button. */
  readonly verb: string;
}

/** Buttons at once on the things E acts on; the others in reach keep a dot. */
export const MAX_SPOTS = 3;
/** Beyond the reach and up to here, a thing R-01 could act on shows a dot (metres). */
export const NEAR_RANGE = 1.5;

const VERBS: Readonly<Partial<Record<NonNullable<Entity['mechanism']>['type'], string>>> = {
  switch: 'Appuyer', 'timed-button': 'Appuyer', 'step-button': 'Appuyer', counter: 'Appuyer',
  lever: 'Régler', crank: 'Tourner', selector: 'Choisir', keypad: 'Composer', 'ai-console': 'Ouvrir',
  item: 'Prendre', exit: 'Sortir', speaker: 'Écouter',
};

/** What E does on a target, in one word. */
export function useVerb(world: World, entity: Entity): string {
  const mechanism = entity.mechanism;
  if (!mechanism || !ports[mechanism.type].interactive || mechanism.type === 'push-block') return 'Lire';
  if (world.terminals?.of(entity.id)) return 'Ouvrir';
  if (mechanism.type === 'terminal') return mechanism.grid ? 'Jouer' : mechanism.circuit ? 'Câbler' : mechanism.table ? 'Monter' : 'Répondre';
  if (mechanism.type === 'socket') return world.active(entity.id) ? 'Reprendre' : 'Insérer';
  if (mechanism.type === 'photo-projector') return world.slideDisk(entity.id) ? 'Reprendre' : 'Insérer';
  if (mechanism.type === 'exit' && !world.canExit(entity)) return 'Verrouillé';
  if (mechanism.type === 'selector' && mechanism.face) return 'Tourner';
  if (mechanism.type === 'z-pet') return 'Caresser';
  if (mechanism.type === 'clerk') { const phase = world.clerk(entity.id)?.phase; return phase === 'check' ? 'Insister' : phase === 'open' ? 'Redemander' : 'Présenter'; }
  return VERBS[mechanism.type] ?? 'Utiliser';
}

/**
 * A thing R-01 only pushes: nothing on the screen says so, neither button, dot nor words (greg,
 * 2026-12-22); driving into it or E pushes it as before. One that can also be read or taken keeps
 * that button.
 */
export const pushOnly = (entity: Entity) => entity.mechanism?.type === 'push-block' && !inspectable(entity);

const isControl = (entity: Entity) => entity.mechanism !== undefined && ports[entity.mechanism.type].interactive === true;

/** One action and nothing to read: usable from the robot view too, where no panel opens. */
const direct = (world: World, entity: Entity) =>
  !pushOnly(entity) && !world.terminals?.of(entity.id) && !inspectable(entity) && world.affordance(entity.id)?.kind === 'direct';

/** What E does in the robot view of a level with no camera: the chosen target, else the first thing that needs no panel. */
export const robotTarget = (world: World, targets: readonly Entity[], target?: Entity) =>
  [...(target ? [target] : []), ...targets].find(entity => direct(world, entity));

/**
 * The buttons to show on the things around R-01, the chosen target first, and the dots on those it
 * could use from closer. In the robot view E takes a photo, so only what needs no panel is offered.
 */
export function actionSpots(world: World, options: { readonly targets: readonly Entity[]; readonly target?: Entity; readonly firstPerson: boolean }) {
  const buttons: ActionSpot[] = [];
  // MAINS-2: one « Poser » a thing held, the last taken first (G puts that one down).
  const held = world.heldObjects;
  for (let i = held.length - 1; i >= 0; i--) buttons.push({ entity: held[i]!, act: 'drop', verb: 'Poser' });
  // MAINS-8: held, « Lancer » charges the throw of the last thing taken.
  const throwable = world.throwable;
  if (throwable) buttons.push({ entity: throwable, act: 'throw', verb: 'Lancer' });
  const dragged = world.dragged?.entity;
  if (dragged) buttons.push({ entity: dragged, act: 'drop', verb: 'Lâcher' });
  const turning = held.length ? world.turning : undefined;
  if (turning) buttons.push({ entity: turning, act: 'turn-left', verb: 'Tourner à gauche' }, { entity: turning, act: 'turn-right', verb: 'Tourner à droite' });
  const { target } = options;
  const ordered = target ? [target, ...options.targets.filter(entity => entity !== target)] : options.targets;
  const usable = ordered.filter(entity => !held.includes(entity) && entity !== dragged && !pushOnly(entity) && (!options.firstPerson || direct(world, entity)));
  for (const entity of usable.slice(0, MAX_SPOTS)) buttons.push({ entity, act: 'use', verb: useVerb(world, entity) });
  // MAINS-7: a crank of several turns, a selector with its names, goes both ways, as long as its button is held.
  const wheel = usable.slice(0, MAX_SPOTS).find(entity => manyTurns(entity));
  if (wheel) buttons.push({ entity: wheel, act: 'back', verb: 'Autre sens' });
  const grip = world.gripTarget;
  if (grip) buttons.push({ entity: grip, act: 'grip', verb: grip.grippable ? 'Saisir' : 'Traîner' });
  const shown = new Set(buttons.map(spot => spot.entity.id));
  const dots = usable.slice(MAX_SPOTS).filter(entity => !shown.has(entity.id));
  for (const entity of nearThings(world)) if (!shown.has(entity.id) && !dots.includes(entity)) dots.push(entity);
  return { buttons, dots: dots.slice(0, MAX_SPOTS) };
}

const candidates = new WeakMap<World, readonly Entity[]>();

/** Controls and things to take a little too far, or not in front of the gripper; seen from the head, nearest first. */
function nearThings(world: World): Entity[] {
  let list = candidates.get(world);
  if (!list) candidates.set(world, list = world.room.entities.filter(entity => (isControl(entity) && !pushOnly(entity)) || entity.grippable));
  const [x, y, z] = world.player;
  const eye: Entity['position'] = [x, y + world.size.eyeHeight, z];
  const found: { entity: Entity; distance: number }[] = [];
  for (const entity of list) {
    if (world.heldObjects.includes(entity) || ((!isControl(entity) || pushOnly(entity)) && !world.can('gripper')) || !world.visible(entity)) continue;
    const point = world.position(entity);
    const distance = Math.hypot(point[0] - eye[0], point[1] - eye[1], point[2] - eye[2]);
    if (distance <= NEAR_RANGE * world.size.scale && world.obstruction(eye, point, 0, entity.id, 'opaque') >= 1) found.push({ entity, distance });
  }
  return found.sort((a, b) => a.distance - b.distance).map(({ entity }) => entity);
}
