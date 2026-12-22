import { levelIssues, type LevelIssue } from './level-checks';
import { levelLogic, type LogicOpen } from './level-logic';
import { levelEnds, roomsOutOfReach } from './level-play-checks';
import { planElementOf } from './floor-plan-element';
import { storeyLabel } from './floor-plan-storeys';
import type { Room } from './room';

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
  /** What the author may add in one click to settle it (a value of the catalogue). */
  readonly add?: { readonly piece: string; readonly label: string };
}

/** The last document read: the inspector and the settings ask for the same one, many times. */
const reviews = new WeakMap<Room, readonly ReviewItem[]>();

export function levelReview(room: Room): readonly ReviewItem[] {
  const known = reviews.get(room);
  if (known) return known;
  const items: ReviewItem[] = [...levelIssues(room)];
  // LIENS-12: a storey added by a lift or a stairwell, with nothing else yet: only unfinished.
  const bare = new Map<number, string>();
  for (const item of room.floorPlan?.rooms ?? []) if (item.core && !room.floorPlan!.rooms.some(other => (other.storey ?? 0) === (item.storey ?? 0) && !other.core)) bare.set(item.storey ?? 0, item.label);
  for (const [storey, label] of bare) items.push({ severity: 'todo', text: `« ${storeyLabel(room.floorPlan!, storey)} » n’a pas encore de pièce : tracez-en une contre « ${label} » (Outils › Pièces), elle s’ouvrira dessus.` });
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
  for (const { text, open } of levelLogic(room).warnings) {
    items.push({ severity: 'warning', text, ...(open?.at === 'object' ? { entity: open.entity } : open ? { open } : {}) });
  }
  if (!levelEnds(room)) items.push({ severity: 'todo', text: 'Rien ne termine encore ce niveau : posez une « Sortie » ou ajoutez un objectif.', tab: 'objectives', add: { piece: 'exit', label: 'Poser une sortie' } });
  items.sort((a, b) => rank[a.severity] - rank[b.severity]);
  reviews.set(room, items);
  return items;
}
const rank = { error: 0, warning: 1, todo: 2 } as const;

/** « 1 erreur, 3 avertissements », or that nothing was found. */
export function reviewCount(items: readonly ReviewItem[]): { readonly errors: number; readonly warnings: number; readonly todo: number; readonly text: string } {
  const [errors, warnings, todo] = (['error', 'warning', 'todo'] as const).map(kind => items.filter(item => item.severity === kind).length) as [number, number, number];
  const plural = (n: number, word: string) => n ? `${n} ${word}${n > 1 ? 's' : ''}` : '';
  return { errors, warnings, todo, text: [plural(errors, 'erreur'), plural(warnings, 'avertissement')].filter(Boolean).join(', ') || '✓ Aucun problème détecté' };
}
