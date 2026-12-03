import * as T from 'three';
import type { Room } from '../../content/room';
import { World } from '../../runtime/world';
import { RoomLights } from '../room-lights';
import { AnimationBinder, type AnimatedItem } from './binder';

const TICK = 1 / 30;
/** The view draws two ticks out of three (20 pictures per second at 30 simulated ticks). */
const PICTURES = 20;
const WINDOW = 4;
const SETTLE_LIMIT = 30;

export interface AnimationDemand {
  /** Pictures the animations ask for per second (20 at most) during the first seconds of the level. */
  readonly start: number;
  /** The same once every one-shot movement that starts with the level is over. */
  readonly rest: number;
  /** Seconds played before the rest was measured. */
  readonly settled: number;
  /** Clips still playing at rest. */
  readonly playing: number;
}

/**
 * What the animations of a level ask of the view when it starts, measured: the level is played
 * without being displayed (the real world and the real visual binder on plain stand-in objects)
 * and the pictures the binder asks for are counted. Clips waiting for a signal do not play, so
 * they do not count: this is the cost of the level left alone.
 */
export function animationDemand(room: Room): AnimationDemand {
  const clips = room.animations?.clips ?? [];
  if (!clips.length) return { start: 0, rest: 0, settled: 0, playing: 0 };
  const world = new World(room);
  const engine = world.animation;
  if (!engine) return { start: 0, rest: 0, settled: 0, playing: 0 };
  const targets = new Set(clips.flatMap(clip => clip.tracks.flatMap(track => (track.type === 'keys' || track.type === 'behaviour' ? track.targets : []))));
  const scene = new T.Scene();
  const geometry = new T.BoxGeometry();
  const map = new T.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1);
  const materials: T.Material[] = [];
  const items: AnimatedItem[] = world.room.entities.filter(entity => targets.has(entity.id)).map(entity => {
    const material = new T.MeshStandardMaterial({ color: entity.color, map });
    materials.push(material);
    const object = new T.Mesh(geometry, material);
    scene.add(object);
    return { entity, object };
  });
  const lights = new RoomLights(scene, world);
  lights.setBudget('normal', false);
  const binder = new AnimationBinder(lights);
  try {
    binder.bind(engine, items);
    // The first picture of the level is drawn whatever it holds: it is not a cost of the animations.
    binder.update(world.seconds);
    let tick = 0;
    const play = (seconds: number, count: boolean) => {
      let pictures = 0;
      for (const end = tick + Math.round(seconds / TICK); tick < end; tick++) {
        world.drive(0, 0, TICK);
        if (tick % 3 !== 2 && binder.update(world.seconds).changed && count) pictures++;
      }
      return pictures / seconds;
    };
    const start = play(WINDOW, true);
    // One-shot clips started with the level: wait for the longest (bounded), then measure again.
    const playing = () => engine.describe().filter(clip => clip.status === 'playing');
    let settled = WINDOW;
    while (settled < SETTLE_LIMIT && playing().some(state => clips.find(clip => clip.id === state.id)?.loop === 'none')) {
      play(1, false);
      settled++;
    }
    const rest = play(WINDOW, true);
    return { start: Math.min(PICTURES, start), rest: Math.min(PICTURES, rest), settled, playing: playing().length };
  } finally {
    binder.dispose();
    lights.dispose();
    geometry.dispose();
    map.dispose();
    for (const material of materials) material.dispose();
  }
}
