import type { ClerkPhase } from '../content/clerk';
import { clerkDoing } from '../content/clerk-gestures';
import { COMPANION_MODEL } from '../content/companion';
import type { ModeTraits } from '../content/mode-traits';
import { EVERY, GOES, hasMoves, lifeIn, movesIn, RESTS } from '../content/own-moves';
import type { Entity } from '../content/room';
import type { AnimationEngine } from './animation/engine';
import { SLIME_FOLLOW_DEFAULTS } from './slime-steering';
import type { SlimeActor } from './slimes';

/** What a character does by itself at this instant: `at` starts again from less when it does the same thing again. */
export interface Doing { readonly id: string; readonly at: number }
export interface OwnMovesHost {
  readonly room: { readonly animations?: { readonly clips: readonly { readonly id: string; readonly loop: string; readonly end: string; readonly duration: number; readonly speed: number }[] } | undefined };
  readonly animation: Pick<AnimationEngine, 'play' | 'stop' | 'pace'>;
  readonly companions: { show(id: string): { readonly gesture?: { readonly id: string; readonly seconds: number } } | undefined } | undefined;
  readonly slimes: { actor(id: string): SlimeActor | undefined } | undefined;
  readonly seconds: number;
  clerk(id: string): { readonly phase: ClerkPhase; readonly seconds: number; readonly gesture?: { readonly id: string; readonly seconds: number } } | undefined;
  zPet(id: string): { readonly awake: boolean; readonly near: boolean; readonly gesture?: { readonly id: string; readonly seconds: number } } | undefined;
  traits(entity: Entity): ModeTraits | undefined;
  locate(entity: Entity): readonly number[];
  /** Has it make one of the gestures of its model; false when it has none of that name. */
  gesture(entity: Entity, id: string): boolean;
}

/** How fast the quadruped goes when its walk plays as written (m/s): a stride of 30 cm in half a second. */
const DOG_WALK = 0.6;
const PHASES = ['charge', 'air', 'land'];

/** Its gesture, its sleep, its aim…; undefined: nothing in particular, it goes or it stays. */
export function doing(entity: Entity, host: Pick<OwnMovesHost, 'companions' | 'slimes' | 'clerk' | 'zPet' | 'seconds'>): Doing | undefined {
  const { id } = entity, slime = host.slimes?.actor(id);
  if (slime) {
    const { hop, gun, recoil, steering, way } = slime;
    if (recoil > 0) return { id: 'touch', at: -recoil };
    if (hop) return { id: hop.kind === 'big' ? 'jump-big' : 'jump-small', at: PHASES.indexOf(hop.phase) * 1000 + hop.ticks };
    if (gun?.charge) return { id: 'aim', at: gun.charge };
    return steering.mode === 'sleep' && way.speed === 0 ? { id: 'sleep', at: 0 } : undefined;
  }
  const dog = host.companions?.show(id);
  if (dog) return dog.gesture && { id: dog.gesture.id, at: dog.gesture.seconds };
  const clerk = host.clerk(id);
  if (clerk) {
    if (clerk.gesture) return { id: clerk.gesture.id, at: clerk.gesture.seconds };
    const [gesture, at] = clerkDoing(clerk.phase, clerk.seconds, host.seconds);
    // Its work goes round by itself.
    return { id: gesture, at: gesture === 'type' || gesture === 'file' ? 0 : at };
  }
  const pet = host.zPet(id);
  if (!pet) return undefined;
  if (pet.gesture) return { id: pet.gesture.id, at: pet.gesture.seconds };
  return { id: !pet.awake ? 'sleep' : pet.near ? 'watch' : RESTS, at: 0 };
}

interface Item { readonly entity: Entity; readonly at: [number, number]; still: number; id: string; seconds: number; clip: string | undefined; /** Taken up from a save: its clip is already where it was. */ fresh: boolean;
  /** The version it has of what it does, among those of its author; the one drawn for its next gesture. */
  own: string | undefined; pick: string | undefined; next?: { readonly move: string; readonly clip: string | undefined } | undefined;
  /** Its little movements: how long it has been still, when the next one comes, the one it makes. */
  idle: number; due: number; tic?: { readonly clip: string; left: number } | undefined;
  draws: number }

/** A character that has not moved for this long stands still (s): it does not stutter at a corner. */
const STILL = 0.15;
/** When nothing happens to it: still, or at its work. */
const CALM: ReadonlySet<string> = new Set([RESTS, 'type', 'watch']);

/**
 * The versions an author made of the movements of a character (docs/238 § 6): each plays while the
 * character does what it stands for. A joint it leaves alone keeps the movement of the model. What
 * the character does is decided elsewhere: nothing here is saved.
 */
export class OwnMoves {
  private readonly items: Item[];
  private readonly clips: ReadonlyMap<string, NonNullable<OwnMovesHost['room']['animations']>['clips'][number]>;

  constructor(entities: readonly Entity[], private readonly host: OwnMovesHost) {
    this.clips = new Map(host.room.animations?.clips.map(clip => [clip.id, clip]));
    this.items = entities.filter(hasMoves).map(entity => ({ entity, at: [NaN, NaN], still: STILL, id: '', seconds: 0, clip: undefined, fresh: false, own: undefined, pick: undefined, idle: 0, due: Infinity, draws: 0 }));
  }

