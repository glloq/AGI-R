// Lot PORTER-1 (greg, 2026-12-25) : tout objet du Lab qui peut être porté, traîné ou poussé se règle de la même façon.
import { describe, expect, it } from 'vitest';
import { dressedEntities, dressings } from '../src/content/dressed-prefabs';
import { handlingOf, handlingRefusals, handlings, handlingSummary, leftBehind, pushes, raisedOn, usualHandling, withHandling, withRiders, type Handling } from '../src/content/handling';
import { kitAssets } from '../src/content/kit-catalog';
import { levelIssues } from '../src/content/level-checks';
import { createPiece } from '../src/content/pieces';
import { createClosedRoom } from '../src/content/room-builder';
import { roomSchema } from '../src/content/room-migrations';
import type { Entity, Room } from '../src/content/room';
import type { RobotModeId } from '../src/content/robot-modes';
import { World } from '../src/runtime/world';
import type { WorldSnapshot } from '../src/runtime/world-snapshot';

const room = (entities: readonly Entity[], settings: object = {}) => {
  const shell = createClosedRoom('porter', 'Porter', { width: 8, depth: 10, height: 2.8 });
  return roomSchema.parse({ ...shell, spawn: [0, 0, 3], spawnHeading: 0, settings: { capabilities: { camera: 'off', projector: 'off' }, ...settings }, entities: [...shell.entities, ...entities] });
};
const start = (level: Room, mode: RobotModeId = 'tall') => {
  const world = new World(level);
  world.body.mode = mode;
  world.apply({ type: 'arms' });
  return world;
};
const find = (world: World, id: string) => world.room.entities.find(entity => entity.id === id)!;
const run = (world: World, forward: number, turn: number, ticks: number) => { for (let i = 0; i < ticks; i++) world.drive(forward, turn, 1 / 30, false); };
const kit = (id: string, x = 0, z = 0, extra: object = {}) => ({ ...createPiece({ entities: [] }, `kit:${id}`, x, z), ...extra }) as Entity;
/** What only says how R-01 moves it: the rest of the object must not change. */
const look = ({ id, label, position, size, color, model, form, importedModel, angle, yaw }: Entity) => ({ id, label, position, size, color, model, form, importedModel, angle, yaw });

