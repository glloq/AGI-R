import { describe, expect, it } from 'vitest';
import { complexeRoom } from '../src/content/maps/complexe';
import { complexeValidesRoom } from './fixtures/maps/complexe-valides';
import { demoRoom, turnOn } from '../src/content/demos/demo-kit';
import { gameLevel, gamePackageOf } from '../src/content/game-export';
import { levelReach } from '../src/content/level-reach';
import { roomSchema } from '../src/content/room-migrations';
import type { Room } from '../src/content/room';
import { ROOM_THEMES } from '../src/content/floor-plan-data';
import { World } from '../src/runtime/world';

type Extra = Record<string, unknown>;
const BOX = { size: [0.3, 0.3, 0.3], color: '#ffffff', solid: false };
const box = (id: string, position: number[], more: Extra = {}) => ({ ...BOX, id, label: id, position, ...more });
const { floor, ceiling, walls } = ROOM_THEMES.office;
const lever = (id: string, position: number[]) => box(id, position, { mechanism: { type: 'switch', initial: false } });

/** Two rooms side by side, x 0-4 (R-01 starts there) and x 4-8, a door that does not open by itself between them. */
function level({ door = {}, entities = [], ...rest }: { door?: Extra; entities?: Extra[] } & Extra = {}, plan: Extra = {}): Room {
  const base = demoRoom({
    version: 1, height: 2.8, wall: 0.15,
    rooms: [{ id: 'depart', label: 'Départ', x: 0, z: 0, width: 4, depth: 4, floor, ceiling, walls }, { id: 'fond', label: 'Fond', x: 4, z: 0, width: 4, depth: 4, floor, ceiling, walls }],
    doors: [{ id: 'porte', x: 4, z: 2, kind: 'door', auto: false, ...door }], ...plan,
  } as never, 'portee', 'Portée', { spawn: [2, 0, 2], entities: () => [] } as never);
  return roomSchema.parse({ ...base, ...rest, entities: [...base.entities, box('caisse', [6, 0.2, 1]), ...entities], links: [...base.links, ...rest.links as [] ?? []] });
}
const gone = (room: Room, options = {}) => { const reach = levelReach(room, options); return { rooms: reach.rooms.map(item => item.id), box: reach.entities.has('caisse'), reach }; };
const SEALED = { rooms: ['fond'], box: true };
const KEPT = { rooms: [], box: false };
const DOOR = 'plan-door-porte';