  /** How long a gesture lasts in the version of the author (s); undefined: as long as that of the model. */
  lasts(id: string, gesture: string) {
    const item = this.items.find(({ entity }) => entity.id === id);
    if (!item) return undefined;
    // The version of this gesture is drawn now: it lasts as long as that one.
    const clip = this.draw(item, gesture);
    item.next = { move: gesture, clip };
    const made = clip === undefined ? undefined : this.clips.get(clip);
    return made?.loop === 'none' ? made.duration / made.speed : undefined;
  }

  /** From 0 to 1, always the same for the same game: nothing here depends on the clock of the computer. */
  private chance(item: Item) {
    let hash = 2166136261;
    for (const letter of `${item.entity.id}/${item.draws++}`) hash = Math.imul(hash ^ letter.charCodeAt(0), 16777619);
    hash = Math.imul(hash ^ (hash >>> 15), 2246822507);
    return ((hash ^ (hash >>> 13)) >>> 0) / 4294967296;
  }
  /** One of the versions of a movement; undefined: that of the model. */
  private draw(item: Item, move: string): string | undefined {
    const { entity } = item, own = movesIn(entity, this.host.traits(entity))?.[move], more = entity.variants?.[move];
    return more ? [own, ...more][Math.floor(this.chance(item) * (more.length + 1))] : own;
  }

  /** At rest, now and then, one of its little movements. */
  private live(item: Item, id: string, seconds: number) {
    const { entity } = item, life = lifeIn(entity, this.host.traits(entity));
    if (item.tic && (item.tic.left -= seconds) <= 0) item.tic = undefined;
    // What happens to it comes first.
    if (!life?.plays || this.host.traits(entity)?.out || !(CALM.has(id) || (id === 'sleep' && this.host.slimes?.actor(entity.id)?.order === 'free'))) { item.idle = 0; item.tic = undefined; return; }
    if (!item.idle) item.due = (life.every ?? EVERY) * (0.6 + 0.8 * this.chance(item));
    if (item.tic || (item.idle += seconds) < item.due) return;
    item.idle = 0;
    const play = life.plays[Math.floor(this.chance(item) * life.plays.length)]!, clip = this.clips.get(play);
    if (!clip) this.host.gesture(entity, play);
    else item.tic = { clip: play, left: clip.duration / clip.speed * (clip.loop === 'none' ? 1 : Math.ceil(2 * clip.speed / clip.duration)) };
  }

  step(seconds: number) {
    for (const item of this.items) {
      const { entity, at } = item, [x = 0, , z = 0] = this.host.locate(entity);
      // One carried away at once (a restart, a teleport) did not walk there.
      const gone = Math.hypot(x - at[0], z - at[1]), goes = gone > 1e-4 && gone < 0.5;
      item.still = goes ? 0 : item.still + seconds;
      at[0] = x; at[1] = z;
      const now = doing(entity, this.host) ?? { id: item.still < STILL ? GOES : RESTS, at: 0 };
      const own = movesIn(entity, this.host.traits(entity))?.[now.id];
      const again = now.id !== item.id || now.at < item.seconds - 1e-9;
      if (again) item.pick = item.next?.move === now.id ? item.next.clip : this.draw(item, now.id);
      // Another mood while it goes on.
      else if (own !== item.own && item.pick === item.own) item.pick = own;
      if (again) item.next = undefined;
      item.own = own;
      this.live(item, now.id, seconds);
      const clip = item.tic?.clip ?? item.pick;
      item.id = now.id;
      item.seconds = now.at;
      if (clip !== item.clip || again) {
        if (item.clip !== undefined && item.clip !== clip) this.leave(item.clip, clip === undefined);
        item.clip = clip;
        if (clip !== undefined && !item.fresh) {
          // From its beginning, even while it plays.
          this.host.animation.stop(clip);
          this.host.animation.play(clip);
        }
        item.fresh = false;
      }
      // Its feet do not slide.
      if (clip !== undefined && goes && now.id === GOES) {
        const pace = gone / seconds / (entity.model === COMPANION_MODEL ? DOG_WALK : entity.slime ? entity.slime.speed ?? SLIME_FOLLOW_DEFAULTS.speed : entity.route?.speed ?? entity.courier?.speed ?? gone / seconds);
        this.host.animation.pace(clip, Math.round(Math.min(4, pace) * 10) / 10);
      }
    }
  }

  /** At once, or at its own end when it has one and nothing takes its place. */
  private leave(clip: string, alone: boolean) {
    const made = this.clips.get(clip);
    if (!alone || made?.loop !== 'none' || made.end !== 'reset') this.host.animation.stop(clip);
  }

  /** The level is taken up where it was, its clips with it. */
  resume() {
    for (const item of this.items) {
      Object.assign(item, { id: '', clip: undefined, fresh: true, still: STILL, own: undefined, pick: undefined, next: undefined, idle: 0, tic: undefined });
      item.at.fill(NaN);
    }
  }
}
