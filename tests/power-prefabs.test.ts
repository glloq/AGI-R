// The diesel cabinet and the server row of the Lab (lots GROUPE-1 and BAIES-1, docs/204): what a
// player does to them, in the right order and in the wrong ones.
import { describe, expect, it } from 'vitest';
import { DIESEL_TRIP, DIESEL_WARM } from '../src/content/diesel-cabinet-prefab';
import { insertPrefab } from '../src/content/prefabs';
import { handIssues, levelIssues } from '../src/content/level-checks';
import { createClosedRoom } from '../src/content/room-builder';
import { roomSchema } from '../src/content/room-migrations';
import { RACK_BOOT, RACK_FAULT } from '../src/content/server-row-prefab';
import type { Room } from '../src/content/room';
import '../src/runtime/families-all';
import { World } from '../src/runtime/world';

const place = (prefab: string): Room => insertPrefab(roomSchema.parse({ ...createClosedRoom('t', 'T', { width: 7, depth: 6, height: 3 }), spawn: [0, 0, 2] }), prefab, [0, 0, -2.9]);
function play(prefab: string) {
  const world = new World(place(prefab)), id = (name: string) => `${prefab}-1-${name}`;
  const wait = (seconds: number) => { for (let t = 0; t < seconds * 30 - 1e-6; t++) world.step(0, 0, 1 / 30); };
  const press = (name: string) => {
    const target = world.room.entities.find(entity => entity.id === id(name))!;
    world.player.splice(0, 3, target.position[0], 0, target.position[2] + 0.4);
    world.heading = 0;
    wait(0.2);
    expect(world.apply({ type: 'interact', entity: id(name) }), name).toBe(true);
    wait(0.6);
  };
  return { press, wait, on: (name: string) => world.active(id(name)) };
}

describe('Armoire de secours et groupe diesel (GROUPE-1)', () => {
  it('se place dans le Lab sans rien signaler', () => {
    for (const prefab of ['diesel-cabinet', 'server-row']) {
      const room = place(prefab);
      expect(roomSchema.safeParse(room).success).toBe(true);
      expect(levelIssues(room).filter(issue => JSON.stringify(issue).includes(prefab))).toEqual([]);
      expect(handIssues(room)).toEqual([]);
    }
  });

  it('couper, démarrer, attendre le vert, coupler, enclencher les départs dans l’ordre qu’on veut', () => {
    const { press, wait, on } = play('diesel-cabinet');
    expect([on('mains'), on('on')]).toEqual([true, false]);
    press('mains');
    press('start');
    expect([on('running'), on('voltage'), on('fault')]).toEqual([true, false, false]);
    wait(DIESEL_WARM);
    expect(on('voltage')).toBe(true);
    press('couple');
    expect(on('coupled')).toBe(true);
    press('feeder-3-key');
    expect([on('feeder-1'), on('feeder-3'), on('on')]).toEqual([false, true, false]);
    press('feeder-1-key');
    press('feeder-2-key');
    expect([on('on'), on('fault')]).toEqual([true, false]);
    // Once all is fed, nothing the player presses takes it down.
    press('mains');
    expect([on('on'), on('fault')]).toEqual([true, false]);
  });

  it('chaque erreur fait disjoncter, et on recommence', () => {
    const { press, wait, on } = play('diesel-cabinet');
    press('start');
    expect([on('fault'), on('running')]).toEqual([true, false]);
    wait(DIESEL_TRIP);
    expect(on('fault')).toBe(false);
    press('mains');
    press('start');
    // Coupled before the green light: the set stops.
    press('couple');
    expect([on('fault'), on('running'), on('coupled')]).toEqual([true, false, false]);
    wait(DIESEL_TRIP);
    press('start');
    wait(DIESEL_WARM);
    // A feeder on a dead bar.
    press('feeder-1-key');
    expect([on('fault'), on('voltage')]).toEqual([true, false]);
    wait(DIESEL_TRIP);
    // The mains put back on a running set.
    press('start');
    press('mains');
    expect([on('fault'), on('running')]).toEqual([true, false]);
    wait(DIESEL_TRIP);
    press('mains');
    press('start');
    wait(DIESEL_WARM);
    press('couple');
    for (const k of [1, 2, 3]) press(`feeder-${k}-key`);
    expect(on('on')).toBe(true);
  });
});

describe('Baies de serveurs à relancer (BAIES-1)', () => {
  it('ventilation, réseau, stockage, IA : chacune passe au vert avant la suivante', () => {
    const { press, wait, on } = play('server-row');
    press('vent');
    for (const k of [1, 2, 3]) {
      press(`rack-${k}-key`);
      expect([on(`rack-${k}-orange`), on(`rack-${k}`)]).toEqual([true, false]);
      wait(RACK_BOOT);
      expect([on(`rack-${k}-orange`), on(`rack-${k}`)]).toEqual([false, true]);
    }
    expect(on('on')).toBe(true);
  });

  it('sans ventilation ou trop tôt : en défaut, et celle qui démarrait repart de zéro', () => {
    const { press, wait, on } = play('server-row');
    press('rack-1-key');
    expect([on('rack-1-fault'), on('rack-1-boots'), on('fault')]).toEqual([true, false, true]);
    wait(RACK_FAULT);
    expect(on('fault')).toBe(false);
    press('vent');
    press('rack-1-key');
    press('rack-2-key');
    expect([on('rack-2-fault'), on('rack-2-boots'), on('rack-1-boots')]).toEqual([true, false, false]);
    press('rack-1-key');
    wait(RACK_BOOT);
    // A rack in service stays in service whatever the next ones do.
    press('rack-3-key');
    expect([on('rack-3-fault'), on('rack-1')]).toEqual([true, true]);
  });
});
