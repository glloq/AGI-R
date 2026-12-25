// Lot PORTER-2 (docs/193) : la lampe, l'affiche et la commande posées sur un meuble que R-01 déplace marchent là où il les emmène.
import * as T from 'three';
import { describe, expect, it } from 'vitest';
import { LoopHearing } from '../src/audio/loop-hearing';
import { leftBehind, withHandling, withRiders } from '../src/content/handling';
import { createPiece } from '../src/content/pieces';
import { ridable } from '../src/content/riders';
import { createClosedRoom } from '../src/content/room-builder';
import { roomSchema } from '../src/content/room-migrations';
import type { Entity } from '../src/content/room';
import { screenFace } from '../src/content/terminal-screen';
import { RoomLights } from '../src/rendering/room-lights';
import { turnedAbout } from '../src/runtime/facing';
import { pictureOf } from '../src/runtime/photo-match';
import { World } from '../src/runtime/world';
import type { WorldSnapshot } from '../src/runtime/world-snapshot';

const kit = (id: string, x = 0, z = 0, extra: object = {}) => ({ ...createPiece({ entities: [] }, `kit:${id}`, x, z), ...extra }) as Entity;
const TOP = 0.75;
/** A desk to drag, in front of R-01, and what is laid on it. */
const desk = withHandling(kit('desk', 0, 1, { id: 'bureau' }), 'drag');
const laid = (id: string, model: string, x: number, z: number, extra: object = {}) => {
  const piece = kit(model, x, z);
  return { ...piece, id, parent: 'bureau', position: [x, TOP + piece.size[1] / 2, z], ...extra } as Entity;
};
const decal = (id: string, position: Entity['position'], extra: object = {}) => ({
  id, label: id, color: '#ffffff', solid: false, parent: 'bureau', position, size: [0.4, 0.2, 0.01],
  mechanism: { type: 'decal', facing: '+z', content: 'text', text: 'AB', clue: true, reveal: 'always', frame: 'none', ...extra },
}) as unknown as Entity;

function start(entities: readonly Entity[], links: object[] = []) {
  const shell = createClosedRoom('porter-2', 'Porter 2', { width: 9, depth: 10, height: 2.8 });
  const level = withRiders(roomSchema.parse({ ...shell, spawn: [0, 0, 3], spawnHeading: 0, settings: { capabilities: { camera: 'off', projector: 'off' } }, entities: [...shell.entities, desk, ...entities], links }), 'bureau');
  const world = new World(level);
  world.body.mode = 'tall';
  world.apply({ type: 'arms' });
  return world;
}
const of = (world: World, id: string) => world.room.entities.find(entity => entity.id === id)!;
/** Pushed off its middle, the desk goes forward and turns. */
function shove(world: World) {
  world.player.splice(0, 3, 0.45, 0, 1 + desk.size[2] / 2 + 0.3);
  for (let tick = 0; tick < 100; tick++) world.drive(1, 0, 1 / 30, false);
  const turn = world.blockAngle(of(world, 'bureau'));
  expect(Math.abs(turn)).toBeGreaterThan(0.05);
  expect(world.position(of(world, 'bureau'))[2]).toBeLessThan(0.9);
  return turn;
}
const near = (a: readonly number[], b: readonly number[]) => a.forEach((value, axis) => expect(value).toBeCloseTo(b[axis]!, 6));