describe('PORTER-1 : un réglage pour tous les objets', () => {
  it('chaque objet du Catalogue : tout choix offert donne un niveau valide, garde son aspect, et se défait', () => {
    let offered = 0;
    const suggested: Record<Handling, number> = { fixed: 0, push: 0, drag: 0, carry: 0 };
    const good: Entity[] = [];
    for (const id of Object.keys(kitAssets)) {
      const piece = kit(id);
      const refusals = handlingRefusals(piece);
      if (!refusals) continue;
      const usual = usualHandling(piece);
      suggested[usual]++;
      expect(refusals[usual], id).toBeUndefined();
      for (const to of handlings) {
        if (refusals[to]) { expect(() => withHandling(piece, to), `${id} ${to}`).toThrow(); continue; }
        const moved = withHandling(piece, to);
        expect(handlingOf(moved), `${id} ${to}`).toBe(to);
        expect(look(moved), `${id} ${to}`).toEqual(look(piece));
        if (to === 'fixed') continue;
        offered++;
        // Each one is moved by one form of R-01 at least, with the mass it is given.
        expect(moved.physics?.mass, `${id} ${to}`).toBeGreaterThan(0);
        if (to !== 'carry' && id !== 'office-safe') expect(pushes(moved, 'compact'), `${id} ${to}`).toBe(true);
        expect(handlingSummary(moved)).not.toBe('');
        good.push({ ...moved, id: `${id}-${to}`.slice(0, 64) });
        // From any choice to any other.
        for (const next of handlings) if (!refusals[next] && !handlingRefusals(moved)?.[next]) expect(handlingOf(withHandling(moved, next)), `${id} ${to} ${next}`).toBe(next);
        const back = withHandling(moved, 'fixed');
        expect(look(back)).toEqual(look(piece));
        expect([back.mechanism, back.grippable, back.hold]).toEqual([piece.mechanism, undefined, undefined]);
      }
    }
    expect(offered).toBeGreaterThan(1000);
    expect(suggested.carry).toBeGreaterThan(80);
    expect(suggested.drag).toBeGreaterThan(40);
    for (let from = 0; from < good.length; from += 200) room(good.slice(from, from + 200));
  });

  it('les conseils suivent la taille et la masse', () => {
    const usual = (id: string) => usualHandling(kit(id));
    expect(['mug', 'hammer', 'toolbox', 'traffic-cone', 'chair', 'cardboard-box', 'plant', 'backpack'].map(usual)).toEqual(Array(8).fill('carry'));
    expect(['table', 'cargo-crate', 'soil-bags', 'wheelchair'].map(usual)).toEqual(Array(4).fill('drag'));
    expect(['sofa', 'desk'].map(usual)).toEqual(['push', 'push']);
    expect(['pillar', 'whiteboard', 'vending-machine', 'ibc-tank', 'rug'].map(usual)).toEqual(Array(5).fill('fixed'));
    expect(handlingRefusals(kit('push-button'))).toBeUndefined();
  });

  it('un objet garde sa matière, prend la masse du vrai, et l’auteur la change', () => {
    const chair = kit('chair');
    expect(chair.physics).toEqual({ material: 'wood' });
    expect(withHandling(chair, 'carry').physics).toEqual({ material: 'wood', mass: 5, gravity: true });
    expect(withHandling({ ...chair, physics: { material: 'ice' } }, 'push').physics).toEqual({ material: 'ice', mass: 5, gravity: true });
    expect(withHandling(kit('mug'), 'carry')).toMatchObject({ solid: false, grippable: true, castShadow: true, physics: { mass: 0.5 } });
    // On the floor a carton is solid; on a shelf it is taken off without ever being in the way.
    expect(withHandling(kit('cardboard-box'), 'carry').solid).toBe(true);
    expect(withHandling(kit('cardboard-box'), 'carry', { raised: true }).solid).toBe(false);
  });

  it('les refus se disent en clair', () => {
    expect(handlingRefusals(kit('sofa'))?.carry).toContain('60 cm de large');
    expect(handlingRefusals(kit('chair', 0, 0, { tilt: [1, 0] }))?.push).toContain('redressez');
    expect(handlingRefusals(kit('chair', 0, 0, { mesh: { lock: true } }))?.carry).toContain('verrouillé');
    expect(handlingRefusals(kit('table', 0, 0, { route: { points: [[1, 0, 0]], mode: 'cycle', speed: 1, dwell: 1 } }))?.push).toContain('par lui-même');
  });

  it('un miroir se porte aussi, sans être poussé', () => {
    const mirror = { id: 'm', label: 'Miroir', color: '#ffffff', position: [0, 0.2, 2.6], size: [0.3, 0.3, 0.04], solid: true, model: 'mirror', mechanism: { type: 'mirror', axis: 'y' } } as Entity;
    expect(handlingRefusals(mirror)?.push).toContain('optique');
    const held = withHandling(mirror, 'carry');
    expect(held).toMatchObject({ solid: false, grippable: true, mechanism: { type: 'mirror' } });
    expect(start(room([held])).apply({ type: 'grip' })).toBe('picked');
  });

  it('« À vérifier » : pince absente pour un objet à traîner, objet que rien ne pousse', () => {
    const texts = (entity: Entity, settings?: object) => levelIssues(room([entity], settings)).map(issue => issue.text).join('\n');
    const table = withHandling(kit('table'), 'drag');
    expect(texts(table, { capabilities: { gripper: 'off' } })).toContain('se traîne à la pince');
    expect(texts(table)).not.toContain('trop lourd');
    expect(texts({ ...withHandling(kit('table'), 'push'), physics: { mass: 400 } } as Entity)).toContain('trop lourd pour que R-01 le pousse');
  });
});

