import * as T from 'three';
import { expect, it } from 'vitest';
import { createClosedRoom } from '../src/content/room-builder';
import { type Entity } from '../src/content/room';
import { roomSchema } from '../src/content/room-migrations';
import { RoomLights } from '../src/rendering/room-lights';
import { World } from '../src/runtime/world';

const light = (id: string, kind: 'point' | 'spot', shadows: boolean, x = 0): Entity => ({
  id, label: id, position: [x, 2.3, 0], size: [0.3, 0.1, 0.3], color: '#fff4e0', solid: false,
  mechanism: { type: 'light', kind, style: kind === 'spot' ? 'spot' : 'bulb', intensity: 4, range: 6, angle: 0.5, yaw: 0, pitch: -Math.PI / 2, on: true, shadows },
} as Entity);

function lights(...extra: Entity[]) {
  const shell = createClosedRoom('plan', 'Plan des ombres', { width: 6, depth: 6, height: 2.6 });
  const world = new World(roomSchema.parse({ ...shell, entities: [...shell.entities, ...extra] }));
  const scene = new T.Scene();
  return { room: new RoomLights(scene, world), scene };
}
const casting = (scene: T.Scene) => scene.children.filter(child => (child as T.Light).isLight && (child as T.Light).castShadow).length;

it('une lampe ponctuelle à ombre passe avant le soleil, la lampe du robot prend le créneau restant', () => {
  const { room, scene } = lights(light('centre', 'point', true));
  // Normal (the image of Qualité, ADR 0149): three slots — the bulb, the sun, the robot lamp.
  expect(room.setBudget('normal', true)).toEqual({ sun: true, robotLamp: true, roomLights: 1 });
  expect(room.setBudget('normal', false)).toEqual({ sun: false, robotLamp: true, roomLights: 1 });
  expect(casting(scene)).toBe(1);
  // Eco: one slot, the room light keeps it.
  expect(room.setBudget('eco', false)).toEqual({ sun: false, robotLamp: false, roomLights: 1 });
  // Fluid: three slots, everyone casts.
  expect(room.setBudget('fluid', true)).toEqual({ sun: true, robotLamp: true, roomLights: 1 });
});

it('le spot à ombre (indice) garde son ombre dans tous les profils, avant les autres', () => {
  const { room } = lights(light('clue', 'spot', true, -1), light('bulb-a', 'point', true, 1), light('bulb-b', 'point', true, 2));
  expect(room.setBudget('eco', false)).toEqual({ sun: false, robotLamp: false, roomLights: 1 });
  expect(room.setBudget('normal', false)).toEqual({ sun: false, robotLamp: false, roomLights: 3 });
  expect(room.setBudget('fluid', true)).toEqual({ sun: false, robotLamp: false, roomLights: 3 });
});

it('une salle sans lampe à ombre laisse la place au soleil puis à la lampe du robot, sauf en économique', () => {
  const { room } = lights(light('plain', 'point', false));
  // Eco keeps only the shadows the author asked for: none here, no shadow map at all (docs/32 § 9).
  expect(room.setBudget('eco', true)).toEqual({ sun: false, robotLamp: false, roomLights: 0 });
  expect(room.setBudget('eco', false)).toEqual({ sun: false, robotLamp: false, roomLights: 0 });
  expect(room.setBudget('normal', true)).toEqual({ sun: true, robotLamp: true, roomLights: 0 });
});
