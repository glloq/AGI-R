import { setMoment, type MomentChoice } from './clerk-moments';
import { puppetOf } from './puppets';
import type { Entity, Room } from './room';

/*
 * « Partir d'un modèle » (docs/238 § 8): a whole character in one choice, laid on the ordinary settings, each changed
 * afterwards. A character has the models its body can show: a slime moves, a dog and a Z-PET answer.
 */
export type TemperId = 'shy' | 'playful' | 'guard' | 'fierce';
interface Temper { readonly label: string; readonly title: string }
const NAMES: Readonly<Record<TemperId, Temper>> = {
  shy: { label: 'Peureux', title: 'Ne remarque R-01 que de près, entend le moindre bruit, se méfie' },
  playful: { label: 'Joueur', title: 'Content de voir R-01, vif, reste avec lui' },
  guard: { label: 'Gardien', title: 'Voit loin, surveille, laisse le temps de reculer' },
  fierce: { label: 'Agressif', title: 'Fonce dès qu’il voit ou entend R-01' },
};
type Slime = NonNullable<Entity['slime']>;
type Laid<T> = { readonly [K in keyof T]?: T[K] | undefined };
const SLIMES: Readonly<Record<TemperId, { readonly slime: Laid<Slime>; readonly hears: number | undefined }>> = {
  shy: { slime: { temper: 'curious', sight: 2.5, speed: 0.6, jump: undefined, aim: 2 }, hears: 8 },
  playful: { slime: { temper: 'curious', sight: 6, speed: 1.4, jump: 'random', aim: undefined }, hears: 5 },
  guard: { slime: { temper: 'hunter', sight: 8, speed: 0.8, jump: undefined, aim: 1.6 }, hears: undefined },
  fierce: { slime: { temper: 'hunter', sight: 10, speed: 1.9, jump: 'high', aim: 0.8 }, hears: 10 },
};
interface Answers { readonly range: number; readonly watch?: true; readonly wait?: true; readonly hears: number | undefined; readonly moments: Readonly<Record<string, string>> }
const DOG: Readonly<Partial<Record<TemperId, Answers>>> = {
  shy: { range: 1.5, watch: true, hears: 6, moments: { arrives: 'lie', leaves: 'search' } },
  playful: { range: 2, watch: true, wait: true, hears: 4, moments: { arrives: 'hop', leaves: 'wag' } },
  guard: { range: 4, watch: true, wait: true, hears: undefined, moments: { arrives: 'refuse', leaves: 'sit' } },
};
const PET: Readonly<Partial<Record<TemperId, Answers>>> = {
  shy: { range: 1.5, hears: 5, moments: { sees: 'surprise', pressed: 'no', leaves: 'ears' } },
  playful: { range: 3, hears: 4, moments: { sees: 'dance', pressed: 'laugh', leaves: 'call' } },
  guard: { range: 5, hears: undefined, moments: { sees: 'look', pressed: 'no', leaves: 'chat' } },
};
/** A counter only sees who comes before it; a noise around it bothers its work. */
const CLERK: Readonly<Partial<Record<TemperId, Answers>>> = {
  shy: { range: 1, hears: 6, moments: { arrives: 'search', denied: 'shrug', pestered: 'facepalm', leaves: 'stretch', hears: 'search' } },
  playful: { range: 2.4, hears: undefined, moments: { arrives: 'wave', denied: 'facepalm', pestered: 'shrug', leaves: 'dance' } },
  guard: { range: 3, hears: 5, moments: { arrives: 'nod', denied: 'shoo', pestered: 'knock', leaves: 'search', hears: 'shoo' } },
};
const answersOf = (entity: Entity) => { const id = puppetOf(entity)?.id; return id === 'companion' ? DOG : id === 'z-pet' ? PET : id === 'clerk' ? CLERK : undefined; };
/** The models this character may start from; none: its body shows none of them. */
export const tempersOf = (entity: Entity): readonly (readonly [TemperId, Temper])[] => (Object.keys(NAMES) as TemperId[]).filter(id => entity.slime ?? answersOf(entity)?.[id]).map(id => [id, NAMES[id]] as const);

const only = <T extends object>(item: T) => Object.fromEntries(Object.entries(item).filter(([, value]) => value !== undefined)) as T;
export function layTemper(room: Room, id: string, temper: TemperId): Room {
  const entity = room.entities.find(item => item.id === id);
  if (!entity) return room;
  const change = (next: Partial<{ [K in keyof Entity]: Entity[K] | undefined }>) => ({ ...room, entities: room.entities.map(item => (item.id === id ? only({ ...item, ...next }) as Entity : item)) });
  if (entity.slime) {
    const { slime, hears } = SLIMES[temper], { aim, ...rest } = slime;
    return change({ hears, slime: only({ ...entity.slime, ...rest, aim: entity.slime.laser ? aim : entity.slime.aim }) as Slime });
  }
  const answers = answersOf(entity)?.[temper], puppet = puppetOf(entity);
  if (!answers || !puppet) return room;
  const { range, watch, wait, hears, moments } = answers;
  const laid = puppet.id === 'companion' ? change({ hears, companion: only({ range, watch, wait, knock: entity.companion?.knock }) as NonNullable<Entity['companion']> }) : change({ hears, mechanism: { ...entity.mechanism!, range } as Entity['mechanism'] });
  return Object.entries(moments).reduce((next, [event, gesture]) => setMoment(next, id, event, `g:${gesture}` as MomentChoice, puppet), laid);
}
const written = (value: unknown): string => JSON.stringify(value, (_key, item: unknown) => (item && typeof item === 'object' && !Array.isArray(item) ? Object.fromEntries(Object.entries(item).sort(([a], [b]) => (a < b ? -1 : 1))) : item));
/** The model it still is, as laid; undefined: its author made it otherwise. */
export function temperOf(room: Room, id: string): TemperId | undefined {
  const entity = room.entities.find(item => item.id === id);
  const now = entity && written([entity, room.reactions]);
  return entity && tempersOf(entity).find(([temper]) => { const laid = layTemper(room, id, temper); return written([laid.entities.find(item => item.id === id), laid.reactions]) === now; })?.[0];
}