describe('PORTER-1 : en jeu', () => {
  it('un objet tourné librement se pousse, garde son angle, une sauvegarde aussi', () => {
    const turned = withHandling(kit('stepladder', 0, 1.5, { angle: 20 }), 'push');
    const world = start(room([turned]));
    const angle = 20 * Math.PI / 180;
    expect(world.blockAngle(find(world, turned.id))).toBeCloseTo(angle, 6);
    expect(world.bodies.filter(body => body.id === turned.id)).toHaveLength(1);
    const copy = World.restore(world.room, JSON.parse(JSON.stringify(world.snapshot())) as WorldSnapshot)!;
    expect(copy.blockAngle(find(copy, turned.id))).toBeCloseTo(angle, 6);
    run(world, 1, 0, 120);
    expect(world.position(find(world, turned.id))[2]).toBeLessThan(1.3);
  });

  it('un meuble garni traîné emporte ce qui est posé dessus, tourné avec lui', () => {
    const key = Object.keys(dressings).find(name => dressings[name]!.base === 'desk')!;
    const parts = dressedEntities(key, { prefix: 'b', position: [0, dressings[key]!.size[1] / 2, 1] } as never);
    const base = parts[0]!;
    const level = withRiders(room([withHandling(base, 'drag'), ...parts.slice(1)]), base.id);
    const world = start(level);
    const items = parts.slice(1).map(part => find(world, part.id));
    expect(items.length).toBeGreaterThan(1);
    const block = find(world, base.id);
    const from = [...world.position(block)];
    for (const item of items) world.position(item).forEach((value, axis) => expect(value).toBeCloseTo(item.position[axis]!, 9));
    world.player.splice(0, 3, 0.3, 0, 1 + base.size[2] / 2 + 0.3);
    run(world, 1, 0, 90);
    const to = world.position(block), turn = world.blockAngle(block);
    expect(from[2]! - to[2]).toBeGreaterThan(0.2);
    for (const item of items) {
      const at = world.position(item), dx = item.position[0] - base.position[0], dz = item.position[2] - base.position[2];
      expect(at[0]).toBeCloseTo(to[0] + dx * Math.cos(turn) + dz * Math.sin(turn), 6);
      expect(at[2]).toBeCloseTo(to[2] - dx * Math.sin(turn) + dz * Math.cos(turn), 6);
      expect(world.riderAngle(item.id)).toBeCloseTo(turn, 6);
    }
  });

  it('ce qui est posé dessus et solide suit ; à côté, au sol, reste ; une lampe suit, une caméra reste et se signale', () => {
    const desk = withHandling(kit('desk'), 'drag');
    const screen = kit('monitor', 0, 0, { id: 'ecran', parent: desk.id, position: [0, 0.95, 0] });
    const cart = kit('hand-truck', 1.5, 0, { id: 'diable', parent: desk.id });
    const lamp = { ...createPiece({ entities: [] }, 'kit:desk-lamp', 0.4, 0), id: 'lampe', parent: desk.id } as Entity;
    const camera = { ...kit('ball-camera', -0.4, 0), id: 'camera', parent: desk.id } as Entity;
    const level = withRiders(room([desk, screen, cart, lamp, camera]), desk.id);
    const of = (id: string) => level.entities.find(entity => entity.id === id)!;
    expect([of('ecran').solid, of('ecran').castShadow, of('diable').solid]).toEqual([false, true, true]);
    expect(leftBehind(level, desk.id).map(entity => entity.id)).toEqual(['camera']);
    const world = start(level);
    expect([world.riderOn('ecran'), world.riderOn('diable'), world.riderOn('lampe'), world.riderOn('camera')]).toEqual([desk.id, undefined, desk.id, undefined]);
  });

  it('un plateau porté emporte ses tasses', () => {
    const tray = withHandling(kit('footlocker', 0, 2.3, { id: 'plateau', size: [0.4, 0.1, 0.3], position: [0, 0.05, 2.4] }), 'carry');
    const mug = { ...kit('mug'), id: 'tasse', parent: 'plateau', solid: false, position: [0.1, 0.15, 2.4] } as Entity;
    const world = start(room([tray, mug]));
    expect(world.apply({ type: 'grip', entity: 'plateau' })).toBe('picked');
    run(world, 0, 1, 20);
    const [x, y, z] = world.position(find(world, 'plateau')), at = world.position(find(world, 'tasse'));
    expect(at[1] - y).toBeCloseTo(0.1, 6);
    expect(Math.hypot(at[0] - x, at[2] - z)).toBeCloseTo(0.1, 6);
    expect(world.riderAngle('tasse')).toBeCloseTo(world.heading, 6);
  });

  it('posé sur un meuble ou une étagère murale, un objet est « en hauteur » ; au sol ou sur un tapis, non', () => {
    const thing = (id: string, y: number, size: Entity['size'], x = 0) => ({ id, label: id, color: '#888888', solid: true, position: [x, y + size[1] / 2, 0], size }) as Entity;
    const level = room([thing('table', 0, [1, 0.7, 0.6]), thing('livre', 0.7, [0.3, 0.05, 0.2]), thing('tapis', 0, [1, 0.02, 1], 2), thing('carton', 0.02, [0.4, 0.3, 0.3], 2), thing('tablette', 1, [1, 0.03, 0.3], -2), thing('pot', 1.03, [0.3, 0.3, 0.3], -2)]);
    expect(['table', 'livre', 'tapis', 'carton', 'pot'].filter(id => raisedOn(level.entities, level.entities.find(entity => entity.id === id)!))).toEqual(['livre', 'pot']);
  });
});
