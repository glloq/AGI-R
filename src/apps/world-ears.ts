import { cueForSignal, resolveCue } from '../audio/cues';
import { LoopHearing } from '../audio/loop-hearing';
import { soundBarriers, soundPath } from '../audio/occlusion';
import { loopPriority } from '../audio/priorities';
import type { LoopLevel } from '../audio/sound-player';
import type { MusicLevel } from '../audio/music/engine';
import { evolves } from '../content/music';
import type { Entity } from '../content/room';
import { loopKindOf, playsLoop } from '../content/sound-loops';
import { DoorMotion, doorSeconds } from '../rendering/door-motion';
import type { World } from '../runtime/world';

type Point = Entity['position'];
type Signal = boolean | number;

/**
 * What is heard of a world that runs, from one place: the walls and the doors on the way, the
 * continuous sounds, the belts, the music of the speakers. The game listens where R-01 is;
 * « Voir tourner » of « Animer » where the view looks (docs/227). It says what is heard and how
 * loud; who asks plays it.
 */
export class WorldEars {
  readonly barriers: readonly Entity[];
  private readonly doors = new Map<string, DoorMotion>();
  /** The continuous sounds of the objects (SO-U6); a machine's « run » phase (A5) and a belt's rub (SONS-1) are some too. */
  private readonly loopSources: readonly Entity[];
  // One level per source, kept from one update to the next (A1: no allocation per update).
  private readonly levels: (LoopLevel & { gain: number; muffled: boolean; rate: number })[];
  // Their paths, worked out again only when the listener moves or a door changes (A7).
  private readonly hearing: LoopHearing;
  /** The musics of the speakers (MUSIQUE-1): the loudest one playing here, one at a time. */
  private readonly musics: { readonly entity: Entity; readonly music: MusicLevel['music']; since: number }[];
  private readonly hearingMusic: LoopHearing;
  /** Conveyors with phases (A5): their start and stop follow their speed, not a signal. */
  private readonly belts: readonly Entity[];
  private readonly beltRunning = new Map<string, boolean>();

  constructor(private readonly world: World, private readonly listener: () => Point = () => world.player) {
    const { entities } = world.room;
    this.barriers = soundBarriers(entities);
    this.loopSources = entities.filter(playsLoop);
    this.levels = this.loopSources.map(entity => ({ id: entity.id, kind: loopKindOf(entity), gain: 0, muffled: false, priority: loopPriority(entity), ...(entity.soundEvents?.run ? { sound: entity.soundEvents.run } : {}), rate: 1 }));
    this.hearing = new LoopHearing(this.loopSources, this.barriers, this.open, undefined, this.place);
    this.musics = entities.flatMap(entity => (entity.mechanism?.type === 'speaker' && entity.mechanism.music ? [{ entity, music: entity.mechanism.music, since: -1 }] : []));
    this.hearingMusic = new LoopHearing(this.musics.map(source => source.entity), this.barriers, this.open, undefined, this.place);
    this.belts = entities.filter(entity => entity.mechanism?.type === 'conveyor' && entity.soundEvents);
  }

  get hasLoops() { return this.loopSources.length > 0 || this.belts.length > 0; }
  get hasMusic() { return this.musics.length > 0; }

  /**
   * SONS-1 (note 61): a door lets the sound through as far as its leaf is drawn open, eased like
   * the view's (the next room rises with the opening, and falls to its least once it is shut).
   */
  readonly open = (door: Entity) => {
    const open = this.world.active(door.id);
    const seconds = doorSeconds(door);
    if (seconds <= 0) return open;
    let motion = this.doors.get(door.id);
    if (!motion) this.doors.set(door.id, motion = new DoorMotion(open, this.world.seconds));
    return motion.update(open, this.world.seconds, seconds).progress;
  };
  /** What goes along with a piece of furniture is heard from where it is now (PORTER-2). */
  readonly place = (entity: Entity) => (this.world.riderOn(entity.id) ? this.world.position(entity) : entity.position);

  /** How the sound of `source` gets here. */
  path(source: Entity) {
    return soundPath(source, this.listener(), this.barriers, this.open, this.place(source));
  }

  /** The sound of a signal that changes: a machine's start or stop (A5) before its usual cue; a conveyor's follow its speed. */
  signalSound(entity: Entity | undefined, value: Signal) {
    const on = typeof value === 'number' ? value !== 0 : value;
    const phase = entity?.mechanism?.type !== 'conveyor' ? (on ? entity?.soundEvents?.start : entity?.soundEvents?.stop) : undefined;
    const cue = cueForSignal(entity, value);
    return phase ?? (cue && resolveCue(cue, entity?.soundCues?.[cue]));
  }

  /** The continuous sounds now; `turned` is told each belt that started or stopped since the last time. */
  loops(turned: (belt: Entity, running: boolean) => void): readonly LoopLevel[] {
    const { world } = this;
    this.hearing.update(this.listener());
    this.loopSources.forEach((entity, index) => {
      const level = this.levels[index]!;
      const belt = entity.mechanism?.type === 'conveyor' ? Math.abs(world.beltSpeed(entity.id)) : -1;
      // A machine's run phase sounds while it runs: a conveyor while its belt moves (its pitch
      // following the speed), another mechanism while it is on.
      // A conveyor sounds while its belt moves (SONS-1: its synthesised hum too, never when stopped).
      const running = belt >= 0 ? belt > 0.05 : !level.sound || world.active(entity.id);
      const pace = belt > 0 && entity.mechanism?.type === 'conveyor' ? Math.min(1, belt / Math.max(0.1, Math.abs(entity.mechanism.speed))) : 1;
      level.gain = running ? this.hearing.gains[index]! * (entity.soundLoop?.gain ?? 1) * (level.sound ? 1 : 0.6 + 0.4 * pace) : 0;
      level.rate = belt > 0 ? 0.6 + 0.4 * pace : 1;
      level.muffled = this.hearing.muffled[index] === 1;
    });
    for (const belt of this.belts) {
      const running = Math.abs(world.beltSpeed(belt.id)) > 0.05;
      if (running !== (this.beltRunning.get(belt.id) ?? false)) { this.beltRunning.set(belt.id, running); turned(belt, running); }
    }
    return this.levels;
  }

  /** The music heard now. None plays: the first one, silent, gets its instruments ready so that it starts on time. */
  music(light: boolean): MusicLevel | undefined {
    if (!this.musics.length) return undefined;
    this.hearingMusic.update(this.listener());
    const { gains, muffled } = this.hearingMusic;
    let best = -1;
    this.musics.forEach((source, index) => {
      // Each starts from its beginning when it is turned on, and goes on while it is out of reach.
      if (!this.world.musicOn(source.entity.id)) source.since = -1;
      else {
        if (source.since < 0) source.since = this.world.seconds;
        if (best < 0 || gains[index]! > gains[best]!) best = index;
      }
    });
    const heard = this.musics[Math.max(0, best)]!;
    const { entity: { id }, music } = heard;
    const stage = evolves(music) ? this.world.musicStage(music) : undefined;
    const on = this.world.musicTracks(music);
    return best < 0 ? { id, music, gain: 0, muffled: false, at: 0, stage, on, light } : { id, music, gain: gains[best]!, muffled: muffled[best] === 1, at: this.world.seconds - heard.since, stage, on, light };
  }
}