describe('portée du joueur : ce que rien ne permet d’atteindre reste hors du jeu (PORTEE-1, docs/157)', () => {
  it('une porte que rien n’ouvre : la pièce part, la porte et le mur vus du départ restent', () => {
    const { reach, ...rest } = gone(level());
    expect(rest).toEqual(SEALED);
    expect(reach.rooms[0]!.reason).toMatch(/rien ne l’ouvre/);
    expect(reach.rooms[0]!.objects).toEqual(['caisse']);
    expect(reach.entities.has(DOOR)).toBe(false);
    expect(reach.entities.has('plan-floor-fond')).toBe(true);
    expect(reach.entities.has('plan-floor-depart')).toBe(false);
  });

  it('un niveau enregistré puis rouvert (le linteau rangé sous sa porte dans l’arborescence) se ferme pareil', () => {
    const room = level();
    const opened = { ...room, entities: room.entities.map(entity => entity.structure === 'lintel' ? { ...entity, parent: DOOR } : entity) };
    expect(opened.entities.some(entity => entity.parent === DOOR)).toBe(true);
    expect(gone(roomSchema.parse(opened))).toMatchObject(SEALED);
  });

  it('une commande à portée ouvre ; la même enfermée dans la pièce n’ouvre jamais', () => {
    const links = [{ from: 'levier', to: DOOR }];
    expect(gone(level({ entities: [lever('levier', [1, 0.5, 1])], links }))).toMatchObject(KEPT);
    const shut = gone(level({ entities: [lever('levier', [7, 0.5, 1])], links }));
    expect(shut).toMatchObject(SEALED);
    expect(shut.reach.entities.has('levier')).toBe(true);
    expect(shut.reach.rooms[0]!.reason).toMatch(/hors d’atteinte/);
  });

  it('un bloc appelé par une réaction agit : la porte qu’il ouvre et ce qui est derrière restent', () => {
    const called = (caller: string) => level({
      entities: [lever('commande', [1, 1, 1]), lever('dedans', [6, 1, 3])],
      reactions: [
        { id: 'appelle', label: 'Appelle', when: [{ on: 'activated', entity: caller }], do: [{ do: 'call', reaction: 'bloc' }] },
        { id: 'bloc', label: 'Bloc', when: [], do: [{ do: 'set', entity: DOOR, input: 'in', value: true }] },
      ],
    });
    expect(gone(called('commande'))).toMatchObject({ rooms: [], box: false });
    expect(gone(called('dedans')).reach.reactions.has('bloc')).toBe(true);
  });

  it('un ET dont une entrée ne viendra jamais ferme ; un OU s’en passe', () => {
    const gate = (type: string) => level({
      entities: [lever('levier', [1, 0.5, 1]), lever('autre', [7, 0.5, 1]), box('porte-logique', [1, 1, 1], { mechanism: { type } })],
      links: [{ from: 'levier', to: 'porte-logique', input: 'a' }, { from: 'autre', to: 'porte-logique', input: 'b' }, { from: 'porte-logique', to: DOOR }],
    });
    expect(gone(gate('and'))).toMatchObject(SEALED);
    expect(gone(gate('or'))).toMatchObject(KEPT);
  });

  it('une autorisation : jamais accordée elle ferme, accordée à portée elle ouvre, accordée hors d’atteinte elle ferme', () => {
    const pass = (extra: Extra[], entities: Extra[] = []) => level({
      entities: [lever('levier', [1, 0.5, 1]), ...entities],
      memories: [{ id: 'badge', label: 'Badge', kind: 'flag', initial: false }],
      reactions: [{ id: 'ouvre', label: 'Ouvre', when: [{ on: 'activated', entity: 'levier' }], if: { mode: 'all', terms: [{ memory: 'badge', is: true }] }, do: [turnOn(DOOR)] }, ...extra],
    });
    const give = (entity: string) => ({ id: 'donne', label: 'Donne', when: [{ on: 'activated', entity }], do: [{ do: 'set-memory', memory: 'badge', value: true }] });
    const never = gone(pass([]));
    expect(never).toMatchObject(SEALED);
    expect(never.reach.reactions).toEqual(new Set(['ouvre']));
    expect(gone(pass([give('console')], [lever('console', [3, 0.5, 3])]))).toMatchObject(KEPT);
    expect(gone(pass([give('console')], [lever('console', [7, 0.5, 3])]))).toMatchObject(SEALED);
  });

  it('garde ce qui se voit ou s’atteint autrement : vitre, conduit, téléportation, caméra, arrivée d’un autre niveau', () => {
    expect(gone(level({ door: { look: 'glass' } })).box).toBe(false);
    expect(gone(level({}, { ducts: [{ id: 'conduit', points: [[3, 3.4], [5, 3.4]] }] })).box).toBe(false);
    expect(gone(level({ entities: [box('saut', [1, 0.2, 1], { mechanism: { type: 'teleport', axis: 'x', direction: 1, turn: 0, target: [6, 0, 2] } })] }))).toMatchObject(KEPT);
    const filmed = (when: Extra) => level({
      entities: [lever('levier', [7, 0.5, 1])],
      reactions: [{ id: 'film', label: 'Film', when: [when], do: [{ do: 'shot', of: 'caisse', framing: 'medium', seconds: 2 }] }],
    });
    expect(gone(filmed({ on: 'level-starts' }))).toMatchObject(KEPT);
    expect(gone(filmed({ on: 'activated', entity: 'levier' }))).toMatchObject(SEALED);
    expect(gone(level(), { arrivals: [[6, 0, 2]] })).toMatchObject(KEPT);
  });

  it('garde ce qui s’entend à travers le mur, et ce que l’auteur force', () => {
    const { reach } = gone(level({ entities: [box('radio', [6, 1, 2], { mechanism: { type: 'speaker', message: 'Allô.', tones: '13', seconds: 1 } })] }));
    expect(reach.entities.has('radio')).toBe(false);
    expect(reach.entities.has('caisse')).toBe(true);
    expect(gone(level({ settings: { exportKeep: ['fond'] } }))).toMatchObject(KEPT);
    expect(gone(level({ settings: { exportKeep: ['caisse'] } })).box).toBe(false);
  });

  it('un départ posé dans un objet, ou un niveau sans plan, ne ferme rien', () => {
    expect(gone(level({ entities: [box('bloc', [2, 0.5, 2], { size: [1, 1, 1], solid: true })], links: [] })).reach.entities.has('plan-floor-depart')).toBe(false);
    expect(levelReach(roomSchema.parse({ ...level(), entities: [box('seule', [0, 1, 0])], links: [], floorPlan: undefined })).entities.size).toBe(0);
  });

  it('l’export : sans la pièce, document intact, relu à l’identique ; l’arrivée d’une campagne la garde', () => {
    const room = level({ settings: { exportKeep: ['inconnu'] } });
    const before = JSON.stringify(room);
    const out = gameLevel(room);
    expect(JSON.stringify(room)).toBe(before);
    expect(out.removed.unreached).toBeGreaterThan(3);
    expect(out.room.settings?.exportKeep).toBeUndefined();
    expect(gameLevel(roomSchema.parse(out.room)).room).toEqual(out.room);
    // The plan keeps its rooms: altitudes, light and counts read them.
    expect(out.room.floorPlan!.rooms.map(item => item.id)).toEqual(['depart', 'fond']);
    const other = { ...level(), id: 'autre' };
    const files = JSON.stringify([...gamePackageOf([room, other], { entry: 'autre', routes: [{ from: 'autre', exit: 'caisse', to: 'portee', spawn: [6, 0, 2] }] }).files.values()].map(bytes => new TextDecoder().decode(bytes as Uint8Array)));
    expect(files.match(/plan-floor-fond/g)).toHaveLength(1);
  });

  it('le réseau de ZIA de chaque pièce part avec le jeu (il était perdu à l’export)', () => {
    const [before, after] = [complexeRoom(), gameLevel(complexeRoom()).room];
    expect(before.floorPlan!.rooms.some(item => item.ziaNetwork === 0)).toBe(true);
    expect(after.floorPlan!.rooms.map(item => item.ziaNetwork)).toEqual(before.floorPlan!.rooms.map(item => item.ziaNetwork));
  });
});

