import type { ClerkPhase } from '../content/clerk';
import { clerkDoing } from '../content/clerk-gestures';
import { COMPANION_MODEL } from '../content/companion';
import type { ModeTraits } from '../content/mode-traits';
import { GOES, hasMoves, movesIn, RESTS } from '../content/own-moves';
import type { Entity } from '../content/room';
import type { AnimationEngine } from './animation/engine';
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

interface Item { readonly entity: Entity; readonly at: [number, number]; still: number; id: string; seconds: number; clip: string | undefined; /** Taken up from a save: its clip is already where it was. */ fresh: boolean }

/** A character that has not moved for this long stands still (s): it does not stutter at a corner. */
const STILL = 0.15;

/**
 * The versions an author made of the movements of a character (docs/238 § 6): each plays while the
 * character does what it stands for. A joint it leaves alone keeps the movement of the model. What
 * the character does is decided elsewhere: nothing here is saved.
 */
export class OwnMoves {
  private readonly items: Item[];

  constructor(entities: readonly Entity[], private readonly host: OwnMovesHost) {
    this.items = entities.filter(hasMoves).map(entity => ({ entity, at: [NaN, NaN], still: STILL, id: '', seconds: 0, clip: undefined, fresh: false }));
  }

  /** How long a gesture lasts in the version of the author (s); undefined: as long as that of the model. */
  lasts(id: string, gesture: string) {
    const item = this.items.find(({ entity }) => entity.id === id);
    const clip = item && movesIn(item.entity, this.host.traits(item.entity))?.[gesture];
    const made = this.host.room.animations?.clips.find(other => other.id === clip);
    return made?.loop === 'none' ? made.duration / made.speed : undefined;
  }

  step(seconds: number) {
    for (const item of this.items) {
      const { entity, at } = item, [x = 0, , z = 0] = this.host.locate(entity);
      // One carried away at once (a restart, a teleport) did not walk there.
      const gone = Math.hypot(x - at[0], z - at[1]), goes = gone > 1e-4 && gone < 0.5;
      item.still = goes ? 0 : item.still + seconds;
      at[0] = x; at[1] = z;
      const now = doing(entity, this.host) ?? { id: item.still < STILL ? GOES : RESTS, at: 0 };
      const clip = movesIn(entity, this.host.traits(entity))?.[now.id];
      const again = now.id !== item.id || now.at < item.seconds - 1e-9;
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
      if (clip !== undefined && goes && now.id === GOES && entity.model === COMPANION_MODEL) this.host.animation.pace(clip, Math.round(gone / seconds / DOG_WALK * 10) / 10);
    }
  }

  /** At once, or at its own end when it has one and nothing takes its place. */
  private leave(clip: string, alone: boolean) {
    const made = this.host.room.animations?.clips.find(({ id }) => id === clip);
    if (!alone || made?.loop !== 'none' || made.end !== 'reset') this.host.animation.stop(clip);
  }

  /** The level is taken up where it was, its clips with it. */
  resume() {
    for (const item of this.items) {
      Object.assign(item, { id: '', clip: undefined, fresh: true, still: STILL });
      item.at.fill(NaN);
    }
  }
}
