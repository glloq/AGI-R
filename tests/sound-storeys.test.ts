import { expect, test } from 'vitest';
import { audibleZone } from '../src/apps/sound-editor/audible-zone';
import { planObjects } from '../src/apps/sound-editor/plan-objects';
import { floorUnder, groundReach, storeyAt, storeyReach } from '../src/apps/sound-editor/storey-reach';
import { drawPlan } from '../src/apps/plan/render';
import { DEFAULT_SOUND_TRANSMISSION, isSoundSlab, soundBarriers, soundPath } from '../src/audio/occlusion';
import { storeyElevation, storeyPlan } from '../src/content/floor-plan-storeys';
import { complexeRoom } from '../src/content/maps/complexe';
import type { Entity } from '../src/content/room';
import { roomSchema } from '../src/content/room-migrations';

const box = (id: string, position: Entity['position'], size: Entity['size'], more: Partial<Entity> = {}) =>
  ({ id, label: id, position, size, color: '#ffffff', solid: true, ...more }) as Entity;
const closed = () => false;

/**
 * Two storeys of 10 × 10 m: the ground, the ceiling of the ground floor at 2.6 m, the floor of the
 * storey at 3 m in two slabs that leave a stairwell open between x = -1 and x = 1.
 */
const building = [
  box('sol', [0, -0.075, 0], [10, 0.15, 10], { structure: 'floor' }),
  box('sol-sureleve', [3, 0.15, 3], [2, 0.3, 2], { structure: 'floor' }),
  box('plafond-ouest', [-3, 2.675, 0], [4, 0.15, 10], { structure: 'ceiling' }),
  box('plafond-est', [3, 2.675, 0], [4, 0.15, 10], { structure: 'ceiling' }),
  box('dalle-ouest', [-3, 2.925, 0], [4, 0.15, 10], { structure: 'floor' }),
  box('dalle-est', [3, 2.925, 0], [4, 0.15, 10], { structure: 'floor' }),
  box('conduit', [3, 3.2, 0], [2, 0.4, 0.6], { structure: 'floor', colliders: [{ min: [0, 0, 0], max: [1, 1, 0.1] }] }),
  box('plaque', [-3, 3.005, 0], [1, 0.01, 1], { structure: 'floor' }),
];
const upstairs = (more: Partial<Entity> = {}) => box('source', [3, 4, 0], [0.2, 0.2, 0.2], { solid: false, ...more });

test('Son : les dalles entre deux étages sont des obstacles, pas le sol, un sol surélevé, un conduit ni une plaque', () => {
  expect(soundBarriers(building).map(entity => entity.id)).toEqual(['plafond-ouest', 'plafond-est', 'dalle-ouest', 'dalle-est']);
  expect(soundBarriers(building).every(isSoundSlab)).toBe(true);
  // A level of one storey, with its ceiling: the ceiling is a slab, never between the robot and a source under it.
  const single = [building[0]!, box('plafond', [0, 2.675, 0], [10, 0.15, 10], { structure: 'ceiling' })];
  const lamp = box('plafonnier', [0, 2.57, 0], [0.3, 0.06, 0.3], { solid: false });
  expect(soundPath(lamp, [2, 0, 0], soundBarriers(single), closed)).toEqual({ gain: 1, muffled: false });
});

