import type { RobotStart } from '../../content/animation/robot-start';
import { TICK_SECONDS } from '../../core/clock';
import { entityMotions } from '../../content/clerk-copy';
import { knownModel } from '../../content/model-pieces';
import type { Room } from '../../content/room';
import type { RobotAction } from '../../content/animation/schema';
import type { AnimationValue, PropertyId } from '../../content/animation/properties';
import { AnimationEngine, type AnimationHost } from '../../runtime/animation/engine';
import type { PropertyGroup } from '../../runtime/animation/compile';

type Signal = boolean | number;
type Vec3 = [number, number, number];
export type PreviewMode = 'isolated' | 'synchronised';

/** Speed of the stand-in robot of the preview (the game drives the real one with its own physics). */
const ROBOT_SPEED = 1.1;
const ROBOT_TURN = 2.4;

/**
 * Preview of the animations of a document, for the Studio's edit view. It owns an engine built
 * from the edited room and a stand-in for the world: nothing is written to the document, the
 * edit world or the game. The engine is the game's, so what the timeline shows is what the game
 * computes; what a preview cannot know is replaced by simple, declared rules:
 * - signals come from the test tools (`forced`) or from what the animations output, else false;
 * - nothing blocks a moving solid, and nothing rides it;
 * - robot actions are accepted and a stand-in robot goes straight to its goals.
 * « Tester » plays the same clips in the real simulation.
 */
export class AnimationPreview {
  readonly engine: AnimationEngine;
  /** Seconds the preview has run. */
  seconds = 0;
  /** Signals forced from the Studio (entity id, or `entity:port` for one input). */
  readonly forced = new Map<string, Signal>();
  /** Stand-in robot: where the cinematic tracks have taken it. */
  readonly robot: { position: Vec3; heading: number };
  /** Robot actions the clips asked for, most recent last (bounded). */
  readonly actions: RobotAction[] = [];
  speed = 1;
  private readonly outputs = new Map<string, Signal>();
  private readonly positions: Map<string, readonly number[]>;
  private readonly sources = new Map<string, string>();
  private readonly start: { position: Vec3; heading: number };
  private playing = false;
  /** When ▶ last left the rest pose: the joints take their `fade` to follow, as in the game; undefined: placed by hand. */
  private begun: number | undefined;
  private readonly rests = new Map<PropertyGroup, number>();
  private readonly groups = new Map<string, PropertyGroup>();
  private readonly scratch: number[] = [];

  /** `from`: where R-01 is supposed to be when the open clip starts (`robotStartOf`), else the room's start and heading. */
  constructor(readonly room: Room, from?: RobotStart) {
    this.positions = new Map(room.entities.map(entity => [entity.id, entity.position]));
    for (const link of room.links) this.sources.set(`${link.to}:${link.input ?? 'in'}`, link.from);
    this.start = from
      ? { position: [from.position[0], from.position[1], from.position[2]], heading: from.heading * Math.PI / 180 }
      : { position: [room.spawn[0], room.spawn[1], room.spawn[2]], heading: (room.spawnHeading ?? 0) * Math.PI / 180 };
    this.robot = { position: [...this.start.position], heading: this.start.heading };
    const seconds = () => this.seconds;
    const host: AnimationHost = {
      get seconds() { return seconds(); },
      input: (entity, port) => {
        const forced = this.forced.get(`${entity}:${port}`);
        if (forced !== undefined) return forced;
        const source = this.sources.get(`${entity}:${port}`);
        return source === undefined ? undefined : this.signal(source);
      },
      signal: entity => this.signal(entity),
      output: entity => this.outputs.get(entity),
      commit: updates => {
        for (const [entity, value] of updates) this.outputs.set(entity, value);
        return true;
      },
      blocked: () => false,
      shift: () => undefined,
      moved: () => undefined,
      robot: action => {
        if (this.actions.length >= 32) this.actions.shift();
        this.actions.push(action);
        return true;
      },
      robotPose: () => ({ position: this.robot.position, heading: this.robot.heading, turning: 0 }),
      locate: entity => {
        const base = this.positions.get(entity);
        if (!base) return undefined;
        const offset = this.engine.offset(entity);
        return [base[0]! + offset[0], base[1]! + offset[1], base[2]! + offset[2]];
      },
    };
    this.engine = new AnimationEngine(room.animations, room.entities, host, true);
    this.engine.tracing = true;
    const evaluate = this.engine.evaluate.bind(this.engine);
    this.engine.evaluate = (group, out, base) => {
      const value = evaluate(group, out, base);
      if (this.begun === undefined || !this.playing || group.part === undefined || !group.fade || typeof value !== 'number') return value;
      const done = (this.seconds - this.begun) / group.fade;
      if (done >= 1) return value;
      const rest = this.rest(group);
      return rest + (value - rest) * done * done * (3 - 2 * done);
    };
    for (const group of this.engine.compiled.groups) if (group.part === undefined) this.groups.set(`${group.target}\n${group.property}`, group);
  }

