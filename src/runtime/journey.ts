import { checkpointSchema, savedPhotoSchema, type Checkpoint, type SavedPhoto } from './checkpoint';
import type { KeptPhotoData } from './checkpoint-legacy';
import * as z from 'zod/mini';
import { World, type WorldOptions } from './world';
import type { GameVariables } from './terminals-state';
import type { CapabilityId } from '../content/level-settings';
import { campaignManifestSchema } from '../content/campaign-manifest';

export { campaignManifestSchema };
export type { CampaignManifest } from '../content/campaign-manifest';

/**
 * What became of a save (DP9, lot G8):
 * - `restored`: this very campaign, resumed as saved;
 * - `migrated`: an earlier version the campaign declares (`migratesFrom`), resumed; rooms whose
 *   saved state no longer fits start again as authored (`reset`);
 * - `other-game`: a campaign this one does not declare;
 * - `changed`: its rooms no longer fit (a room missing, an object in two places…);
 * - `unreadable`: not a save of a known format.
 * Only the first two change the visit.
 */
export type ResumeResult =
  | { readonly state: 'restored' }
  | { readonly state: 'migrated'; readonly from: string; readonly reset: readonly string[] }
  | { readonly state: 'other-game'; readonly campaign: string }
  | { readonly state: 'changed' | 'unreadable' };

interface RestorePlan {
  readonly outcome: ResumeResult;
  readonly saved: Checkpoint;
  readonly worlds: Map<string, World>;
  readonly active: World;
  readonly acquired: Set<CapabilityId>;
  readonly globals: GameVariables;
}

export class Journey {
  private readonly rooms: Map<string, World>;
  private readonly routes = new Map<string, z.infer<typeof campaignManifestSchema>['routes'][number]>();
  private readonly manifest: z.infer<typeof campaignManifestSchema>;
  active: World;
  private readonly attempts = new Map<string, number>();
  private readonly arrivals = new Map<string, [number, number, number]>();
  /**
   * Travelling objects (`carry` keys) the robot carries that the active room does not know: they
   * follow the robot until a room that declares them (never lost, never duplicated).
   */
  private readonly bag = new Set<string>();
  /** Photos recorded on the photo floppies (by floppy key), saved with the visit. */
  readonly photos = new Map<string, SavedPhoto>();
  /**
   * A v2 save's red photo memory (inline JPEG), to put on the campaign's first photo floppy once
   * decoded; saved again as a v3 photo. Undefined once handled or when there is none.
   */
  legacyPhoto?: { disk: string; data: KeptPhotoData };
  /**
   * Capabilities installed by floppy during the visit, one set shared by every room (each world
   * snapshot stores it, so a checkpoint keeps it without a field of its own).
   */
  private acquired = new Set<CapabilityId>();
  /** Terminal variables of scope « game » (docs/47 § 19), one table shared by every room the same way. */
  private globals: GameVariables = new Map();

  constructor(rooms: unknown[], manifest: unknown) {
    const parsed = campaignManifestSchema.parse(manifest);
    this.manifest = parsed;
    const worlds = rooms.map(room => new World(room, this.worldOptions()));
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
    // A travelling object starts in exactly one room (`home`), the other rooms wait for it.
    const homes = new Map<string, number>();
    for (const world of worlds) for (const entity of world.room.entities) {
      const carry = entity.mechanism?.type === 'item' ? entity.mechanism.carry : undefined;
      if (carry) homes.set(carry.key, (homes.get(carry.key) ?? 0) + (carry.home ? 1 : 0));
    }
    for (const [key, count] of homes) if (count !== 1) throw new Error(`Objet transporté « ${key} » : une seule salle de départ attendue (${count}).`);
    const goal = parsed.goal;
    if (goal && !this.rooms.get(goal.room)?.room.entities.some(entity => entity.id === goal.entity)) {
      throw new Error(`Objectif de campagne invalide : ${goal.room}/${goal.entity}`);
    }
  }

  /** Objectives achieved in every room but this one. */
  private readonly elsewhere = (room: string) => {
    let count = 0;
    for (const [id, world] of this.rooms) if (id !== room) count += world.objectivesProven;
    return count;
  };

  private worldOptions(acquired = this.acquired, globals = this.globals): WorldOptions {
    return { campaign: this.manifest?.capabilities, acquired, globals, elsewhere: this.elsewhere };
  }

  /** Capabilities installed by floppy during the visit. */
  get installed(): readonly CapabilityId[] {
    return [...this.acquired];
  }

  /** The completion message once the goal signal is active, otherwise undefined. */
  get completion() {
    const goal = this.manifest.goal;
    return goal && this.rooms.get(goal.room)?.active(goal.entity) ? goal.message : undefined;
  }

