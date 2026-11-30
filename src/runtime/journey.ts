import { checkpointSchema, checkpointV1Schema, type Checkpoint } from './checkpoint';
import * as z from 'zod/mini';
import { World } from './world';

const coordinate = z.number().check(z.gte(-100), z.lte(100));
const position = z.tuple([coordinate, coordinate, coordinate]);
const manifestSchema = z.strictObject({
  id: z._default(z.string().check(z.regex(/^[a-z][a-z0-9-]{0,63}$/)), 'atelier-annexe-v1'),
  title: z.optional(z.string().check(z.minLength(1), z.maxLength(80))),
  entry: z.string(),
  /** Earlier campaign ids whose v1 checkpoints can be migrated into this campaign. */
  migratesFrom: z._default(z.array(z.string()).check(z.maxLength(8)), []),
  /** Optional end of the campaign: an entity whose active signal means the visit is complete. */
  goal: z.optional(z.strictObject({ room: z.string(), entity: z.string(), message: z.string().check(z.minLength(1), z.maxLength(160)) })),
  routes: z.array(z.strictObject({
    from: z.string(), exit: z.string(), to: z.string(), spawn: position,
  })),
});

export class Journey {
  private readonly rooms: Map<string, World>;
  private readonly routes = new Map<string, z.infer<typeof manifestSchema>['routes'][number]>();
  private readonly manifest: z.infer<typeof manifestSchema>;
  active: World;
  private readonly attempts = new Map<string, number>();
  private readonly arrivals = new Map<string, [number, number, number]>();

  constructor(rooms: unknown[], manifest: unknown) {
    const parsed = manifestSchema.parse(manifest);
    this.manifest = parsed;
    const worlds = rooms.map(room => new World(room));
    this.rooms = new Map(worlds.map(world => [world.room.id, world]));
    const entry = this.rooms.get(parsed.entry);
    if (!entry || this.rooms.size !== worlds.length) throw new Error('Salles de liaison invalides.');
    this.active = entry;
    this.arrivals.set(entry.room.id, [...entry.room.spawn]);
    for (const route of parsed.routes) {
      const source = this.rooms.get(route.from);
      const destination = this.rooms.get(route.to);
      const key = this.key(route.from, route.exit);
      if (!source?.room.entities.some(entity => entity.id === route.exit && entity.mechanism?.type === 'exit') ||
          !destination || this.routes.has(key) || !destination.canSpawn(route.spawn)) {
        throw new Error(`Liaison invalide : ${key}`);
      }
      this.routes.set(key, route);
    }
    const goal = parsed.goal;
    if (goal && !this.rooms.get(goal.room)?.room.entities.some(entity => entity.id === goal.entity)) {
      throw new Error(`Objectif de campagne invalide : ${goal.room}/${goal.entity}`);
    }
  }

  /** The completion message once the goal signal is active, otherwise undefined. */
  get completion() {
    const goal = this.manifest.goal;
    return goal && this.rooms.get(goal.room)?.active(goal.entity) ? goal.message : undefined;
  }

  get campaign() {
    return this.manifest.id;
  }

  /** Rooms in campaign order, for progress displays. */
  get roomIds() {
    return [...this.rooms.keys()];
  }

  checkpoint(): Checkpoint {
    return {
      version: 2,
      campaign: this.manifest.id,
      room: this.active.room.id,
      worlds: Array.from(this.rooms, ([room, world]) => ({ room, snapshot: world.snapshot() })),
      attempts: Object.fromEntries(this.attempts),
      arrivals: Object.fromEntries(this.arrivals),
    };
  }

  /** Restores a v2 checkpoint or migrates a v1 one; never applies a partial state. */
  restore(input: unknown) {
    const current = checkpointSchema.safeParse(input);
    const restored = current.success ? this.fromSnapshots(current.data) : this.fromV1(input);
    if (!restored) return false;
    for (const [id, world] of restored.worlds) this.rooms.set(id, world);
    this.active = restored.active;
    if (current.success) {
      this.attempts.clear();
      for (const [room, count] of Object.entries(current.data.attempts)) if (this.rooms.has(room)) this.attempts.set(room, count);
      for (const [room, spawn] of Object.entries(current.data.arrivals)) if (this.rooms.has(room)) this.arrivals.set(room, spawn);
    }
    return true;
  }

  private fromSnapshots(saved: Checkpoint) {
    if (saved.campaign !== this.manifest.id) return undefined;
    const records = new Map(saved.worlds.map(record => [record.room, record.snapshot]));
    if (records.size !== saved.worlds.length || records.size !== this.rooms.size) return undefined;
    const worlds = new Map<string, World>();
    for (const [id, current] of this.rooms) {
      const snapshot = records.get(id);
      const world = snapshot && World.restore(current.room, snapshot);
      if (!world) return undefined;
      worlds.set(id, world);
    }
    const active = worlds.get(saved.room);
    return active ? { worlds, active } : undefined;
  }

  private fromV1(input: unknown) {
    const parsed = checkpointV1Schema.safeParse(input);
    if (!parsed.success) return undefined;
    const saved = parsed.data;
    if (saved.campaign !== this.manifest.id && !this.manifest.migratesFrom.includes(saved.campaign)) return undefined;
    const records = new Map(saved.switches.map(record => [record.room, record.values]));
    if (records.size !== saved.switches.length || ![...records.keys()].every(id => this.rooms.has(id))) return undefined;
    const worlds = new Map<string, World>();
    for (const [id, current] of this.rooms) {
      const world = new World(current.room);
      const values = records.get(id);
      if (values && !world.restoreSwitches(values)) return undefined;
      worlds.set(id, world);
    }
    const active = worlds.get(saved.room);
    if (!active?.canSpawn(saved.position)) return undefined;
    active.player.splice(0, 3, ...saved.position);
    return { worlds, active };
  }

  private key(room: string, exit: string) {
    return `${room}/${exit}`;
  }

  enter(exit: string): World | undefined {
    const target = this.active.nearestInteractable();
    const route = this.routes.get(this.key(this.active.room.id, exit));
    if (!route || target?.id !== exit || !this.active.canExit(target)) return;
    const next = this.rooms.get(route.to);
    if (!next?.canSpawn(route.spawn)) return;
    next.player.splice(0, 3, ...route.spawn);
    next.moving = false;
    next.stopDrive();
    this.arrivals.set(next.room.id, [...route.spawn]);
    this.active = next;
    return next;
  }

  /** Current attempt number in the active room (starts at 1). */
  get attempt() {
    return this.attempts.get(this.active.room.id) ?? 1;
  }

  /**
   * Starts the active room again from its initial state, at the point where the robot entered
   * it. Other rooms keep their state: a new attempt never rewinds the rest of the visit.
   */
  restartActive() {
    const id = this.active.room.id;
    const fresh = new World(this.active.room);
    const arrival = this.arrivals.get(id) ?? fresh.room.spawn;
    if (fresh.canSpawn(arrival)) fresh.player.splice(0, 3, ...arrival);
    this.rooms.set(id, fresh);
    this.attempts.set(id, this.attempt + 1);
    this.active = fresh;
    return fresh;
  }
}