  /**
   * Value the preview shows now for a property of an entity, or undefined when no playing or
   * placed clip writes it (the entity then shows the room's own value).
   */
  value(entity: string, property: PropertyId): AnimationValue | undefined {
    const group = this.groups.get(`${entity}\n${property}`);
    if (!group || !this.engine.written(group)) return undefined;
    const value = this.engine.evaluate(group, this.scratch);
    return typeof value === 'object' ? [...value] : value;
  }

  /** Where a joint stands when nothing moves it (share of its travel). */
  private rest(group: PropertyGroup) {
    let rest = this.rests.get(group);
    if (rest === undefined) {
      const entity = this.room.entities.find(({ id }) => id === group.target);
      rest = (entity && entityMotions(entity, entity.importedModel ? knownModel(entity.importedModel)?.manifest : undefined)?.find(({ id }) => id === group.part)?.rest) ?? 0;
      this.rests.set(group, rest);
    }
    return rest;
  }

  /** Signal of an entity as the preview knows it. */
  signal(entity: string): Signal {
    return this.forced.get(entity) ?? this.outputs.get(entity) ?? false;
  }

  get running() {
    return this.playing;
  }

  /** State of one clip (status, time, what it waits for). */
  state(clip: string) {
    return this.engine.describe().find(item => item.id === clip);
  }

  /** Clips that start with the level: the synchronised preview plays them with the edited one. */
  private companions(clip: string | undefined) {
    return (this.room.animations?.clips ?? []).filter(item => item.autoplay && item.id !== clip).map(item => item.id);
  }

  /** Plays `clip` from where it is (from its start when idle or done); `synchronised` also plays the clips that start with the level. */
  play(clip: string, mode: PreviewMode) {
    const state = this.state(clip);
    if (!state) return;
    if (state.status !== 'playing') this.begun = state.status !== 'paused' || state.time < 1e-6 ? this.seconds : undefined;
    if (state.status === 'paused') this.engine.pause(clip, false);
    else if (state.status !== 'playing') this.engine.play(clip);
    if (mode === 'synchronised') {
      for (const other of this.companions(clip)) {
        const status = this.state(other)?.status;
        if (status === 'paused') this.engine.pause(other, false);
        else if (status !== 'playing') this.engine.play(other);
      }
    }
    this.playing = true;
  }

  /** Lets the engine run although no clip plays yet: a forced signal may start one at the next step. */
  wake() {
    this.playing = true;
  }

  pause() {
    for (const clip of this.engine.describe()) if (clip.status === 'playing') this.engine.pause(clip.id, true);
    this.playing = false;
  }

  /** Everything back to the room as it is authored. */
  stop() {
    for (const clip of this.engine.describe()) this.engine.stop(clip.id);
    this.playing = false;
    this.seconds = 0;
    this.outputs.clear();
    this.actions.length = 0;
    this.robot.position = [...this.start.position];
    this.robot.heading = this.start.heading;
    // One step applies the stops (solids back to their place, outputs written).
    this.engine.step(0);
  }

  /** Shows `clip` at `time` seconds of its play, paused; `synchronised` puts the level's clips at the same instant. */
  seek(clip: string, time: number, mode: PreviewMode) {
    this.playing = false;
    this.begun = undefined;
    this.engine.seek(clip, time);
    if (mode === 'synchronised') for (const other of this.companions(clip)) this.engine.seek(other, time);
    this.engine.step(0);
  }

  /** One simulation step forward, whatever is paused (« tick suivant »). */
  stepOnce(clip: string, mode: PreviewMode) {
    this.play(clip, mode);
    this.advance(TICK_SECONDS);
    this.pause();
  }

  /** Called by the session's loop at each simulation step while the preview plays. */
  tick(seconds: number) {
    if (this.playing) this.advance(seconds * this.speed);
  }

  private advance(seconds: number) {
    this.seconds += seconds;
    const drive = this.engine.robotDrive();
    if (drive) {
      // Same conventions as the game: heading 0 looks towards −Z, positive steering turns right.
      this.robot.heading -= drive.steering * ROBOT_TURN * seconds;
      this.robot.position[0] -= Math.sin(this.robot.heading) * drive.throttle * ROBOT_SPEED * seconds;
      this.robot.position[2] -= Math.cos(this.robot.heading) * drive.throttle * ROBOT_SPEED * seconds;
    }
    this.engine.step(seconds);
    if (!this.engine.describe().some(clip => clip.status === 'playing')) this.playing = false;
  }
}