  /** R-01 took an exit of a room that leads nowhere else: the game is over, nothing is left to resume. */
  get finished() {
    return this.active.won && !this.manifest.routes.some(route => route.from === this.active.room.id);
  }

  get campaign() {
    return this.manifest.id;
  }

  /** Title of the campaign for the player (« Complexe R-01 »), if the manifest gives one. */
  get campaignTitle() {
    return this.manifest.title;
  }

  /** The rooms of the campaign as authored, in campaign order (what the visit has to draw). */
  get roomDocuments() {
    return [...this.rooms.values()].map(world => world.room);
  }

  /** Rooms in campaign order, for progress displays. */
  get roomIds() {
    return [...this.rooms.keys()];
  }

  checkpoint(): Checkpoint {
    return {
      version: 3,
      campaign: this.manifest.id,
      room: this.active.room.id,
      worlds: Array.from(this.rooms, ([room, world]) => ({ room, snapshot: world.snapshot() })),
      attempts: Object.fromEntries(this.attempts),
      arrivals: Object.fromEntries(this.arrivals),
      bag: [...this.bag],
      photos: [...this.photos.values()],
    };
  }

  /** The campaign's first photo floppy (room order), where a v2 red photo memory goes. */
  private firstPhotoDisk() {
    for (const world of this.rooms.values()) {
      const disk = world.photoDisks[0];
      if (disk) return world.photoDiskKey(disk.id);
    }
    return undefined;
  }

  /** Restores a v3 checkpoint of this campaign or of one it migrates from; never applies a partial state. */
  restore(input: unknown) {
    const plan = this.plan(input);
    if (!('saved' in plan)) return false;
    this.apply(plan);
    return true;
  }

  /**
   * Resumes a save of any version (DP9): a v1 or v2 one is upgraded first, by a module loaded only
   * then. One that cannot resume leaves the visit as it starts.
   */
  async resume(input: unknown): Promise<ResumeResult> {
    const version = typeof input === 'object' && input !== null ? (input as { version?: unknown }).version : undefined;
    let checkpoint = input;
    let legacyPhoto: KeptPhotoData | undefined;
    if (version === 1 || version === 2) {
      const campaign = (input as { campaign?: unknown }).campaign;
      if (typeof campaign === 'string' && !this.accepts(campaign)) return { state: 'other-game', campaign };
      const { upgradeCheckpoint } = await import('./checkpoint-legacy');
      const upgraded = upgradeCheckpoint(input, checkpointSchema, id => {
        const world = this.rooms.get(id);
        return world && new World(world.room, this.worldOptions(new Set(), new Map()));
      });
      if (typeof upgraded === 'string') return { state: upgraded };
      checkpoint = upgraded.checkpoint;
      legacyPhoto = upgraded.legacyPhoto;
    }
    const plan = this.plan(checkpoint);
    if (!('saved' in plan)) return plan;
    this.apply(plan);
    const disk = legacyPhoto ? this.firstPhotoDisk() : undefined;
    this.legacyPhoto = disk && legacyPhoto ? { disk, data: legacyPhoto } : undefined;
    return plan.outcome;
  }

  /** A save of this campaign, or of an earlier version it declares. */
  private accepts(campaign: string) {
    return campaign === this.manifest.id || this.manifest.migratesFrom.includes(campaign);
  }

  /**
   * The visit a v3 checkpoint describes, built aside: the current visit is untouched until `apply`.
   * A save of this very campaign must fit exactly; one of an earlier version keeps what still fits.
   */
  private plan(input: unknown): RestorePlan | ResumeResult {
    const parsed = checkpointSchema.safeParse(input);
    if (!parsed.success) return { state: 'unreadable' };
    const saved = parsed.data;
    if (!this.accepts(saved.campaign)) return { state: 'other-game', campaign: saved.campaign };
    const migrated = saved.campaign !== this.manifest.id;
    const changed = { state: 'changed' } as const;
    const records = new Map(saved.worlds.map(record => [record.room, record.snapshot]));
    if (records.size !== saved.worlds.length) return changed;
    // A room added to the campaign since the save starts as authored (the save does not know it);
    // a saved room the campaign no longer has is an error of this version, a removal of a later one.
    if (!migrated && ![...records.keys()].every(id => this.rooms.has(id))) return changed;
    const worlds = new Map<string, World>();
    // Fresh sets: a refused checkpoint leaves the current visit untouched.
    const acquired = new Set<CapabilityId>();
    const globals: GameVariables = new Map();
    const reset: string[] = [];
    for (const [id, current] of this.rooms) {
      const snapshot = records.get(id);
      let world = snapshot ? World.restore(current.room, snapshot, this.worldOptions(acquired, globals)) : new World(current.room, this.worldOptions(acquired, globals));
      if (!world) {
        if (!migrated) return changed;
        world = new World(current.room, this.worldOptions(acquired, globals));
        reset.push(id);
      }
      worlds.set(id, world);
    }
    const active = worlds.get(saved.room);
    // Each travelling object is in exactly one place: one room or the robot's bag.
    if (!active || !Journey.consistent(worlds.values(), saved.bag)) return changed;
    return { outcome: migrated ? { state: 'migrated', from: saved.campaign, reset } : { state: 'restored' }, saved, worlds, active, acquired, globals };
  }

