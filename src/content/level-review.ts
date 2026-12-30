import { levelIssues, type LevelIssue } from './level-checks';
import { levelJourney } from './level-journey';
import { levelLosses } from './level-losses';
import { levelLogic, type LogicOpen } from './level-logic';
import { levelEnds, outsideRooms, outsideText, roomsOutOfReach, shortTimers } from './level-play-checks';
import { planElementOf } from './floor-plan-element';
import { storeyLabel } from './floor-plan-storeys';
import { firesLaser } from './reaction-words';
import { tableOf } from './logic-table';
import { verdictOf } from './logic-solver';
import { largestText, passagesTooSmall, type Passage } from './robot-passage';
import type { Entity, Room } from './room';

/**
 * « À vérifier », one list for the whole Lab (docs/140, lot LIENS-1): the checks of the level
 * (level-checks.ts), what only shows across ateliers (level-logic.ts) and whether the level can be
 * played to its end (level-play-checks.ts). Construire, the level's settings and Orchestrer read
 * the same facts; each line says where to go to settle it.
 */
export interface ReviewItem extends Omit<LevelIssue, 'severity'> {
  /** `todo`: nothing is wrong, the level is only unfinished; never counted as a problem. */
  readonly severity: LevelIssue['severity'] | 'todo';
  /** The atelier and the line that settle it, when it is not a setting of the level or an object. */
  readonly open?: LogicOpen;
  /** Also said by « À vérifier » above the sentences of Orchestrer, which then says it alone (docs/239). */
  readonly logic?: true;
  /** What the author may add in one click to settle it (a value of the catalogue). */
  readonly add?: { readonly piece: string; readonly label: string };
  /** A timed button given more time in one click (LIENS-41). */
  readonly hold?: { readonly entity: string; readonly seconds: number };
}

/** The level where this timed button stays pressed for so long. */
export const withHold = (room: Room, { entity: id, seconds }: NonNullable<ReviewItem['hold']>): Room => ({ ...room,
  entities: room.entities.map(entity => entity.id === id && entity.mechanism?.type === 'timed-button' ? { ...entity, mechanism: { ...entity.mechanism, seconds } } : entity) });

/** The level where this control is brought down to R-01's hands. */
export const withLowered = (room: Room, { entity: id, height }: NonNullable<LevelIssue['lower']>): Room => ({ ...room,
  entities: room.entities.map(entity => entity.id === id ? { ...entity, position: [entity.position[0], height, entity.position[2]] } : entity) });

/** The last document read: the inspector and the settings ask for the same one, many times. */
const reviews = new WeakMap<Room, readonly ReviewItem[]>();