test('Son : à travers un plancher, 20 % et assourdi par défaut, une seule fois pour le plafond et la dalle ; par la trémie, rien ne le retient', () => {
  const barriers = soundBarriers(building);
  expect(DEFAULT_SOUND_TRANSMISSION.floor).toBe(0.2);
  // Under the slab: the ceiling and the floor of the storey count as one.
  expect(soundPath(upstairs(), [3, 0, 0], barriers, closed)).toEqual({ gain: 0.2, muffled: true });
  // On the storey, standing on the slab: nothing between.
  expect(soundPath(upstairs(), [3, 3, 2], barriers, closed)).toEqual({ gain: 1, muffled: false });
  // From above the stairwell to the foot of the stairs: through the opening.
  expect(soundPath(upstairs({ position: [0, 4, 0] }), [0, 0, 0], barriers, closed)).toEqual({ gain: 1, muffled: false });
  // The setting of the source: 0 stops it, 100 % lets it through clear, 50 % is its own share.
  const share = (floor: number) => soundPath(upstairs({ soundTransmission: { wall: 0.2, openDoor: 1, floor } }), [3, 0, 0], barriers, closed);
  expect(share(0)).toEqual({ gain: 0, muffled: false });
  expect(share(1)).toEqual({ gain: 1, muffled: false });
  expect(share(0.5)).toEqual({ gain: 0.5, muffled: true });
  // From below to the storey, the same; a speaker hung under the ceiling is not hidden from its own room.
  const below = box('bas', [3, 2.5, 0], [0.2, 0.1, 0.2], { solid: false });
  expect(soundPath(below, [3, 3, 1], barriers, closed)).toEqual({ gain: 0.2, muffled: true });
  expect(soundPath(below, [3.5, 0, 1], barriers, closed)).toEqual({ gain: 1, muffled: false });
  // The schema takes the optional share and still takes a setting without it.
  const room = complexeRoom();
  const set = (soundTransmission: object) => roomSchema.safeParse({ ...room, entities: room.entities.map(entity => entity.id === 'zia-ventilation' ? { ...entity, soundTransmission } : entity) }).success;
  expect(set({ wall: 0.2, openDoor: 1, floor: 0.5 })).toBe(true);
  expect(set({ wall: 0.2, openDoor: 1 })).toBe(true);
  expect(set({ wall: 0.2, openDoor: 1, floor: 2 })).toBe(false);
});

test('Complexe : la ventilation de l’étage s’entend en dessous, assourdie ; sa zone y est en pointillés, absente si le plancher arrête tout', () => {
  const room = complexeRoom();
  const plan = room.floorPlan!;
  const barriers = soundBarriers(room.entities);
  const hum = room.entities.find(entity => entity.id === 'zia-ventilation')!;
  expect(storeyAt(plan, hum.position[1])).toBe(1);
  // In the hall, under her room: 20 % of what the distance leaves.
  const drop = hum.position[1];
  const under = soundPath(hum, [8, 0, 5], barriers, closed);
  expect(under.muffled).toBe(true);
  expect(under.gain).toBeCloseTo(0.2 * (1 - Math.hypot(0.82, drop) / 9), 5);
  const down = audibleZone(hum, 0, barriers, closed)!;
  expect(down.direct).toEqual([]);
  expect(down.muffled!.length).toBeGreaterThan(0);
  expect(audibleZone({ ...hum, soundTransmission: { wall: 0.2, openDoor: 1, floor: 0 } }, 0, barriers, closed)).toBeUndefined();
  expect(audibleZone({ ...hum, soundTransmission: { wall: 0.2, openDoor: 1, floor: 1 } }, 0, barriers, closed)!.direct.length).toBeGreaterThan(0);
  // On her own storey nothing changes: heard directly in her room.
  expect(audibleZone(hum, storeyElevation(plan, 1), barriers, closed)!.direct.length).toBeGreaterThan(0);

  // What the inspector says of the storeys: the hum reaches the ground floor, the jingle the storey.
  expect(storeyReach(plan, hum)).toEqual([{ storey: 0, label: 'Rez-de-chaussée', side: 'below', touches: true, ground: groundReach(9, drop) }]);
  const jingle = room.entities.find(entity => entity.id === 'accueil-jingle')!;
  expect(storeyReach(plan, jingle)[0]).toMatchObject({ storey: 1, side: 'above', touches: true });
  // A short reach stays on its storey: no floor setting to show.
  expect(storeyReach(plan, { ...jingle, soundReach: 0.4 })[0]).toMatchObject({ touches: false, ground: 0 });
  expect(storeyReach(plan, { ...jingle, soundReach: undefined })[0]).toMatchObject({ touches: true, ground: Infinity });
  expect(storeyReach(undefined, jingle)).toEqual([]);
  expect(groundReach(5, 3)).toBe(4);
  expect(groundReach(2, 3)).toBe(0);
});