  private apply({ saved, worlds, active, acquired, globals }: RestorePlan) {
    for (const [id, world] of worlds) this.rooms.set(id, world);
    this.active = active;
    this.acquired = acquired;
    this.globals = globals;
    this.attempts.clear();
    for (const [room, count] of Object.entries(saved.attempts)) if (this.rooms.has(room)) this.attempts.set(room, count);
    for (const [room, spawn] of Object.entries(saved.arrivals)) if (this.rooms.has(room)) this.arrivals.set(room, spawn);
    this.bag.clear();
    for (const key of saved.bag) this.bag.add(key);
    this.photos.clear();
    for (const photo of saved.photos) this.photos.set(photo.disk, photo);
    this.legacyPhoto = undefined;
  }

  /** Every travelling key is present in at most one room, and never both in a room and the bag. */
  private static consistent(worlds: Iterable<World>, bag: readonly string[]) {
    const seen = new Set(bag);
    if (seen.size !== bag.length) return false;
    for (const world of worlds) {
      for (const key of world.presentKeys) {
        if (seen.has(key)) return false;
        seen.add(key);
      }
    }
    return true;
  }

  /** Travelling objects the robot carries right now (active room and bag). */
  get carrying(): string[] {
    const here = this.active.room.entities.flatMap(({ mechanism }) =>
      mechanism?.type === 'item' && mechanism.carry && this.active.carries(mechanism.carry.key)?.carried ? [mechanism.carry.key] : []);
    return [...here, ...this.bag];
  }

  /**
   * Records the photo of a photo floppy (its picture is stored beside the save under
   * `photoBlobKey`). One photo per floppy: it replaces the one before. A malformed one is ignored.
   */
  keepDiskPhoto(photo: unknown) {
    const parsed = savedPhotoSchema.safeParse(photo);
    if (!parsed.success) return false;
    this.photos.set(parsed.data.disk, parsed.data);
    return true;
  }

  /** Title of a room of the campaign. */
  roomTitle(id: string) {
    return this.rooms.get(id)?.room.title ?? id;
  }

  /** Names of the travelling objects the robot carries (from the room that declares each one). */
  get carryingLabels(): string[] {
    return this.carrying.map(key => {
      for (const world of this.rooms.values()) {
        const item = world.room.entities.find(({ mechanism }) => mechanism?.type === 'item' && mechanism.carry?.key === key);
        if (item) return item.label;
      }
      return key;
    });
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
    this.active.leave();
    // The travelling objects follow the robot; the next room takes those it knows.
    const carried = [...this.bag, ...this.active.release()];
    this.bag.clear();
    for (const key of carried) if (!next.receive(key)) this.bag.add(key);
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
    const previous = this.active;
    // Installed capabilities stay: a new attempt never takes one away.
    const fresh = new World(this.active.room, this.worldOptions());
    // Travelling objects: those now in another room (or in the bag) stay there; those brought
    // into this room from elsewhere go back to the robot instead of vanishing with the reset.
    const elsewhere = new Set(this.bag);
    for (const [room, world] of this.rooms) if (room !== id) for (const key of world.presentKeys) elsewhere.add(key);
    for (const entity of fresh.room.entities) {
      const carry = entity.mechanism?.type === 'item' ? entity.mechanism.carry : undefined;
      if (!carry) continue;
      if (elsewhere.has(carry.key)) fresh.sendAway(carry.key);
      else if (!carry.home && previous.carries(carry.key)?.here && !fresh.receive(carry.key)) this.bag.add(carry.key);
    }
    const arrival = this.arrivals.get(id) ?? fresh.room.spawn;
    if (fresh.canSpawn(arrival)) fresh.player.splice(0, 3, ...arrival);
    this.rooms.set(id, fresh);
    this.attempts.set(id, this.attempt + 1);
    this.active = fresh;
    return fresh;
  }
}