export function levelReview(room: Room): readonly ReviewItem[] {
  const known = reviews.get(room);
  if (known) return known;
  const items: ReviewItem[] = [...levelIssues(room)];
  // LIENS-12: a storey added by a lift or a stairwell, with nothing else yet: only unfinished.
  const bare = new Map<number, string>();
  for (const item of room.floorPlan?.rooms ?? []) if (item.core && !room.floorPlan!.rooms.some(other => (other.storey ?? 0) === (item.storey ?? 0) && !other.core)) bare.set(item.storey ?? 0, item.label);
  for (const [storey, label] of bare) items.push({ severity: 'todo', text: `« ${storeyLabel(room.floorPlan!, storey)} » n’a pas encore de pièce : tracez-en une contre « ${label} » (Outils › Architecture › Pièces), elle s’ouvrira dessus.` });
  for (const item of roomsOutOfReach(room)) {
    const plan = room.floorPlan!;
    if (bare.has(item.storey ?? 0)) continue;
    const floor = room.entities.find(entity => {
      if (entity.structure !== 'floor') return false;
      const element = planElementOf(plan, entity);
      return element?.kind === 'room' && element.id === item.id;
    });
    items.push({ severity: 'warning', text: `R-01 ne peut pas entrer dans « ${item.label} » : aucune ouverture, escalier ou conduit n’y mène depuis le départ.`, ...(floor ? { entity: floor.id } : {}) });
  }
  for (const entity of outsideRooms(room).slice(0, 5)) items.push({ severity: 'warning', text: outsideText(entity.label), entity: entity.id });
  const small = passagesTooSmall(room);
  const size = Math.round((room.robotScale ?? 1) * 100);
  for (const passage of small.slice(0, PASSAGE_ISSUES)) {
    const entity = passageEntity(room, passage);
    items.push({ severity: 'warning', text: `R-01 à ${size} % ne passe pas par ${passage.label} : ${largestText(passage)}.`, ...(entity ? { entity: entity.id } : {}) });
  }
  if (small.length > PASSAGE_ISSUES) {
    const more = small.length - PASSAGE_ISSUES;
    items.push({ severity: 'warning', text: `R-01 à ${size} % ne passe pas non plus par ${more} autre${more > 1 ? 's' : ''} passage${more > 1 ? 's' : ''} : pour les passer tous, ${largestText(small[0]!)}.`, tab: 'robot' });
  }
  for (const { text, open } of levelLogic(room).warnings) {
    items.push({ severity: 'warning', text, logic: true, ...(open?.at === 'object' ? { entity: open.entity } : open ? { open } : {}) });
  }
  // docs/230: a key behind its own door, or behind another one that stays shut.
  for (const { label, why } of (levelJourney(room)?.stuck ?? []).slice(0, STUCK_ISSUES)) items.push({ severity: 'warning', text: `« ${label} » ne s’ouvrira jamais : ${why}.`, open: { at: 'journey' } });
  // docs/240: what the level cannot end without, and the player may lose for good.
  for (const { entity, text } of levelLosses(room).slice(0, LOSS_ISSUES)) items.push({ severity: 'warning', text, entity });
  // LIENS-36: a laser target, or a reaction to a shot, in a level where nothing fires.
  if (!firesLaser(room)) {
    const target = room.entities.some(entity => entity.mechanism?.type === 'projector') ? undefined : room.entities.find(entity => entity.mechanism?.type === 'receiver');
    const shot = room.reactions?.find(reaction => reaction.when.some(when => when.on === 'shot'));
    if (target || shot) items.push({ severity: 'warning', text: `${target ? `« ${target.label} » ne s’allumera pas` : `« ${shot!.label} » ne partira pas`} : R-01 n’a pas le tir laser et aucun rayon n’est émis dans le niveau.`, ...(target ? { entity: target.id } : { open: { at: 'reaction', id: shot!.id } as const }), fix: 'laser' });
  }
  for (const { entity, label, target, seconds, enough } of shortTimers(room)) {
    items.push({ severity: 'warning', text: `« ${label} » ne tient que ${seconds} s : « ${target} » se refermera avant que R-01 y arrive.`, entity, hold: { entity, seconds: enough } });
  }
  // CIRCUIT-2: a components table whose written result no circuit of its drawer gives.
  for (const { id, label, mechanism } of room.entities) {
    if (mechanism?.type !== 'terminal' || !mechanism.circuit?.own) continue;
    const { solution, sure } = verdictOf(tableOf(mechanism.circuit));
    if (!solution && sure) items.push({ severity: 'warning', text: `« ${label} » n’a pas de solution : son résultat est impossible avec les composants du tiroir.`, entity: id });
  }
  if (!levelEnds(room)) items.push({ severity: 'todo', text: 'Rien ne termine encore ce niveau : posez un point « Fin du niveau » ou ajoutez un objectif.', tab: 'objectives', add: { piece: 'exit', label: 'Poser la fin du niveau' } });
  items.sort((a, b) => rank[a.severity] - rank[b.severity]);
  reviews.set(room, items);
  return items;
}
/** At most this many doors whose key is out of reach. */
export const STUCK_ISSUES = 5;
/** At most this many needed objects that may be lost. */
export const LOSS_ISSUES = 5;
/** At most this many passages too small for R-01, the smallest first; the others are counted in one more line. */
export const PASSAGE_ISSUES = 6;

/** The object to select for a passage: its leaf, frame or lintel, its flight, its platform. */
function passageEntity(room: Room, { kind, id }: Passage): Entity | undefined {
  const of = (...ids: string[]) => ids.map(wanted => room.entities.find(entity => entity.id === wanted)).find(Boolean);
  if (kind === 'door') return of(`plan-door-${id}`, `plan-frame-${id}`, `plan-lintel-${id}`);
  if (kind === 'stairs') return of(`plan-stairs-${id}`, `plan-stairs-${id}-volee-1`);
  if (kind === 'lift' || kind === 'hatch') return of(`plan-${kind}-${id}`);
  return room.entities.find(entity => { const element = planElementOf(room.floorPlan!, entity); return element?.kind === 'duct' && element.id === id; });
}
const rank = { error: 0, warning: 1, todo: 2 } as const;

/** « 1 erreur, 3 avertissements », or that nothing was found. */
export function reviewCount(items: readonly ReviewItem[]): { readonly errors: number; readonly warnings: number; readonly todo: number; readonly text: string } {
  const [errors, warnings, todo] = (['error', 'warning', 'todo'] as const).map(kind => items.filter(item => item.severity === kind).length) as [number, number, number];
  const plural = (n: number, word: string) => n ? `${n} ${word}${n > 1 ? 's' : ''}` : '';
  return { errors, warnings, todo, text: [plural(errors, 'erreur'), plural(warnings, 'avertissement')].filter(Boolean).join(', ') || '✓ Aucun problème détecté' };
}
