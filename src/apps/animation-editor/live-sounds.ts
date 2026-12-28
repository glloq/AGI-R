import type { SessionSounds } from '../../audio/sound-loader';
import type { Entity } from '../../content/room';
import type { World } from '../../runtime/world';
import { WorldEars } from '../world-ears';

/** Steps of the preview between two looks at the continuous sounds (a fifth of a second, as in play). */
const FOLLOW = 6;

/**
 * The sounds of « Voir tourner » (docs/227): those of the game, heard from where the view looks
 * instead of from R-01. Machines, doors, belts, lifts, speakers, music, and what the animations
 * and the reactions play. Not R-01's own, nor what the AIs say.
 */
export class LiveSounds {
  /** The author wants to hear the run. */
  on = true;
  private world: World | undefined;
  private ears: WorldEars | undefined;
  private release = () => {};
  private step = 0;

  constructor(
    private readonly player: SessionSounds,
    private readonly listener: () => readonly number[],
    /** Told of each sound played (tests, diagnostics). */
    private readonly played: () => void = () => {},
  ) {}

  /** Listens to `world` from now on: the run, or the one that goes on from it after a change. */
  attach(world: World) {
    if (world === this.world) return;
    this.release();
    this.world = world;
    const ears = this.ears = new WorldEars(world, () => this.listener() as Entity['position']);
    const entities = new Map(world.room.entities.map(entity => [entity.id, entity]));
    this.release = world.events.subscribe(event => {
      if (event.kind !== 'signal' || !this.on) return;
      const entity = entities.get(event.entity);
      if (!entity) return;
      const speaker = entity.mechanism?.type === 'speaker' && event.value === true ? entity.mechanism : undefined;
      const sound = ears.signalSound(entity, event.value);
      if (!sound && !speaker?.tones) return;
      this.play(entity, sound);
      if (speaker) {
        const { gain, muffled } = ears.path(entity);
        this.player.tune(speaker.tones, gain, muffled, speaker.tune);
      }
    });
  }

  private play(entity: Entity, sound: Parameters<SessionSounds['play']>[0]) {
    const { gain, muffled } = this.ears!.path(entity);
    if (gain > 0 && this.player.play(sound, undefined, gain, undefined, muffled, { source: entity.id, ...(entity.soundClue ? { priority: 0 as const } : {}) })) this.played();
  }

  /** After each step of the preview: what the clips and the reactions asked for, then what goes on. */
  tick() {
    const { world, ears } = this;
    if (!world || !ears) return;
    if (!this.on) return;
    if (this.step++ % FOLLOW) return;
    this.player.loops(ears.loops((belt, running) => this.play(belt, running ? belt.soundEvents?.start : belt.soundEvents?.stop)));
    if (ears.hasMusic) this.player.music(ears.music(true));
  }

  /** Cues played whole, wherever they come from: those of the step that has just been made. */
  cues() {
    const { world } = this;
    if (!world || !this.on) return;
    for (const cue of world.animation?.cues ?? []) if (cue.type === 'sound' && this.player.play(cue.cue)) this.played();
    for (const cue of world.reactionCues) if (this.player.play(cue)) this.played();
  }

  /** Silence until the next tick (the page is hidden, the author asked for it). */
  hush() {
    this.step = 0;
    this.player.loops([]);
    this.player.music(undefined);
    this.player.stop();
  }

  end() {
    this.release();
    this.world = this.ears = undefined;
    this.hush();
  }
}