describe('PORTER-2 : ce qui marche partout suit le meuble', () => {
  it('chaque petite commande du Catalogue suit ; caméra, plaque et porte restent', () => {
    for (const id of ['wall-switch', 'keypad', 'desk-lamp', 'wall-lever', 'wall-speaker', 'digicode', 'key']) expect(ridable(kit(id)), id).toBe(true);
    for (const id of ['ball-camera', 'scale-plate', 'safe-door', 'foot-pedal']) expect(ridable(kit(id)), id).toBe(false);
    const world = start([laid('lampe', 'desk-lamp', 0.4, 1), laid('camera', 'ball-camera', -0.4, 1)]);
    expect(leftBehind(world.room, 'bureau').map(entity => entity.id)).toEqual(['camera']);
  });

  it('un interrupteur se pousse là où le meuble l’a emmené, plus à son ancienne place', () => {
    const world = start([laid('inter', 'toggle-switch', 0.3, 1.31), laid('lampe', 'desk-lamp', -0.4, 1)], [{ from: 'inter', to: 'lampe', input: 'in' }]);
    const turn = shove(world);
    const [x, , z] = world.position(of(world, 'inter')), [dx, , dz] = turnedAbout([0, 0, 0.42], turn);
    // Standing on two legs, R-01 reaches the top of a desk (hands, MAINS-6), moved or not.
    world.body.mode = 'humanoid';
    world.player.splice(0, 3, x + dx, 0, z + dz);
    expect(world.nearestInteractable()?.id).toBe('inter');
    expect(world.active('lampe')).toBe(false);
    world.apply({ type: 'interact', entity: 'inter' });
    for (let tick = 0; tick < 40; tick++) world.drive(0, 0, 1 / 30, false);
    expect(world.active('lampe')).toBe(true);
  });

  it('une lampe éclaire d’où elle est : le projecteur se tourne, le capteur suit', () => {
    const spot = laid('spot', 'desk-lamp', 0.3, 1, { mechanism: { type: 'light', kind: 'spot', style: 'spot', intensity: 2, range: 4, angle: 0.5, yaw: 0, pitch: -0.3, on: true, shadows: false } });
    const world = start([spot]);
    const scene = new T.Scene();
    const lights = new RoomLights(scene, world);
    const light = scene.children.find(child => child instanceof T.SpotLight) as T.SpotLight;
    expect(lights.carry(world)).toBe('none');
    const before = light.target.position.clone().sub(light.position);
    const turn = shove(world);
    expect(lights.carry(world)).toBe('moved');
    near(light.position.toArray(), world.position(of(world, 'spot')));
    near(light.target.position.clone().sub(light.position).toArray(), turnedAbout(before.toArray(), turn));
    expect(lights.carry(world)).toBe('none');
    expect(lights.glowLamps()[0]!.moving).toBe(true);
  });

  it('une affiche garde sa face : lue et photographiée devant elle, tournée avec le meuble', () => {
    const world = start([decal('affiche', [0, 0.4, 1 + desk.size[2] / 2 + 0.006])]);
    const flat = pictureOf(world, of(world, 'affiche'))!;
    near(flat.normal, [0, 0, 1]);
    const turn = shove(world);
    const picture = pictureOf(world, of(world, 'affiche'))!;
    near(picture.normal, [Math.sin(turn), 0, Math.cos(turn)]);
    near(picture.right, [Math.cos(turn), 0, -Math.sin(turn)]);
    expect(world.visible(of(world, 'affiche'))).toBe(true);
  });

  it('une affiche cachée se révèle à la lampe posée près d’elle, même tournée', () => {
    const lamp = laid('lampe', 'desk-lamp', 0, 1.1);
    const world = start([lamp, decal('secret', [0, TOP + 0.1, 0.8], { reveal: 'light', light: 'lampe' })]);
    world.drive(0, 0, 1 / 30, false);
    expect(world.visible(of(world, 'secret'))).toBe(true);
    shove(world);
    expect(world.visible(of(world, 'secret'))).toBe(true);
  });

  it('l’écran d’un terminal regarde où le meuble l’a tourné, sa radio s’entend d’où elle est', () => {
    const world = start([laid('borne', 'digicode', 0, 1), laid('radio', 'wall-speaker', 0.4, 1, { soundReach: 3 })]);
    const turn = shove(world);
    near(screenFace(world.standing(of(world, 'borne'))).normal, turnedAbout(screenFace(of(world, 'borne')).normal, turn));
    expect(world.standing(of(world, 'bureau'))).toBe(of(world, 'bureau'));
    const radio = of(world, 'radio'), at = world.position(radio);
    const gain = (place?: (source: Entity) => [number, number, number]) => { const hearing = new LoopHearing([radio], [], () => false, undefined, place); hearing.update([at[0], 1, at[2]]); return hearing.gains[0]!; };
    expect(gain(source => world.position(source))).toBeGreaterThan(gain());
  });

  it('une sauvegarde remet tout à sa place', () => {
    const world = start([laid('lampe', 'desk-lamp', 0.4, 1)]);
    shove(world);
    const copy = World.restore(world.room, JSON.parse(JSON.stringify(world.snapshot())) as WorldSnapshot)!;
    near(copy.position(of(copy, 'lampe')), world.position(of(world, 'lampe')));
  });
});
