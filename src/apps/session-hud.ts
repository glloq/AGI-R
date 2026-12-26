import { capsuleRecharges } from '../content/capsule';
import type { Entity } from '../content/room';
import { ports } from '../content/room';
import { pushOnly } from '../runtime/action-spots';
import type { World } from '../runtime/world';

/** What the status line needs besides the world: view mode, photo and projector state. */
export interface StatusState {
  /** A phone (TACTILE-2): no keys to name. */
  readonly touch?: boolean;
  readonly firstPerson: boolean;
  readonly captureFailed: boolean;
  /** Photos taken so far (0: none to project). */
  readonly photos: number;
  readonly projecting: boolean;
  /** Projector throw ratio (width = distance / throw). */
  readonly projectionThrow: number;
  /** Last gripper refusal, shown until the next grip action. */
  readonly gripNotice: string;
  /**
   * Target chosen by the player (Tab or a click) among `targets` (World.interactables): the HUD
   * says which one E uses. Absent: the nearest one.
   */
  readonly target?: Entity;
  readonly targets?: readonly Entity[];
}

/** « E · Manivelle », « E · Lire · Plaque » for something only read, and « Cible 2/3 (Tab) · » with several targets. */
export function targetPrompt(world: World, target: Entity | undefined, targets: readonly Entity[]) {
  if (!target || pushOnly(target)) return '';
  if (target.mechanism?.type === 'exit' && !world.canExit(target)) return `${target.label} · verrouillé`;
  const read = !target.mechanism || !ports[target.mechanism.type].interactive;
  const index = targets.findIndex(entity => entity.id === target.id);
  const choice = targets.length > 1 ? `Cible ${index + 1}/${targets.length} (Tab) · ` : '';
  // A fixed projector says what E does with its floppy slot.
  const slot = target.mechanism?.type !== 'photo-projector' ? '' : world.slideDisk(target.id) ? ' · reprendre la disquette' : ' · insérer la disquette';
  return `${choice}E · ${read ? 'Lire · ' : ''}${target.label}${slot}`;
}

/** Projection angle in degrees for a throw ratio. */
export const projectionAngle = (projectionThrow: number) => Math.round(2 * Math.atan(0.5 / projectionThrow) * 180 / Math.PI);

/**
 * The whole line: the action E would do (or why it cannot), what the robot carries and holds, the
 * photo and projector state, the battery. Rebuilt every frame, written only on change.
 */
/** R-01 docked in a capsule (ADR 0148): charging, and the full recharges its reserve still holds. */
function charging(world: World) {
  const id = world.charging;
  const reserve = id ? world.capsules.state(id)?.reserve : undefined;
  if (reserve === undefined || !world.room.battery) return '';
  const left = capsuleRecharges(reserve, world.room.battery.capacity);
  return ` · Recharge en cours (réserve : ${left > 1 ? `${left} recharges` : left === 1 ? '1 recharge' : 'presque vide'})`;
}

export function statusLine(world: World, state: StatusState) {
  const { act, note } = statusParts(world, state);
  return act && note ? `${act} · ${note}` : act || note;
}

/**
 * The same line in two: `act`, what the keys do here, is already written on the things and in the
 * keyboard corners (greg, 2026-12-22), so only screen readers get it; `note`, what nothing else
 * says (cargo, refusals, photo, projector, battery), is shown.
 */
export function statusParts(world: World, state: StatusState): { readonly act: string; readonly note: string } {
  const targets = state.targets ?? world.interactables();
  const target = state.target ?? targets[0];
  const cargo = world.carriedCount > 1 ? ` · ${world.carriedCount} modules transportés`
    : world.carriedCount === 1 ? ' · Module transporté' : '';
  // On a phone the acts are on the things and under the thumbs: the line keeps what they do not say.
  const act = state.touch ? '' : !state.firstPerson ? targetPrompt(world, target, targets)
    : world.can('camera') ? 'Vue du robot · E · Photographier le cadre' : 'Vue du robot · A · Vue extérieure';
  const failed = state.captureFailed ? ' · Capture indisponible, réessayez' : '';
  const message = state.touch ? cargo + failed : state.firstPerson
    ? (world.can('camera') ? failed || (state.photos ? world.can('projector') ? ' · Photo disponible · P · Projeter' : ' · Photo disponible' : '') : '')
    : cargo + (state.projecting ? ` · Projecteur actif · angle ${projectionAngle(state.projectionThrow)}° (Page↑ / Page↓)` : '');
  const dragged = world.dragged?.entity;
  const held = [...world.heldObjects, ...(dragged ? [dragged] : [])].map(entity => entity.label + (entity.mechanism?.type === 'mirror' ? ` (${Math.round(world.angle(entity.id) * 180 / Math.PI)}°)` : ''));
  const grip = held.length ? ` · Pince : ${held.join(' et ')}` : '';
  // The percent is on the battery button at the upper right (HJ-2); the line keeps what asks for an act.
  const battery = world.room.battery && world.body.empty ? ' · Batterie épuisée : recommencez la salle' : world.room.battery ? charging(world) : '';
  // Nothing before a notice: no « · » to open the line.
  const line = message + grip + state.gripNotice + battery;
  return { act, note: (state.touch ? line.replace(/ \([A-Z]\)/g, '') : line).replace(/^ · /, '') };
}

/** The optional performance counter: frames per second (0 at rest), draw calls, software rendering. */
export function metricsLine(metrics: { fps?: number | null; calls: number; software?: boolean | null }, idle: boolean) {
  const count = idle ? '0' : metrics.fps?.toFixed(1) ?? '…';
  return `${count} FPS · ${metrics.calls} appels${metrics.software ? ' · rendu logiciel' : ''}${idle ? ' · au repos' : ''}`;
}