describe('Complexe : la réserve condamnée (PORTEE-1)', () => {
  it('l’export laisse la réserve, sa réaction et ses modèles ; la porte et le refus restent', () => {
    const { room, reach } = gameLevel(complexeValidesRoom());
    expect(reach.rooms.map(item => item.id)).toEqual(['reserve']);
    expect([...reach.reactions]).toEqual(['reserve-ouvre']);
    expect([...reach.entities].filter(id => !/^(plan-|reserve-)/.test(id))).toEqual([]);
    const text = JSON.stringify(room);
    for (const model of ['ibc-tank', 'rain-barrel', 'seed-cabinet']) expect(text).not.toContain(model);
    expect(room.entities.some(entity => entity.id === 'plan-door-porte-reserve')).toBe(true);
    expect(room.reactions!.some(reaction => reaction.id === 'reserve-refus')).toBe(true);
  });

  it('jouée : le bouton répond « accès refusé », la porte ne bouge pas, comme dans le niveau d’origine', () => {
    for (const room of [complexeValidesRoom(), roomSchema.parse(gameLevel(complexeValidesRoom()).room)]) {
      const world = new World(room);
      for (let tick = 0; tick < 5; tick++) world.step(0, 0, 1 / 30);
      world.player[0] = 4.02; world.player[2] = 6.5; world.heading = Math.PI;
      for (let tick = 0; tick < 5; tick++) world.step(0, 0, 1 / 30);
      world.apply({ type: 'interact', entity: 'bouton-reserve' });
      for (let tick = 0; tick < 10; tick++) world.step(0, 0, 1 / 30);
      expect(world.active('plan-door-porte-reserve')).toBe(false);
    }
  });

  it('la même avec l’autorisation donnée par une réaction : tout reste', () => {
    const room = complexeValidesRoom();
    const given = roomSchema.parse({ ...room, reactions: [...room.reactions!, { id: 'donne', label: 'Donne', when: [{ on: 'level-starts' }], do: [{ do: 'set-memory', memory: 'autorisation-maintenance', value: true }] }] });
    expect(levelReach(given).entities.size).toBe(0);
  });
});
