import { mobileRobot } from './mobile-robots';
import { slopeLine } from './slope-line';
import type { Entity } from './room';

/**
 * A mobile robot that follows R-01 or carries a crate (lot ROBOTS-3, docs/229, ADR 0301): it leaves
 * its route or its place for that, finds its way, and comes back when asked. Its sheet says what it
 * does from the start; the reactions give it the other orders.
 */
export interface Courier {
  /** What it does from the start; absent: its route, or nothing, until a reaction asks. */
  readonly start?: 'follow' | 'carry' | undefined;
  /** How far from R-01 it stops (m, between the two); absent: `COURIER_GAP`. */
  readonly gap?: number | undefined;
  /** Its speed off its route (m/s); absent: that of its route, or of its model. */
  readonly speed?: number | undefined;
  /** The crate it carries unless a reaction names another. */
  readonly load?: string | undefined;
  /** The object it puts it down at (the crate itself: where it was at first); absent: it keeps it. */
  readonly to?: string | undefined;
}
export const COURIER_GAP = 0.8;
export const COURIER_GAPS = [0.3, 3] as const;
export const COURIER_SPEEDS = [0.2, 2] as const;
export const NEW_COURIER: Courier = { start: 'follow', gap: COURIER_GAP, speed: 1 };

export const courierOrders = ['follow', 'stay', 'return', 'carry', 'drop'] as const;
export type CourierOrder = (typeof courierOrders)[number];
export const courierOrderWords: Readonly<Record<CourierOrder, string>> = {
  follow: 'Suivre R-01', stay: 'Rester où il est', return: 'Retourner à sa place ou à son trajet', carry: 'Porter une caisse', drop: 'Poser ce qu’il porte',
};
export const courierEvents = ['joins', 'loses', 'takes', 'delivers', 'stuck', 'home', 'waits', 'storey'] as const;
export type CourierEvent = (typeof courierEvents)[number];
export const courierEventWords: Readonly<Record<CourierEvent, string>> = {
  joins: 'rejoint R-01', loses: 'ne trouve plus de chemin vers R-01', takes: 'prend la caisse', delivers: 'dépose la caisse', stuck: 'ne peut pas aller où il doit', home: 'est revenu à sa place', waits: 'attend un ascenseur', storey: 'a changé d’étage',
};

/** Why this robot cannot carry this object, in the author's words; undefined: it can. */
export function carryRefusal(robot: Entity, load: Entity | undefined): string | undefined {
  const most = mobileRobot(robot)?.load;
  if (!most) return 'Ce robot est trop petit pour porter une caisse.';
  if (load?.mechanism?.type !== 'push-block') return 'Un robot ne porte qu’un objet réglé sur « Pousser », « Traîner » ou une caisse.';
  if (Math.max(load.size[0], load.size[2]) > most.side + 1e-6) return `« ${load.label} » est trop large pour ce robot (${String(most.side).replace('.', ',')} m au plus).`;
  if ((load.physics?.mass ?? 0) > most.mass) return `« ${load.label} » est trop lourd pour ce robot (${most.mass} kg au plus).`;
  return undefined;
}
/** The crates of a level this robot can carry, the nearest first. */
export const carriable = (robot: Entity, entities: readonly Entity[]) => entities.filter(item => !carryRefusal(robot, item))
  .sort((a, b) => Math.hypot(a.position[0] - robot.position[0], a.position[2] - robot.position[2]) - Math.hypot(b.position[0] - robot.position[0], b.position[2] - robot.position[2]));

const quoted = (item: Entity | undefined) => (item ? `« ${item.label} »` : '(objet supprimé)');
const onTop = (item: Entity) => item.solid || item.mechanism?.type === 'weight-plate';
/** Where a crate is put down, in the author's words: « sur » what bears it, « au pied de » what does not. */
export function placeWords(load: string | undefined, to: string | undefined, entities: readonly Entity[]): string {
  if (to === undefined) return 'la garde sur lui';
  if (to === load) return 'à sa place de départ';
  const mark = entities.find(item => item.id === to);
  return `${mark && onTop(mark) ? 'sur' : 'au pied de'} ${quoted(mark)}`;
}
/** The places a robot may put `load` down at, weight plates and zones first, the plan's own parts left out. */
export function carryPlaces(robot: string, load: string | undefined, entities: readonly Entity[]): (readonly [string, string])[] {
  const rank = (item: Entity) => (item.mechanism?.type === 'weight-plate' ? 0 : ['plate', 'zone'].includes(item.mechanism?.type ?? '') ? 1 : 2);
  return [...(load === undefined ? [] : [[load, 'à sa place de départ'] as const]),
    ...entities.filter(item => item.id !== robot && item.id !== load && !item.structure && !item.id.startsWith('plan-')).sort((a, b) => rank(a) - rank(b))
      .map(item => [item.id, placeWords(load, item.id, entities)] as const)];
}
/** How it goes to another floor (docs/232), in the author's words: the lifts, ramps and stairs wide enough for it and its crate, or in the air. */
export function storeyWords(robot: Entity, entities: readonly Entity[]): string {
  if (mobileRobot(robot)?.flies) return 'change d’étage en volant, là où rien n’est au-dessus de lui';
  const load = entities.find(item => item.id === robot.courier?.load), side = Math.max(robot.size[0], robot.size[2], load?.size[0] ?? 0, load?.size[2] ?? 0) - 0.04;
  const lifts = entities.filter(item => item.mechanism?.type === 'elevator' && item.solid), wide = lifts.filter(item => Math.min(item.size[0], item.size[2]) >= side);
  const slopes = entities.filter(item => item.slope && !item.mechanism && (item.shape === 'ramp' || item.shape === 'stairs'));
  const legs = mobileRobot(robot)?.legs, fit = slopes.filter(item => { const line = slopeLine(item, legs); return line && 2 * line.half >= side; });
  const few = (items: readonly Entity[], many: string) => (items.length > 2 ? [many] : items.map(quoted));
  const ways = [...few(wide, 'les ascenseurs'), ...few(fit, 'les rampes et les escaliers')];
  if (ways.length) return `prend ${ways.join(' ou ')} pour changer d’étage`;
  if (slopes.length) return `reste à son étage : ${lifts.length ? 'ascenseurs, ' : ''}rampes et escaliers sont trop étroits, trop raides ou à marches trop hautes pour lui${legs ? '' : ' (le robot chien monte les marches humaines)'}`;
  if (!lifts.length) return 'reste à son étage : le niveau n’a pas d’ascenseur, de rampe ni d’escalier';
  return `reste à son étage : ${lifts.length > 1 ? 'les ascenseurs sont trop petits' : `${quoted(lifts[0])} est trop petit`} pour lui`;
}
/** What it was told to do in its sheet, in a word. */
export const courierWords = (courier: Courier, entities: readonly Entity[]) => (courier.start === 'follow' ? 'Suit R-01'
  : courier.start === 'carry' ? `Porte ${quoted(entities.find(item => item.id === courier.load))}` : 'Suit ou porte sur demande');
