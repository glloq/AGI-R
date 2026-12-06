import core from './fixtures/campaign-v1/core.json';
import optics from './fixtures/campaign-v1/optics-bay.json';
import relay from './fixtures/campaign-v1/relay-hall.json';
import vault from './fixtures/campaign-v1/vault.json';
import { OBJECT_GALLERY, VOICE_GALLERY } from '../src/content/asset-gallery-specs';
import { levelsRoom } from '../src/content/campaign/levels-room';
import { type Entity } from '../src/content/room';
import { roomSchema } from '../src/content/room-migrations';
import { World } from '../src/runtime/world';
import { loadLabScenes } from './lab-scenes';

/**
 * Equivalence of the signal model before and after numbers replaced angles (docs/35, SN-1).
 * The reference (tests/fixtures/signal-equivalence-v15.json) was recorded with the angle engine:
 * for every room, a list of control positions and, for each one, what the room does (every
 * mechanism's state, door and slider places, optical orientations, diaphragm openings).
 */
export type Assignment = Record<string, number | boolean>;
export interface Reference {
  readonly key: string;
  /** Controls whose own value changes meaning (levers, cranks, transmissions, sums, selectors). */
  readonly skip: readonly string[];
  readonly cases: readonly { readonly set: Assignment; readonly state: Record<string, unknown> }[];
}

export async function equivalenceRooms() {
  const scenes = await loadLabScenes();
  // A wing of a merged asset gallery (ADR 0080) is compared as it was recorded: its own room.
  const wings = new Map([...OBJECT_GALLERY.wings, ...VOICE_GALLERY.wings].map(wing => [wing.key, wing]));
  return [
    ...await Promise.all(scenes.map(async scene => ({ key: scene.key, room: roomSchema.parse(wings.has(scene.key) ? await wings.get(scene.key)!.build() : scene.room) }))),
    ...([['campagne-core', core], ['campagne-optics-bay', optics], ['campagne-relay-hall', relay], ['campagne-vault', vault]] as const)
      .map(([key, room]) => ({ key, room: roomSchema.parse(room) })),
    { key: 'campagne-levels', room: levelsRoom() },
  ];
}

const round = (value: number) => Math.round(value * 1e6) / 1e6;
const rotating = new Set(['mirror', 'lens', 'splitter', 'prism']);

/** What the room does now: compared across the two engines. */
export function roomState(world: World, skip: ReadonlySet<string>) {
  const state: Record<string, unknown> = {};
  const apertures = (world as unknown as { apertures: readonly { entity: Entity; opening: number }[] }).apertures;
  for (const entity of world.room.entities) {
    const type = entity.mechanism?.type;
    if (!type || skip.has(entity.id)) continue;
    const item: Record<string, unknown> = { on: world.active(entity.id) };
    if (type === 'door' || type === 'slider' || type === 'elevator' || entity.mount) item.at = world.position(entity).map(round);
    if (rotating.has(type)) item.angle = round(world.angle(entity.id));
    if (type === 'mirror' && entity.mechanism?.type === 'mirror' && entity.mechanism.gimbal) item.tilt = round(world.tilt(entity.id));
    if (type === 'aperture') item.opening = round(apertures.find(element => element.entity.id === entity.id)?.opening ?? -1);
    state[entity.id] = item;
  }
  state['#receivers'] = [...world.opticalResult.receivers].sort();
  return state;
}

/** Sets the controls (levers and cranks by detent or step index, switches on or off), then refreshes. */
export function applyControls(world: World, set: Assignment, value: (entity: Entity, index: number) => number) {
  const inner = world as unknown as { outputs: Map<string, unknown>; refreshSignals(): void };
  for (const [id, wanted] of Object.entries(set)) {
    const entity = world.room.entities.find(item => item.id === id)!;
    inner.outputs.set(id, typeof wanted === 'boolean' ? wanted : value(entity, wanted));
  }
  inner.refreshSignals();
}