test('Plan des sons : les meubles et objets d’un étage en rectangles, les hauts distingués des bas, sans les murs ni les sols', () => {
  const room = complexeRoom();
  const plan = room.floorPlan!;
  const up = storeyElevation(plan, 1);
  const ground = planObjects(room, 0, up);
  const storey = planObjects(room, up);
  const solids = room.entities.filter(entity => entity.solid && entity.structure === undefined);
  expect(ground.length).toBeGreaterThan(10);
  expect(storey.length).toBeGreaterThan(2);
  // Every solid thing, and what lies on the floors, drawn under them (docs/237).
  const all = [...ground, ...storey];
  const laid = all.filter(item => item.flat);
  expect(all.length - laid.filter(item => !solids.some(({ position }) => position[0] === item.x && position[2] === item.z)).length).toBe(solids.length);
  expect(laid.length).toBeGreaterThan(5);
  expect(ground.slice(0, ground.filter(item => item.flat).length).every(item => item.flat)).toBe(true);
  expect(ground.some(item => item.tall)).toBe(true);
  expect(ground.some(item => !item.tall)).toBe(true);
  const crate = room.entities.find(entity => entity.id === 'sombre-cartons')!;
  expect(ground).toContainEqual({ x: crate.position[0], z: crate.position[2], width: crate.size[0], depth: crate.size[2], angle: 0, color: crate.color, tall: false });

  // The plan draws one rectangle per object, turned by its angle.
  const calls: string[] = [];
  const context = new Proxy({} as Record<string, unknown>, {
    get: (target, name: string) => name in target ? target[name] : (...values: unknown[]) => {
      calls.push(`${name}(${values.filter(value => typeof value === 'number').map(value => (value as number).toFixed(1)).join(',')})`);
      return name === 'measureText' ? { width: 10 } : { addColorStop() {} };
    },
    set: (target, name: string, value) => { target[name] = value; return true; },
  }) as unknown as CanvasRenderingContext2D;
  const view = { x: 0, z: 0, scale: 10 };
  const size = { width: 400, height: 300 };
  drawPlan(context, size, view, storeyPlan(plan, 0), { step: 1 });
  const without = calls.length;
  calls.length = 0;
  drawPlan(context, size, view, storeyPlan(plan, 0), { step: 1, objects: [{ x: 1, z: 2, width: 2, depth: 1, angle: 90, color: '#8899aa', tall: true }] });
  expect(calls.length).toBeGreaterThan(without);
  expect(calls).toContain('translate(210.0,170.0)');
  expect(calls).toContain(`rotate(${(-Math.PI / 2).toFixed(1)})`);
  expect(calls).toContain('fillRect(-10.0,-5.0,20.0,10.0)');
});

test('Son : un point sonore posé dans une pièce en hauteur se tient au-dessus de son sol (docs/219)', () => {
  const plan = complexeRoom().floorPlan!;
  const home = plan.rooms.find(room => (room.storey ?? 0) === 0)!;
  const lifted = { ...plan, rooms: plan.rooms.map(room => (room === home ? { ...room, elevation: 1.5, raise: undefined } : room)) };
  const at = [home.x + home.width / 2, home.z + home.depth / 2] as const;
  expect(floorUnder(lifted, 0, ...at)).toBe(1.5);
  expect(floorUnder(lifted, 0, 500, 500)).toBe(0);
  expect(floorUnder(lifted, 1, 500, 500)).toBe(storeyElevation(plan, 1));
});

test('le son passe par-dessus le portillon d’un muret, pas à travers une porte basse sous son linteau', () => {
  const gate = (more: Partial<Entity> = {}) => box('portillon', [0, 0.47, 0], [1.8, 0.94, 0.06], { mechanism: { type: 'door', travel: [0, -1, 0], seconds: 0.5 }, ...more } as Partial<Entity>);
  const lintel = box('linteau', [0, 1.9, 0], [1.8, 1.9, 0.12], { structure: 'lintel' });
  const ceiling = box('plafond', [0, 3, 0], [6, 0.1, 6], { structure: 'ceiling' });
  const ids = (...entities: Entity[]) => soundBarriers([building[0]!, ceiling, ...entities]).map(entity => entity.id);
  expect(ids(gate())).not.toContain('portillon');
  expect(ids(gate(), lintel)).toContain('portillon');
  expect(ids(gate({ structure: 'door' }))).toContain('portillon');
});
