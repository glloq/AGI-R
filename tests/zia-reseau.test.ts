import { describe, expect, it } from 'vitest';
import { placeProbe, speakerMoved, speakerOnWall } from '../src/apps/terminal-editor/place-probe';
import { moveRoom } from '../src/content/floor-plan';
import { gameLevel } from '../src/content/game-export';
import { complexeRoom } from '../src/content/maps/complexe';
import { createPiece } from '../src/content/pieces';
import type { Entity, Room } from '../src/content/room';
import { roomSchema } from '../src/content/room-migrations';
import { Zia } from '../src/runtime/zia';
import { levelUsesZia } from '../src/runtime/zia-memory';

// RESEAU-1 (docs/213) : zones de réseau dans une pièce, portée et IA de chaque haut-parleur.
const plan = (room: Room) => room.floorPlan!;
const withZones = (room: Room, id: string, ziaZones: NonNullable<ReturnType<typeof plan>['rooms'][number]['ziaZones']>): Room =>
  ({ ...room, floorPlan: { ...plan(room), rooms: plan(room).rooms.map(item => item.id === id ? { ...item, ziaZones } : item) } });
const withAi = (room: Room, id: string, ai: object): Room => roomSchema.parse({ ...room, entities: room.entities.map(item => item.id === id ? { ...item, mechanism: { ...item.mechanism, ai } } : item) });
const network = (room: Room, x: number, z: number, y = 0) => new Zia(room.floorPlan, room.entities).network([x, y, z]);

describe('zones de réseau', () => {
  it('une zone remplace le réseau de sa pièce, la dernière dessinée l’emporte, rien ne compte hors de la pièce', () => {
    const room = withZones(complexeRoom(), 'accueil', [{ x: 1, z: 1, width: 2, depth: 2, network: 0 }, { x: 2, z: 1, width: 8, depth: 2, network: 3 }]);
    expect(network(room, 1.5, 1.5)).toBe(0);
    expect(network(room, 2.5, 1.5)).toBe(3);
    expect(network(room, 4, 5)).toBe(2);
    // La zone déborde sur la salle rouge, qui garde le sien ; l'étage au-dessus aussi.
    expect(network(room, 9.5, 1.5)).toBe(1);
    const up = room.entities.find(item => item.id === 'zia-haut-parleur')!.position[1];
    expect(network(room, 1.5, 1.5, up)).toBe(3);
  });

  it('elle suit sa pièce déplacée, compte pour « ce niveau utilise les IA », et part dans le jeu exporté', () => {
    const room = withZones(complexeRoom(), 'sombre', [{ x: 9, z: 4, width: 1, depth: 1, network: 1 }]);
    expect(moveRoom(plan(room), 'sombre', 20, 13.5).rooms.find(item => item.id === 'sombre')!.ziaZones).toEqual([{ x: 20, z: 14, width: 1, depth: 1, network: 1 }]);
    expect(levelUsesZia({ floorPlan: { height: 3, rooms: [{ ...plan(room).rooms[0]!, ziaNetwork: undefined, ziaZones: [{ x: 0, z: 0, width: 1, depth: 1, network: 0 }] }] } })).toBe(true);
    expect(gameLevel(room).room.floorPlan!.rooms.find(item => item.id === 'sombre')!.ziaZones).toHaveLength(1);
  });

  it('Complexe : le coin nord-est de la pièce sombre rend le téléphone', () => {
    const room = complexeRoom();
    expect(network(room, 11, 5.3)).toBe(0);
    expect(network(room, 12.5, 4)).toBe(2);
  });
});

describe('haut-parleurs', () => {
  const speaker = 'zia-haut-parleur-rouge';
  const says = (room: Room, who?: 'bleu') => {
    const zia = new Zia(room.floorPlan, room.entities);
    zia.setNetwork(0);
    return zia.post({ do: 'zia', text: 'Oui ?', ...(who ? { who } : {}) }, 1, [9.5, 0, 0.5]);
  };
  it('sa portée et la liste de ses IA décident qui parle par lui', () => {
    const room = complexeRoom();
    expect(says(withAi(room, speaker, {}))).toBe(true);
    expect(says(withAi(room, speaker, { reach: 2 }))).toBe(false);
    expect(says(withAi(room, speaker, { who: ['bleu'] }))).toBe(false);
    expect(says(withAi(room, speaker, { who: ['bleu'] }), 'bleu')).toBe(true);
    expect(says(withAi(room, speaker, { who: [] }), 'bleu')).toBe(false);
  });

  it('l’atelier dit la même chose que le jeu, et la part muette d’une pièce', () => {
    const room = complexeRoom();
    const probe = placeProbe(room);
    const dark = plan(room).rooms.find(item => item.id === 'sombre')!;
    const y = probe.floorOf(dark);
    expect(probe.at([11, y, 5.5], 'zia')).toEqual({ network: 0, way: 'waits' });
    expect(probe.at([12.5, y, 4], 'zia')).toEqual({ network: 2, way: 'notify' });
    expect(probe.at([4, 0, 3], 'zia')).toMatchObject({ way: 'speaker', speaker: 'zia-haut-parleur-accueil' });
    expect(probe.at([4, 0, 3], 'bleu')).toEqual({ network: 2, way: 'notify' });
    expect(probe.silentShare(dark, 'zia')).toBeGreaterThan(0.8);
    expect(probe.silentShare(dark, 'zia')).toBeLessThan(1);
  });

  it('posé au mur le plus proche, face à la pièce, puis déplacé d’un mur à l’autre à sa hauteur', () => {
    const room = complexeRoom();
    const red = plan(room).rooms.find(item => item.id === 'rouge')!;
    const made = speakerOnWall(room, red, createPiece(room, 'speaker', 0, 0) as Entity, 12.8, 1.2)!;
    expect(made.position[0]).toBeGreaterThan(12.7);
    expect(made.yaw).toBe(3);
    expect(made.position[1]).toBeCloseTo(1.7);
    const level = roomSchema.parse({ ...room, entities: [...room.entities, made] });
    const moved = speakerMoved(level, red, level.entities.at(-1)!, 11, 0.2)!;
    expect(moved.position[2]).toBeLessThan(0.3);
    expect(moved.yaw ?? 0).toBe(0);
    expect(moved.position[1]).toBeCloseTo(1.7);
    expect(moved.size).toEqual(createPiece(room, 'speaker', 0, 0).size);
    // Une étagère tient le mur est de la pièce sombre à z = 5,5 : il se pose juste à côté.
    const dark = plan(room).rooms.find(item => item.id === 'sombre')!;
    const beside = speakerOnWall(room, dark, createPiece(room, 'speaker', 0, 0), 12.9, 5.5)!;
    expect(beside.position[0]).toBeGreaterThan(12.7);
    expect(Math.abs(beside.position[2] - 5.5)).toBeGreaterThan(0.2);
    expect(Math.abs(beside.position[2] - 5.5)).toBeLessThanOrEqual(1);
  });
});
