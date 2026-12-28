import { motionCycles } from '../../content/motion-cycle';
import type { Entity, Room } from '../../content/room';
import { TICK_SECONDS } from '../../core/clock';
import { World } from '../../runtime/world';

/** What R-01 presses, turns or steps on to say yes or no. */
const PRESSED = new Set(['switch', 'timed-button', 'plate', 'terminal']);

/** What starts what moves by itself: the sources of the machines, the belts, the rounds. */
function starters(room: Room): string[] {
  const moving = new Set([...motionCycles(room).map(cycle => cycle.entity), ...room.entities.filter(entity => entity.mechanism?.type === 'conveyor').map(entity => entity.id)]);
  return [...new Set(room.links.filter(link => moving.has(link.to) && link.input === 'in').map(link => link.from))];
}

/** The controls of the player behind these signals, through whatever logic. */
function controlsBehind(room: Room, signals: readonly string[]): Entity[] {
  const byId = new Map(room.entities.map(entity => [entity.id, entity]));
  const seen = new Set(signals);
  for (const id of seen) for (const link of room.links) if (link.to === id) seen.add(link.from);
  return [...seen].flatMap(id => {
    const entity = byId.get(id);
    return entity?.mechanism && PRESSED.has(entity.mechanism.type) ? [entity] : [];
  });
}

/**
 * The level running in the edit view (lot FINITION-5, docs/190): the very world of the game, with
 * R-01 left standing at its start. Nothing of it is written to the document nor to the edit world.
 * What the player would have to press for the machines to run is held pressed (`controls`), and
 * said: the author can release it to see the line stop.
 */
export class LiveRun {
  world: World;
  speed = 1;
  /** The controls held for the run, and whether each is pressed now. */
  readonly controls = new Map<string, boolean>();
  /** After each step of the game: what it asked to be heard is still there. */
  stepped: (() => void) | undefined;
  private due = 0;

  constructor(room: Room) {
    this.world = new World(room);
    const signals = starters(room);
    const running = () => signals.filter(id => this.world.active(id)).length;
    let best = running();
    for (const { id } of controlsBehind(room, signals)) {
      if (this.world.active(id)) continue;
      this.world.force(id, true);
      const now = running();
      // An emergency stop is a control too: pressed, less would run.
      if (now > best) { best = now; this.controls.set(id, true); } else this.world.force(id, undefined);
    }
  }

  /** Seconds the level has run. */
  get seconds() {
    return this.world.seconds;
  }

  press(id: string, on: boolean) {
    if (!this.controls.has(id)) return;
    this.controls.set(id, on);
    this.world.force(id, on);
  }

  /** The document changed: the run goes on from the same instant when it can, else from the start. */
  follow(room: Room) {
    const next = World.restore(room, this.world.snapshot()) ?? new World(room);
    for (const [id, on] of this.controls) if (!next.force(id, on)) this.controls.delete(id);
    this.world = next;
  }

  /** By whole steps of the game, whatever the speed: slower or faster, the same run. */
  tick() {
    for (this.due += this.speed; this.due >= 1 - 1e-9; this.due--) {
      this.world.step(0, 0, TICK_SECONDS);
      this.stepped?.();
    }
  }
}
