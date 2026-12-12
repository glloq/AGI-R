import { expect, test } from 'vitest';
import { AUDIBLE_FLOOR, audibleZone, zonePath } from '../src/apps/sound-editor/audible-zone';
import { soundBarriers, soundPath } from '../src/audio/occlusion';
import { storeyElevation } from '../src/content/floor-plan-storeys';
import { complexeRoom } from '../src/content/maps/complexe';
import type { Entity } from '../src/content/room';

const entity = (id: string, position: Entity['position'], size: Entity['size'], more: Partial<Entity> = {}) =>
  ({ id, label: id, position, size, color: '#ffffff', solid: true, ...more }) as Entity;

/** A speaker 1 m above the ground, heard within 6 m: 5.92 m on the ground. */
const speaker = (more: Partial<Entity> = {}) => entity('source', [0, 1, 0], [0.2, 0.2, 0.2], { solid: false, soundReach: 6, ...more });
/** A wall 2 m east of it, from x = 1.9 to 2.1. */
const wall = entity('mur', [2, 1.5, 0], [0.2, 3, 30], { structure: 'wall' });
const closed = () => false;
const RIM = Math.sqrt(6 * 6 - 1);

/** How far the edge of a zone lies from the source, towards the east and towards the west. */
function span(points: readonly number[]) {
  const half = points.length / 2;
  return { east: Math.hypot(points[0]!, points[1]!), west: Math.hypot(points[half]!, points[half + 1]!) };
}

test('Zone d’écoute : sans mur, un rond entier de la portée au sol, sans zone assourdie', () => {
  const zone = audibleZone(speaker(), 0, [], closed)!;
  expect(zone.muffled).toBeUndefined();
  expect(zone.direct.length).toBeGreaterThanOrEqual(2 * 96);
  for (let index = 0; index < zone.direct.length; index += 2) {
    expect(Math.hypot(zone.direct[index]!, zone.direct[index + 1]!)).toBeCloseTo(RIM, 1);
  }
  expect(zonePath([0, 1.234, 2, 3])).toBe('M0.00 1.23L2.00 3.00Z');
});

test('Zone d’écoute : un mur à 20 % arrête la zone directe et laisse une zone assourdie plus petite derrière lui', () => {
  const zone = audibleZone(speaker(), 0, [wall], closed)!;
  expect(span(zone.direct).east).toBeGreaterThan(1.8);
  expect(span(zone.direct).east).toBeLessThanOrEqual(1.9 + 1e-6);
  expect(span(zone.direct).west).toBeCloseTo(RIM, 1);
  // Behind the wall the sound is heard down to 5 % of its volume: 20 % × (1 − d / 6) ≥ 5 % → d ≤ 4.5 m, 4.39 m on the ground.
  const outer = span(zone.muffled!);
  expect(outer.east).toBeGreaterThan(4.2);
  expect(outer.east).toBeLessThanOrEqual(Math.sqrt(4.5 * 4.5 - 1) + 1e-6);
  expect(outer.east).toBeLessThan(RIM);
  expect(outer.west).toBeCloseTo(RIM, 1);
  // The edge of the muffled zone is where the game's rule gives the floor.
  expect(soundPath(speaker(), [outer.east - 0.01, 0, 0], [wall], closed)).toMatchObject({ muffled: true });
  expect(soundPath(speaker(), [outer.east - 0.01, 0, 0], [wall], closed).gain).toBeGreaterThanOrEqual(AUDIBLE_FLOOR);
  expect(soundPath(speaker(), [outer.east + 0.2, 0, 0], [wall], closed).gain).toBeLessThan(AUDIBLE_FLOOR);
});

test('Zone d’écoute : un mur à 0 % garde le son dans la pièce, un mur à 100 % rend le rond entier', () => {
  const shut = audibleZone(speaker({ soundTransmission: { wall: 0, openDoor: 1 } }), 0, [wall], closed)!;
  expect(shut.muffled).toBeUndefined();
  expect(span(shut.direct).east).toBeLessThanOrEqual(1.9 + 1e-6);
  // Under the floor of what is heard (4 % left): confined too.
  expect(audibleZone(speaker({ soundTransmission: { wall: 0.04, openDoor: 1 } }), 0, [wall], closed)!.muffled).toBeUndefined();
  const open = audibleZone(speaker({ soundTransmission: { wall: 1, openDoor: 1 } }), 0, [wall], closed)!;
  expect(open.muffled).toBeUndefined();
  expect(span(open.direct).east).toBeCloseTo(RIM, 1);
});

test('Zone d’écoute : une porte ouverte laisse passer la zone directe ; le volume de la source ne change pas la zone', () => {
  const door = entity('porte', [2, 1, 0], [0.2, 2, 30], { structure: 'door', mechanism: { type: 'door', travel: [0, 2, 0] } as Entity['mechanism'] });
  expect(span(audibleZone(speaker(), 0, [door], closed)!.direct).east).toBeLessThanOrEqual(1.9 + 1e-6);
  const opened = audibleZone(speaker(), 0, [door], () => true)!;
  expect(opened.muffled).toBeUndefined();
  expect(span(opened.direct).east).toBeCloseTo(RIM, 1);
  expect(audibleZone(speaker({ soundGain: 0.3 }), 0, [wall], closed)).toEqual(audibleZone(speaker(), 0, [wall], closed));
});

test('Zone d’écoute : aucune sans portée, sans volume ou trop haut ; la portée et la place proposées sont suivies', () => {
  expect(audibleZone(speaker({ soundReach: undefined }), 0, [wall], closed)).toBeUndefined();
  expect(audibleZone(speaker({ soundGain: 0 }), 0, [wall], closed)).toBeUndefined();
  expect(audibleZone(speaker({ soundReach: 0.9 }), 0, [wall], closed)).toBeUndefined();
  // A reach being drawn: 1.5 m does not reach the wall.
  const drawn = audibleZone(speaker(), 0, [wall], closed, 1.5)!;
  expect(drawn.muffled).toBeUndefined();
  expect(span(drawn.direct).east).toBeCloseTo(Math.sqrt(1.5 * 1.5 - 1), 1);
  // A speaker being moved to the other side of the wall: the room it leaves is now behind it.
  const moved = audibleZone(speaker(), 0, [wall], closed, undefined, [4, 1, 0])!;
  expect(moved.direct[0]! - 4).toBeCloseTo(RIM, 1);
  expect(4 - moved.direct[moved.direct.length / 2]!).toBeLessThanOrEqual(1.9 + 1e-6);
});

test('Complexe : le jingle de l’accueil reste direct dans sa pièce et passe assourdi dans le couloir', () => {
  const room = complexeRoom();
  const barriers = soundBarriers(room.entities);
  const jingle = room.entities.find(candidate => candidate.id === 'accueil-jingle')!;
  const zone = audibleZone(jingle, storeyElevation(room.floorPlan!, 0), barriers, closed)!;
  expect(zone.muffled).toBeDefined();
  // No point heard directly lies beyond the east wall of the Accueil (x = 0).
  for (let index = 0; index < zone.direct.length; index += 2) expect(zone.direct[index]!).toBeLessThanOrEqual(0.08);
  expect(Math.max(...zone.muffled!.filter((_value, index) => index % 2 === 0))).toBeGreaterThan(0.5);
  // The railing of the stairs is not a wall: under the flight, the jingle is heard directly.
  expect(barriers.map(barrier => barrier.id)).not.toContain('plan-stairs-escalier-rambarde-droite');
  expect(soundPath(jingle, [-3.68, 0, 1.53], barriers, closed)).toMatchObject({ muffled: false });
});
