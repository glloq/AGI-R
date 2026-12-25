import { describe, expect, it } from 'vitest';
import { MeshBasicMaterial, Object3D } from 'three';
import '../src/runtime/families-all';
import { fittingBodies } from '../src/content/fitting-place';
import { FITTINGS, fittingsFor, fixedPorts, gives, isPort, otherEnd, plug, plugsOf, plugTargets, portsOf, unplug, withFitting, WORKSHOP_MODELS, type PortKind } from '../src/content/fittings';
import { usualFittings, usualPorts } from '../src/content/fitting-usual';
import { plugCount, wirable, wire, wiringNote } from '../src/content/fitting-wiring';
import { supplied, withoutSupply, withSupply } from '../src/content/fitting-supply';
import { withCounter, withSensor } from '../src/content/part-sensors';
import { additionsOf, withoutAddition } from '../src/content/machine-additions';
import { withoutEntities } from '../src/content/entity-uses';
import { withConveyorLine, type ConveyorLine } from '../src/content/conveyor-line';
import { withFault } from '../src/content/line-fault';
import { withGuard } from '../src/content/line-guard';
import { lineMembers, withLineStop } from '../src/content/line-stop';
import { PART_MARKS } from '../src/content/parts';
import { kitAssetRules, type KitAssetId } from '../src/content/asset-kit';
import { kitAssets } from '../src/content/kit-catalog';
import { createPiece } from '../src/content/pieces';
import { lacksSource, withPost } from '../src/content/post-place';
import { insertPrefab } from '../src/content/prefabs';
import { productionLines } from '../src/content/production-line';
import type { Entity, Room } from '../src/content/room';
import { roomSchema } from '../src/content/room-migrations';
import { cubesRoom } from '../src/content/maps/cubes';
import { usineRoom } from '../src/content/maps/usine';
import { followTubes } from '../src/content/tube-follow';
import { World } from '../src/runtime/world';
import { fittingsMesh } from '../src/rendering/kit/fittings';
import { buildKitAsset } from '../src/rendering/kit/build';
import { loadAllKitAssets, loadKitAssets } from '../src/rendering/kit/decor-lots';
import { kitRigs } from '../src/rendering/kit/rigs';
import { PartsLot } from '../src/rendering/parts/lot';
import { use } from './hands-kit';

const version = usineRoom().schemaVersion;
const room = (entities: object[], links: object[] = []): Room => roomSchema.parse({
  schemaVersion: version, id: 'essai', title: 'Essai', spawn: [0, 0, 6],
  entities: [{ id: 'sol', label: 'Sol', position: [0, -0.05, 0], size: [20, 0.1, 20], color: '#888888', solid: true }, ...entities], links,
});
const press = (more: object = {}) => ({ id: 'presse', label: 'Presse', model: 'cube-press', position: [0, 0.9, 0], size: [1.4, 1.8, 1.1], color: '#d0492f', solid: true, mechanism: { type: 'part-station', seconds: 1 }, ...more });
const post = (more: object = {}) => ({ id: 'borne', label: 'Borne', model: 'utility-post', position: [4, 0.75, -3], size: [0.36, 1.5, 0.36], color: '#5b7f95', solid: true, ...more });
const belt = (more: object = {}) => ({ id: 'tapis', label: 'Tapis', position: [0, 0.45, 0], size: [8, 0.1, 0.6], color: '#444444', solid: true, mechanism: { type: 'conveyor', axis: 'x', speed: 0.6 }, ...more });
const get = (from: Room, id: string) => from.entities.find(entity => entity.id === id)!;

describe('the options of a machine (USINE-3)', () => {
  it('lays a cable or a pipe between two points in one step, valid for the level, and takes it off', () => {
    let now = room([press({ fittings: [{ kind: 'power' }, { kind: 'extract' }, { kind: 'water', side: 'front' }] }), post()]);
    for (const kind of ['power', 'extract', 'water'] as const) {
      expect(plugTargets(now, get(now, 'presse'), kind).map(item => item.entity.id)).toEqual(['borne']);
      const next = plug(now, 'presse', kind, 'borne');
      if (typeof next === 'string') throw new Error(next);
      now = roomSchema.parse(next);
      const [tube] = plugsOf(now, get(now, 'presse'), kind);
      expect(otherEnd(now, tube!, 'presse')?.id).toBe('borne');
      // At right angles all the way.
      (tube!.points as number[][]).slice(1).forEach((point, k) => expect([0, 1, 2].filter(axis => Math.abs(point[axis]! - (tube!.points as number[][])[k]![axis]!) > 1e-3)).toHaveLength(1));
    }
    expect(now.routes).toHaveLength(3);
    expect(plug(now, 'presse', 'power', 'borne')).toMatch(/déjà reliés/);
    expect(plug(now, 'presse', 'gas', 'borne')).toMatch(/pas ce point/);
    expect(unplug(now, get(now, 'presse'), 'power').routes).toHaveLength(2);
    // An option taken off goes with what was plugged in it.
    const bare = withFitting(now, 'presse', 'water', false);
    expect(bare.routes!.map(route => route.id)).not.toContain('branchement-water');
    expect(get(bare, 'presse').fittings).toHaveLength(2);
  });

  it('goes by the ground when asked, and says when something is in the way', () => {
    const between = { id: 'mur', label: 'Mur', position: [2, 1, 0], size: [0.2, 2, 16], color: '#ffffff', solid: true };
    const free = room([press({ fittings: [{ kind: 'air', side: 'front' }] }), post()]);
    // Skirtings all round the room are one object: they bar nothing in its middle.
    const skirting = { id: 'plinthes', label: 'Plinthes', position: [0, 0.04, 0], size: [18, 0.08, 18], color: '#ffffff', solid: true, colliders: [{ min: [0, 0, 0], max: [1, 1, 0.001] }, { min: [0, 0, 0.999], max: [1, 1, 1] }] };
    expect(typeof plug(room([press({ fittings: [{ kind: 'air', side: 'front' }] }), post(), skirting]), 'presse', 'air', 'borne', 'floor')).toBe('object');
    const low = plug(free, 'presse', 'air', 'borne', 'floor') as Room;
    expect(Math.min(...((low.routes![0]! as unknown as { points: number[][] }).points).map(point => point[1]!))).toBeCloseTo(0.018, 3);
    expect(plug(room([press({ fittings: [{ kind: 'air' }] }), post(), between]), 'presse', 'air', 'borne', 'floor')).toMatch(/barre le passage/);
  });

  it('follows its machine: moved, turned a quarter, made larger, or its point put on another side', () => {
    const start = plug(room([press({ fittings: [{ kind: 'power' }, { kind: 'water' }] }), post()]), 'presse', 'power', 'borne') as Room;
    const changes: ((entity: Entity) => Entity)[] = [
      entity => ({ ...entity, position: [-1.3, 0.9, 0.7] }), entity => ({ ...entity, yaw: 1, size: [1.1, 1.8, 1.4] }) as Entity, entity => ({ ...entity, size: [2, 1.8, 1.2] }),
      entity => ({ ...entity, fittings: [{ kind: 'power', side: 'front' }] }) as Entity,
    ];
    for (const change of changes) {
      const moved = { ...start, entities: start.entities.map(entity => entity.id === 'presse' ? change(entity) : entity) };
      const next = roomSchema.parse(followTubes(start, moved));
      const [tube] = plugsOf(next, get(next, 'presse'), 'power');
      expect(tube, change.toString()).toBeDefined();
      expect(otherEnd(next, tube!, 'presse')?.id).toBe('borne');
    }
  });

  it('stops R-01 at the cabinet, and costs nothing without an option', () => {
    const [plain] = room([press()]).entities.slice(1), [fitted] = room([press({ fittings: [{ kind: 'cabinet' }] })]).entities.slice(1);
    expect(fittingBodies(plain!)).toEqual([plain]);
    const [, box] = fittingBodies(fitted!);
    expect(box!.position[2] + box!.size[2] / 2).toBeCloseTo(-0.55, 3);
    expect(portsOf(fitted!)).toEqual([]);
    const all = fittingsMesh([{ kind: 'cabinet' }, { kind: 'power' }, { kind: 'extract' }, { kind: 'gas' }, { kind: 'water' }, { kind: 'air' }], [1.4, 1.8, 1.1]);
    expect(all.triangles).toBeLessThan(600);
  });

  it('may have a desk and a guard on the floor before it, that plug to nothing', () => {
    const [, fitted] = room([press({ fittings: [{ kind: 'desk' }, { kind: 'guard' }] })]).entities;
    expect(portsOf(fitted!)).toEqual([]);
    // R-01 goes round the desk; the guard is against the machine.
    expect(fittingBodies(fitted!).map(item => item.id)).toEqual(['presse', 'presse#desk']);
    const [, foot] = fittingBodies(fitted!);
    expect(foot!.position[1] - foot!.size[1] / 2).toBeCloseTo(fitted!.position[1] - fitted!.size[1] / 2, 5);
    expect(fittingsFor(fitted!)).toEqual(expect.arrayContaining(['desk', 'guard']));
    expect(fittingsMesh([{ kind: 'desk' }, { kind: 'guard' }], [2, 1.5, 1.14]).triangles).toBeLessThan(400);
    // A mouth in the ceiling has no floor before it.
    expect(fittingsFor(createPiece(room([]), 'kit:part-chute'))).not.toContain('guard');
    expect(fittingsFor(createPiece(room([]), 'kit:cube-molder'))).toContain('guard');
  });
});

describe('everything plugged in one click (USINE-3)', () => {
  it('gives a bare machine what it usually runs on, each point to the nearest source, and keeps what the author chose', () => {
    const now = room([press({ id: 'soudure', model: 'part-welder' }), press({ id: 'presse', position: [-3, 0.9, 0], fittings: [{ kind: 'cabinet' }, { kind: 'air' }] }),
      post({ id: 'loin', position: [8, 0.75, -3] }), post()]);
    const { room: made, laid, left } = wire(now, wirable(now));
    expect([laid, left]).toEqual([4, []]);
    const wired = roomSchema.parse(made);
    expect(get(wired, 'soudure').fittings!.map(item => item.kind)).toEqual(['power', 'extract', 'gas']);
    expect(get(wired, 'presse').fittings!.map(item => item.kind)).toEqual(['cabinet', 'air']);
    for (const kind of usualPorts(get(wired, 'soudure'))) expect(otherEnd(wired, plugsOf(wired, get(wired, 'soudure'), kind)[0]!, 'soudure')?.id).toBe('borne');
    // A second time, nothing changes.
    const again = wire(wired, wirable(wired));
    expect(again.room).toBe(wired);
    expect(wiringNote(again)).toBe('Rien de plus à brancher.');
  });

  it('has room for every point of the two maps of the factory, and counts them', () => {
    for (const map of [usineRoom(), cubesRoom()]) {
      const before = plugCount(map, wirable(map));
      expect(before.plugged).toBeLessThan(before.points);
      const made = wire(map, wirable(map));
      expect(made.left).toEqual([]);
      const after = plugCount(made.room, wirable(made.room));
      expect(after.plugged).toBe(after.points);
      roomSchema.parse(made.room);
    }
  });

  it('says what is missing, and plugs the rest', () => {
    const bottle = { id: 'gaz', label: 'Gaz', model: 'gas-bottle', position: [3, 0.7, -2], size: [0.3, 1.4, 0.3], color: '#f2c230', solid: true };
    const made = wire(room([press({ model: 'part-welder' }), bottle]), ['presse']);
    expect(made.laid).toBe(1);
    expect(wiringNote(made)).toMatch(/^1 branchement posé\. Reste : aucune source pour électricité, extraction/);
  });

  it('plugs a whole ready line in one go, within what a level may hold', () => {
    const line = insertPrefab(room([post({ position: [0, 0.75, -4] })]), 'pack-line', [0, 0, 0]);
    const made = wire(line, wirable(line));
    expect(made.left).toEqual([]);
    expect(made.laid).toBeGreaterThan(6);
    roomSchema.parse(made.room);
  });
});

describe('every connection a machine may need one day (USINE-3)', () => {
  const machines = Object.entries(kitAssetRules as Record<string, { readonly mechanisms?: readonly string[] }>).filter(([, use]) => use.mechanisms?.some(kind => kind === 'part-station' || kind === 'part-arm')).map(([id]) => id);

  it('is there as soon as the machine is laid, alone or with a ready line, and nothing is plugged for it', () => {
    expect(machines.length).toBeGreaterThan(20);
    for (const id of machines) {
      const made = createPiece(room([]), `kit:${id}`);
      const usual = usualPorts(made);
      expect(made.fittings?.map(item => item.kind), id).toEqual([...usual]);
      expect(usual.length, id).toBeGreaterThan(0);
      expect(usual.filter(kind => !fittingsFor(made).includes(kind)), id).toEqual([]);
      roomSchema.parse({ ...room([]), entities: [...room([]).entities, made] });
    }
    const line = insertPrefab(room([]), 'check-line', [0, 0, 0]);
    expect(line.routes ?? []).toEqual([]);
    for (const machine of line.entities.filter(item => usualPorts(item).length)) expect(machine.fittings?.map(item => item.kind), machine.label).toEqual(expect.arrayContaining([...usualPorts(machine)]));
    // What was chosen for a machine comes first, and stays as it is.
    expect(usualFittings(get(room([press()]), 'presse'), [{ kind: 'air', side: 'front' }]).fittings).toEqual([{ kind: 'air', side: 'front' }, { kind: 'power' }, { kind: 'oil' }]);
  });

  it('finds each kind on the post; the water that leaves goes by the ground', () => {
    const kinds = FITTINGS.filter(isPort);
    const now = room([press({ fittings: kinds.map(kind => ({ kind })) }), post()]);
    const { room: made, laid, left } = wire(now, ['presse']);
    expect([laid, left]).toEqual([kinds.length, []]);
    const wired = roomSchema.parse(made);
    const heights = (kind: PortKind) => (plugsOf(wired, get(wired, 'presse'), kind)[0]!.points as number[][]).map(point => point[1]!);
    expect(Math.min(...heights('drain'))).toBeLessThan(0.1);
    expect(Math.max(...heights('drain'))).toBeLessThan(1);
    // Over the machines, each kind at its own height.
    const tops = kinds.filter(kind => kind !== 'drain').map(kind => Math.max(...heights(kind)).toFixed(2));
    expect(new Set(tops).size).toBe(tops.length);
  });
});

describe('the units that feed the posts, and the dice (USINE-3)', () => {
  it('give one thing and take another: never plugged in for what they do not give', () => {
    const unit = createPiece(room([]), 'kit:hydraulic-unit');
    const now = room([unit, press({ position: [3, 0.9, 0], fittings: [{ kind: 'power' }, { kind: 'oil' }] })]);
    const alone = wire(now, ['presse']);
    expect(alone.laid).toBe(1);
    expect(otherEnd(alone.room, plugsOf(alone.room, get(alone.room, 'presse'), 'oil')[0]!, 'presse')?.id).toBe(unit.id);
    const fed = wire(room([unit, post()]), [unit.id]);
    expect([fed.laid, fed.left]).toEqual([1, []]);
    for (const id of ['vacuum-unit', 'dust-collector', 'hydraulic-unit']) expect(gives(id, 'power')).toBe(false);
  });

  it('has points on the rest of the workshop too, each on the model as it is drawn', async () => {
    await loadAllKitAssets();
    for (const id of [...WORKSHOP_MODELS, 'transformer', 'ups-unit', 'gas-bottle', 'ibc-tank'] as KitAssetId[]) {
      const size = [...kitAssets[id].size] as [number, number, number];
      const { positions } = buildKitAsset(id, { size, color: '#888888' }, true).body;
      for (const { kind, at, to } of fixedPorts(id)) {
        expect(to).toBe('top');
        const [x, , z] = at.map((share, axis) => share * size[axis]!) as [number, number, number];
        // The highest point of the model over that place of its box.
        let high = -Infinity;
        for (let k = 0; k < positions.length; k += 9) {
          const [ax, ay, az, bx, by, bz, cx, cy, cz] = positions.slice(k, k + 9) as [number, number, number, number, number, number, number, number, number];
          const d = (bz - cz) * (ax - cx) + (cx - bx) * (az - cz);
          if (Math.abs(d) < 1e-9) continue;
          const u = ((bz - cz) * (x - cx) + (cx - bx) * (z - cz)) / d, v = ((cz - az) * (x - cx) + (ax - cx) * (z - cz)) / d;
          if (u >= 0 && v >= 0 && u + v <= 1) high = Math.max(high, u * ay + v * by + (1 - u - v) * cy);
        }
        expect.soft(Math.abs(high - at[1] * size[1]), `${id} ${kind}`).toBeLessThan(0.02);
      }
    }
  });

  it('plugs the workshop in when it is asked for it, and leaves it out of the line', () => {
    const now = room([{ ...createPiece(room([]), 'kit:boiler'), id: 'chaudiere' }, post()]);
    expect(wirable(now)).toEqual([]);
    const { room: plugged, laid, left } = wire(now, ['chaudiere']);
    expect([laid, left]).toEqual([4, []]);
    expect(plugCount(plugged, ['chaudiere'])).toEqual({ points: 4, plugged: 4 });
    expect(roomSchema.parse(plugged).routes).toHaveLength(4);
  });

  it('saws a cube in two halves, and welds two halves into a cube', () => {
    const now = roomSchema.parse(insertPrefab(room([]), 'saw-line', [0, 0, 0]));
    const world = new World(now);
    const weld = 1 << PART_MARKS.indexOf('weld');
    let halves = 0, welded = false;
    for (let k = 0; k < 60 * 60 && !welded; k++) {
      world.step(0, 0, 1 / 60);
      const { parts } = world.parts!;
      halves = Math.max(halves, parts.filter(part => part.shape === 'prism' && part.state === 'belt').length);
      welded = parts.some(part => part.shape === 'cube' && (part.marks & weld) !== 0);
    }
    expect([halves >= 2, welded]).toEqual([true, true]);
  });

  it('moulds cubes inside a machine that stands over the belt', () => {
    const now = roomSchema.parse(insertPrefab(room([]), 'mold-line', [0, 0, 0]));
    const molder = now.entities.find(entity => entity.model === 'cube-molder')!;
    expect(molder.fittings?.map(item => item.kind)).toEqual(['power', 'water', 'drain', 'oil']);
    const world = new World(now);
    let first = 0, out = false, share = 0;
    for (let k = 0; k < 60 * 40 && !out; k++) {
      world.step(0, 0, 1 / 60);
      const falling = world.parts!.parts.find(part => part.state === 'falling');
      if (falling && !first) { first = falling.at[1]; share = world.parts!.making(molder.id)!; }
      out = world.parts!.parts.some(part => part.state === 'belt' && part.at[0] > 2);
    }
    // It falls from inside its box, above the belt (0.5 m), and the next piece starts then.
    expect(first).toBeGreaterThan(0.9);
    expect(first).toBeLessThan(1.2);
    expect(share).toBeLessThan(0.05);
    expect(out).toBe(true);
    expect(productionLines(now).flatMap(line => line.warnings)).toEqual([]);
  });

  it('makes dice of balls', () => {
    const now = roomSchema.parse(insertPrefab(room([]), 'dice-line', [0, 0, 0]));
    const world = new World(now);
    const pips = 1 << PART_MARKS.indexOf('pips');
    let made = false;
    for (let k = 0; k < 60 * 40 && !made; k++) { world.step(0, 0, 1 / 60); made = world.parts!.parts.some(part => part.shape === 'cube' && (part.marks & pips) !== 0); }
    expect(made).toBe(true);
  });
});

describe('the motor of a belt (USINE-3)', () => {
  it('holds the points on its side, whatever way the belt goes, and follows it', () => {
    for (const axis of ['x', 'z'] as const) {
      const long = axis === 'x' ? [4, 0.2, 0.6] : [0.6, 0.2, 4];
      const now = room([belt({ size: long, mechanism: { type: 'conveyor', axis, speed: 0.6 }, fittings: [{ kind: 'power' }, { kind: 'data', side: 'front' }] }), post()]);
      const [power, data] = portsOf(get(now, 'tapis'));
      const [along, out] = axis === 'x' ? [0, 2] : [2, 0];
      expect(power!.at[out]).toBeCloseTo(-0.43); expect(data!.at[out]).toBeCloseTo(0.43);
      expect(power!.at[along]).toBeGreaterThan(1.5); expect(power!.at[1]).toBeLessThan(0.55);
      const { room: made, laid, left } = wire(now, wirable(now));
      expect([laid, left]).toEqual([2, []]);
      const wired = roomSchema.parse(made);
      const longer = { ...wired, entities: wired.entities.map(item => (item.id === 'tapis' ? { ...item, size: item.size.map((value, k) => (k === along ? value + 1 : value)), position: [0.5, 0.45, 0.3] } as Entity : item)) };
      const after = followTubes(wired, longer);
      for (const kind of ['power', 'data'] as const) expect(otherEnd(after, plugsOf(after, get(after, 'tapis'), kind)[0]!, 'tapis')?.id).toBe('borne');
    }
  });

  it('is not alone: the furniture of a line is plugged in like a machine, with points of its own', () => {
    const dock = createPiece(room([]), 'kit:agv-dock'), desk = createPiece(room([]), 'kit:line-console', 0, -3);
    const now = room([dock, desk, post({ position: [5, 0.75, -2] })]);
    const { room: made, laid, left } = wire(now, wirable(now), 'floor');
    expect([laid, left]).toEqual([4, []]);
    // Never into one another: they take, only the post gives.
    for (const { id } of [dock, desk]) for (const kind of ['power', 'data'] as const) expect(otherEnd(made, plugsOf(made, get(made, id), kind)[0]!, id)?.id).toBe('borne');
    roomSchema.parse(made);
  });

  it('stays on a flat piece of a line drawn by points when the line changes', () => {
    const line = { id: 'ligne', points: [[-3, 0.5, 0], [3, 0.5, 0]] } as unknown as ConveyorLine;
    const laid = withConveyorLine(room([]), line);
    if ('reason' in laid) throw new Error(laid.reason);
    const id = laid.room.entities.find(entity => entity.mechanism?.type === 'conveyor')!.id;
    const wider = withConveyorLine(withFitting(laid.room, id, 'power', true), { ...line, width: 0.8 });
    if ('reason' in wider) throw new Error(wider.reason);
    expect(get(wider.room, id).fittings).toEqual([{ kind: 'power' }]);
  });

  it('is only on a belt that was given one: a level may have many; one tilted by hand has none', () => {
    const now = room([belt(), post()]);
    expect(wirable(now)).toEqual([]);
    expect(wire(now, ['tapis']).laid).toBe(1);
    expect(portsOf({ ...get(now, 'tapis'), tilt: [0.2, 0, 0], fittings: [{ kind: 'power' }] } as unknown as Entity)).toEqual([]);
  });

  it('is under the band at the high end of a slope, and is plugged there', async () => {
    await loadAllKitAssets();
    const sizes = { x: [3, 1.2, 0.6], z: [0.6, 1.2, 3] } as const;
    for (const slope of ['+x', '-x', '+z', '-z'] as const) {
      const axis = slope[1] as 'x' | 'z', k = axis === 'x' ? 0 : 2;
      const ramp = belt({ position: [0, 0.6, 0], size: sizes[axis], shape: 'ramp', slope, solid: false, mechanism: { type: 'conveyor', axis, speed: 0.6 } });
      const now = room([ramp, post()]);
      const [port] = portsOf({ ...get(now, 'tapis'), fittings: [{ kind: 'power' }] });
      expect(Math.sign(port!.at[k]), slope).toBe(slope[0] === '+' ? 1 : -1);
      // The band is at 1.06 m there; its motor hangs just below.
      expect(port!.at[1], slope).toBeCloseTo(0.93, 2);
      expect(wire(now, ['tapis']).laid, slope).toBe(1);
      const built = (fittings: { kind: 'power' }[]) => buildKitAsset('conveyor', { size: [...sizes[axis]] as [number, number, number], color: '#59636a', slope, mechanism: ramp.mechanism as never, fittings }, true).body.triangles;
      expect(built([{ kind: 'power' }]), slope).toBeGreaterThan(built([]));
    }
  });

  it('stays within what a model may hold on the longest dressed belt', async () => {
    await loadAllKitAssets();
    for (const sides of ['guide', 'grid', 'wall'] as const) for (const length of [1, 4, 8, 11]) {
      const spec = { size: [length, 0.2, 0.6] as [number, number, number], color: '#59636a', mechanism: { type: 'conveyor', axis: 'x', speed: 1, sides, legs: 0.6 } as never };
      expect(() => buildKitAsset('conveyor', { ...spec, fittings: [{ kind: 'power' }, { kind: 'data', side: 'front' }] }, true), `${sides} ${length}`).not.toThrow();
      expect(() => buildKitAsset('conveyor', { ...spec, size: [length, length * 0.4, 0.6], slope: '+x', fittings: [{ kind: 'power' }, { kind: 'data', side: 'front' }] }, true), `${sides} ${length} en pente`).not.toThrow();
    }
  });
});

describe('a post set by a machine (USINE-3)', () => {
  it('is on the same ground, clear of the rest, and takes every point of the machine in one step', () => {
    for (const yaw of [0, 1, 2, 3]) {
      const now = room([{ ...press(), ...(yaw ? { yaw } : {}) }, belt()]);
      expect(lacksSource(now, get(now, 'presse'))).toBe(true);
      const made = withPost(now, 'presse');
      if (typeof made === 'string') throw new Error(made);
      const wired = roomSchema.parse(made.room);
      expect([made.laid, made.left]).toEqual([3, []]);
      expect(get(wired, made.post).position[1]).toBeCloseTo(0.75);
      expect(lacksSource(wired, get(wired, 'presse'))).toBe(false);
      for (const kind of ['power', 'air', 'oil'] as const) expect(otherEnd(wired, plugsOf(wired, get(wired, 'presse'), kind)[0]!, 'presse')?.id).toBe(made.post);
    }
  });

  it('never goes behind a wall, nor on something; it says when there is no place', () => {
    const wall = (id: string, position: number[], size: number[]) => ({ id, label: 'Mur', position, size, color: '#888888', solid: true });
    const made = withPost(room([press(), wall('mur', [0, 1.5, -0.8], [8, 3, 0.2])]), 'presse');
    if (typeof made === 'string') throw new Error(made);
    expect(get(made.room, made.post).position[2]).toBeGreaterThan(0.5);
    const shut = room([press(), ...[-1, 1].flatMap(side => [wall(`a${side}`, [0, 1.5, side * 0.8], [8, 3, 0.2]), wall(`b${side}`, [side * 1, 1.5, 0], [0.2, 3, 8])])]);
    expect(withPost(shut, 'presse')).toMatch(/Pas de place/);
  });

  it('stands by the motor of a belt, whatever its way', () => {
    for (const axis of ['x', 'z'] as const) {
      const now = room([belt({ size: axis === 'x' ? [6, 0.2, 0.6] : [0.6, 0.2, 6], mechanism: { type: 'conveyor', axis, speed: 0.6 } })]);
      const made = withPost(now, 'tapis');
      if (typeof made === 'string') throw new Error(made);
      expect(made.laid).toBe(1);
      expect(get(made.room, made.post).position[axis === 'x' ? 0 : 2]).toBeGreaterThan(2);
    }
  });
});

describe('the button that stops a whole line (USINE-3)', () => {
  it('goes on a machine in one step, stops all of its line and starts it again, with the commands already there', () => {
    const laid = insertPrefab(room([]), 'pack-line', [0, 0, 0]);
    const packer = laid.entities.find(entity => entity.model === 'carton-packer')!.id;
    const start = laid.entities.find(entity => entity.label === 'Marche de la ligne')!.id;
    const made = withLineStop(laid, packer);
    if (typeof made === 'string') throw new Error(made);
    // Two belts, the arrival and six machines.
    expect(made.wired).toBe(9);
    const now = roomSchema.parse(made.room);
    expect(withLineStop(now, packer)).toMatch(/déjà un arrêt/);
    // « Marche de la ligne » commanded them all: one gate for the nine, not nine.
    expect(now.entities.filter(entity => entity.mechanism?.type === 'and')).toHaveLength(1);
    const world = new World(now);
    const run = (seconds: number) => { for (let k = 0; k < 60 * seconds; k++) world.step(0, 0, 1 / 60); };
    const members = lineMembers(now, packer).map(entity => entity.id);
    const going = () => members.filter(id => world.inputValue(id, 'in') !== false).length;
    const press = (id: string) => { const { position } = get(now, id); world.player[0] = position[0]; world.player[2] = position[2] + 0.5; expect(use(world, id)).toBeTruthy(); run(1); };
    run(20);
    expect(going()).toBe(9);
    press(made.stop);
    expect(going()).toBe(0);
    const still = JSON.stringify(world.parts!.parts.map(part => part.at));
    run(5);
    expect(JSON.stringify(world.parts!.parts.map(part => part.at))).toBe(still);
    press(made.stop);
    expect(going()).toBe(9);
    press(start);
    expect(going()).toBe(0);
  });

  it('goes on a second machine of the same line, and either stops it', () => {
    const laid = insertPrefab(room([]), 'transfer-line', [0, 0, 0]);
    const [one, two] = ['polish-tunnel', 'wash-tunnel'].map(model => laid.entities.find(entity => entity.model === model)!.id);
    const first = withLineStop(laid, one!);
    if (typeof first === 'string') throw new Error(first);
    const second = withLineStop(first.room, two!);
    if (typeof second === 'string') throw new Error(second);
    const now = roomSchema.parse(second.room);
    for (const { id } of lineMembers(now, one!)) for (const { stop } of [first, second]) {
      const world = new World({ ...now, entities: now.entities.map(entity => entity.id === stop ? { ...entity, mechanism: { type: 'switch', initial: false } } as Entity : entity) });
      world.step(0, 0, 1 / 60); world.step(0, 0, 1 / 60);
      expect(world.inputValue(id, 'in'), `${id} ${stop}`).toBe(false);
    }
  });
});

describe('a machine that stops for R-01 (USINE-3)', () => {
  it('has a mat on its front, whichever way it is turned; what commanded it still does', () => {
    for (const yaw of [0, 1, 2, 3]) {
      const start = { id: 'marche', label: 'Marche', position: [6, 0.7, 1], size: [0.16, 0.16, 0.08], color: '#35c46a', solid: false, mechanism: { type: 'switch', initial: true } } as unknown as Entity;
      const machine = press({ id: 'presse', position: [0, 0.9, 0], ...(yaw ? { yaw } : {}) });
      const made = withGuard({ ...room([machine, start]), links: [{ from: 'marche', to: 'presse', input: 'in' }] } as Room, 'presse');
      if (typeof made === 'string') throw new Error(made);
      const now = roomSchema.parse(made.room);
      expect(withGuard(now, 'presse')).toMatch(/déjà un tapis/);
      const world = new World(now);
      const at = (x: number, z: number) => { world.player[0] = x; world.player[2] = z; for (let k = 0; k < 10; k++) world.step(0, 0, 1 / 60); return world.inputValue('presse', 'in') !== false; };
      const [x, , z] = get(now, made.mat).position;
      expect(at(4, 4), `${yaw}`).toBe(true);
      expect(at(x, z), `${yaw}`).toBe(false);
      // Its other side is free.
      expect(at(-1.5 * x, -1.5 * z), `${yaw}`).toBe(true);
    }
  });
});

describe('what was added to a machine, once deleted (USINE-3)', () => {
  it('leaves the line as it was: nothing waits for it for good', () => {
    const laid = insertPrefab(room([]), 'pack-line', [0, 0, 0]);
    const packer = laid.entities.find(entity => entity.model === 'carton-packer')!.id;
    const start = laid.links.find(link => link.to === packer && link.input === 'in')!.from;
    for (const add of [withGuard, withFault, withLineStop]) for (const bare of [false, true]) {
      const before: Room = bare ? { ...laid, links: laid.links.filter(link => link.from !== start) } : laid;
      const made = add(before, packer);
      if (typeof made === 'string') throw new Error(made);
      const id = 'mat' in made ? made.mat : 'button' in made ? made.button : made.stop;
      const cut = roomSchema.parse(withoutEntities(made.room, new Set([id])));
      expect(cut.entities.filter(entity => entity.backstage), add.name).toEqual(before.entities.filter(entity => entity.backstage));
      for (const { to, input, from } of before.links) expect(cut.links.some(link => link.to === to && link.input === input && link.from === from), `${add.name} ${to}`).toBe(true);
      const world = new World(cut);
      for (let k = 0; k < 30; k++) world.step(0, 0, 1 / 60);
      expect(world.inputValue(packer, 'in'), add.name).not.toBe(false);
    }
  });

  it('is found again on its machine, and taken off in one click', () => {
    let now: Room = insertPrefab(room([]), 'pack-line', [0, 0, 0]);
    const machine = now.entities.find(entity => entity.model === 'laser-marker')!;
    const had = Object.keys(additionsOf(now, machine));
    const bare = now;
    const add = { guard: withGuard, fault: withFault, stop: withLineStop, counter: withCounter };
    for (const make of Object.values(add)) { const made = make(now, machine.id); if (typeof made === 'string') throw new Error(made); now = made.room; }
    expect(Object.keys(additionsOf(now, machine)).sort()).toEqual([...had, 'counter', 'fault', 'guard', 'out', 'stop'].sort());
    expect(withoutAddition(now, machine, 'out')).toMatch(/commande encore/);
    for (const addition of ['stop', 'counter', 'guard', 'fault', 'out'] as const) {
      const left = withoutAddition(now, machine, addition);
      if (typeof left === 'string') throw new Error(`${addition} : ${left}`);
      now = roomSchema.parse(left);
      expect(additionsOf(now, machine)[addition]).toBeUndefined();
    }
    expect(now.entities.map(entity => entity.id)).toEqual(bare.entities.map(entity => entity.id));
    expect(now.links).toHaveLength(bare.links.length);
  });

  it('keeps the others when several are on one machine', () => {
    const laid = insertPrefab(room([]), 'pack-line', [0, 0, 0]);
    const packer = laid.entities.find(entity => entity.model === 'carton-packer')!.id;
    const guard = withGuard(laid, packer);
    if (typeof guard === 'string') throw new Error(guard);
    const fault = withFault(guard.room, packer);
    if (typeof fault === 'string') throw new Error(fault);
    const cut = roomSchema.parse(withoutEntities(fault.room, new Set([fault.button])));
    const world = new World(cut);
    const at = (x: number, z: number) => { world.player[0] = x; world.player[2] = z; for (let k = 0; k < 10; k++) world.step(0, 0, 1 / 60); return world.inputValue(packer, 'in') !== false; };
    const [x, , z] = get(cut, guard.mat).position;
    expect(at(x, z)).toBe(false);
    expect(at(x, z + 3)).toBe(true);
  });
});

describe('a machine that checks (USINE-3)', () => {
  it('refuses one piece in three, that the pusher takes off the belt; the good ones go on', () => {
    const now = roomSchema.parse(insertPrefab(room([]), 'check-line', [0, 0, 0]));
    const cross = 1 << PART_MARKS.indexOf('reject');
    let world = new World(now);
    const good = new Set<string>(), bad = new Set<string>();
    const turns = new Map<number, number>();
    for (let k = 0; k < 60 * 120; k++) {
      // Saved and loaded half way: the count of the check goes on.
      if (k === 60 * 47) { const saved = world.snapshot(); world = World.restore(now, saved)!; }
      world.step(0, 0, 1 / 60);
      world.parts!.parts.forEach((part, index) => {
        if (part.state === 'floor') throw new Error('une pièce au sol');
        if (part.state === 'waiting') { turns.set(index, k); return; }
        const id = `${index}/${turns.get(index)}`;
        if (part.at[0] > 2) { expect(part.marks & cross).toBe(0); good.add(id); }
        if (part.at[2] < -1) { expect(part.marks & cross).toBe(cross); bad.add(id); }
      });
    }
    expect(bad.size).toBeGreaterThan(5);
    expect(Math.abs(good.size - 2 * bad.size)).toBeLessThanOrEqual(2);
  });
});

describe('a machine that opens cartons (USINE-3)', () => {
  const line = (count: number) => {
    const laid = insertPrefab(room([]), 'unpack-line', [0, 0, 0]);
    return roomSchema.parse({ ...laid, entities: laid.entities.map(entity => entity.mechanism?.type === 'part-source' ? { ...entity, mechanism: { ...entity.mechanism, count } } : entity) });
  };
  /** How many pieces came out of the opener, and how many cartons went in, in this time. */
  const run = (count: number, seconds: number, world = new World(line(count))) => {
    const opened = new Set<number>(), out = new Set<number>();
    let made = 0, taken = 0;
    for (let k = 0; k < 60 * seconds; k++) {
      world.step(0, 0, 1 / 60);
      world.parts!.parts.forEach((part, index) => {
        if (part.state === 'floor') throw new Error('une pièce au sol');
        const past = part.state === 'belt' && part.at[0] > -1;
        if (past && !out.has(index)) { made++; expect(part.color).toBe('#4cd9ff'); }
        if (past) out.add(index); else out.delete(index);
        const before = part.state === 'belt' && part.at[0] < -2;
        if (before && !opened.has(index)) taken++;
        if (before) opened.add(index); else opened.delete(index);
      });
    }
    return { made, taken, world };
  };

  it('makes four pieces of each carton, that leave one by one and never overlap', () => {
    const { made, taken, world } = run(18, 90);
    expect(taken).toBeGreaterThan(5);
    expect(made).toBeGreaterThanOrEqual((taken - 2) * 4);
    const moving = world.parts!.parts.filter(part => part.state === 'belt');
    for (const a of moving) for (const b of moving) if (a !== b) expect(Math.abs(a.at[0] - b.at[0])).toBeGreaterThan(0.23);
  });

  it('gives fewer when none is left at the arrival, and the line goes on', () => {
    expect(run(2, 120).made).toBeGreaterThan(8);
  });
});

it('still knows its post once a mat was added, and is freed of it alone (USINE-3)', () => {
  const laid = room([press({ id: 'presse' }), post()]);
  const cut = withSupply({ ...laid, links: [] } as Room, 'presse', 'borne');
  if (typeof cut === 'string') throw new Error(cut);
  const guard = withGuard(cut, 'presse');
  if (typeof guard === 'string') throw new Error(guard);
  // A second mat's worth of gates: the button of a line, a breakdown… the post is found through them all.
  const more = { ...guard.room, entities: guard.room.entities.map(entity => (entity.id === guard.mat ? { ...entity, model: 'part-sensor' } as Entity : entity)) };
  const twice = withGuard(more, 'presse');
  if (typeof twice === 'string') throw new Error(twice);
  expect(supplied(twice.room, 'presse', 'borne')).toBe(true);
  const free = withoutSupply(twice.room, 'presse', 'borne');
  if (typeof free === 'string') throw new Error(free);
  expect(supplied(free, 'presse', 'borne')).toBe(false);
  const world = new World(roomSchema.parse(free));
  const [x, , z] = get(free, twice.mat).position;
  const at = (to: number) => { world.player[0] = x; world.player[2] = to; for (let k = 0; k < 10; k++) world.step(0, 0, 1 / 60); return world.inputValue('presse', 'in'); };
  expect(at(z)).toBe(false);
  expect(at(z + 3)).toBe(true);
});

it('stops an arm too while R-01 is before it (USINE-3)', () => {
  const laid = insertPrefab(room([]), 'transfer-line', [0, 0, 0]);
  const arm = laid.entities.find(entity => entity.mechanism?.type === 'part-arm')!.id;
  const made = withGuard(laid, arm);
  if (typeof made === 'string') throw new Error(made);
  const world = new World(roomSchema.parse(made.room));
  const [x, , z] = get(made.room, made.mat).position;
  const at = (to: number) => { world.player[0] = x; world.player[2] = to; for (let k = 0; k < 10; k++) world.step(0, 0, 1 / 60); return world.inputValue(arm, 'in'); };
  expect(at(z)).toBe(false);
  expect(at(z + 2)).toBe(true);
});

describe('a machine that breaks down (USINE-3)', () => {
  it('stops after so many pieces, until R-01 starts it again; what commanded it still does', () => {
    const laid = insertPrefab(room([]), 'part-line', [0, 0, 0]);
    const machine = laid.entities.find(entity => entity.model === 'cube-press')!.id;
    const start = { id: 'marche', label: 'Marche', position: [6, 0.7, 1], size: [0.16, 0.16, 0.08], color: '#35c46a', solid: false, mechanism: { type: 'switch', initial: true } } as unknown as Entity;
    const made = withFault({ ...laid, entities: [...laid.entities, start], links: [...laid.links, { from: 'marche', to: machine, input: 'in' }] } as Room, machine, 3);
    if (typeof made === 'string') throw new Error(made);
    const now = roomSchema.parse(made.room);
    expect(withFault(now, machine)).toMatch(/déjà une panne/);
    expect(get(now, machine).fittings!.map(item => item.kind)).toContain('beacon');
    const world = new World(now);
    const runs = () => world.inputValue(machine, 'in') !== false;
    const until = (wanted: boolean) => { let k = 0; while (runs() !== wanted && k < 60 * 90) { world.step(0, 0, 1 / 60); k++; } return k / 60; };
    expect(runs()).toBe(true);
    expect(until(false)).toBeGreaterThan(8);
    expect(world.signalValue(made.count)).toBe(3);
    // Nothing starts it again by itself.
    for (let k = 0; k < 60 * 10; k++) world.step(0, 0, 1 / 60);
    expect(runs()).toBe(false);
    const { position } = get(now, made.button);
    world.player[0] = position[0]; world.player[2] = position[2] + 0.5;
    expect(use(world, made.button)).toBe(true);
    expect(until(true)).toBeLessThan(1);
    expect(until(false)).toBeGreaterThan(8);
  });
});

describe('the column of lamps (USINE-3)', () => {
  it('shines green at work, amber while it waits, red once stopped; an arm has none', async () => {
    await loadKitAssets(['part-drill']);
    const rig = kitRigs['part-drill']!({ size: [0.9, 1.8, 1.1], color: '#4f8f6b', home: 1, takesOff: false, fittings: [{ kind: 'beacon' }] });
    const at = new Object3D();
    /** The heights (m, over the top of the machine) and colours of what shines there. */
    const shining = () => {
      const position = rig.geometry.getAttribute('position'), color = rig.geometry.getAttribute('color');
      const seen = new Set<string>();
      for (let k = 0; k < position.count; k += 3) {
        const high = position.getY(k) - 0.9, wide = Math.abs(position.getX(k) - position.getX(k + 1)) + Math.abs(position.getZ(k) - position.getZ(k + 1)) + Math.abs(position.getX(k) - position.getX(k + 2));
        const [r, g, b] = [color.getX(k), color.getY(k), color.getZ(k)];
        if (high > 0.1 && wide > 0.01 && Math.max(r, g) - b > 0.25) seen.add(g < 0.2 ? 'red' : r > g ? 'amber' : 'green');
      }
      return [...seen];
    };
    const steps = [[{ on: true, share: 0.4 }, 'green'], [{ on: true }, 'amber'], [{ on: true, share: 1 }, 'amber'], [{ on: false, share: 0.4 }, 'red']] as const;
    steps.forEach(([work, lamp], k) => { rig.update(at, k, work); expect(shining(), JSON.stringify(work)).toEqual([lamp]); });
    expect(fittingsFor({ mechanism: { type: 'part-arm' } } as never)).not.toContain('beacon');
    // Nothing plugs in it.
    expect(portsOf(get(room([press({ fittings: [{ kind: 'beacon' }] })]), 'presse'))).toEqual([]);
  });
});

describe('the options of an arm (USINE-3)', () => {
  it('stay low on its foot, and its cable goes by the ground', () => {
    const arm = { id: 'bras', label: 'Bras', model: 'stacker-arm', position: [0, 0.65, 0], size: [0.6, 1.3, 0.6], color: '#f2c230', solid: true, mechanism: { type: 'part-arm', onto: [] }, fittings: [{ kind: 'cabinet', side: 'front' }, { kind: 'power' }, { kind: 'air' }] };
    const now = room([arm, post()]);
    const its = portsOf(get(now, 'bras'));
    expect(its.map(item => item.kind)).toEqual(['power', 'air']);
    for (const { at } of its) expect(at[1]).toBeLessThan(0.3);
    const [, box] = fittingBodies(get(now, 'bras'));
    // Its cabinet stands on the ground, in front.
    expect(box!.position[1] - box!.size[1] / 2).toBeCloseTo(0);
    expect(box!.position[2]).toBeGreaterThan(0.3);
    const wired = plug(now, 'bras', 'power', 'borne', 'floor');
    if (typeof wired === 'string') throw new Error(wired);
    expect(plugsOf(wired, get(wired, 'bras'), 'power')).toHaveLength(1);
    expect(fittingsMesh(arm.fittings as Entity['fittings'] & object, [0.6, 1.3, 0.6], true).prims.length).toBeGreaterThan(5);
  });
});

describe('a machine that makes one piece of several (USINE-3)', () => {
  const line = () => room([
    belt(), { id: 'arrivee', label: 'Arrivée', position: [-3.6, 2, 0], size: [0.7, 1, 0.7], color: '#5b8bb0', solid: false, mechanism: { type: 'part-source', shape: 'cube', colors: ['#ff0000'], count: 8, every: 0.8, size: 0.24 } },
    press({ id: 'carton', mechanism: { type: 'part-station', seconds: 1, shape: 'cube', color: '#c79a5e', gather: 3 } }),
    { id: 'fin', label: 'Fin', position: [3.6, 0.8, 0], size: [0.6, 0.8, 0.8], color: '#4cd9ff', solid: false, mechanism: { type: 'part-exit' } },
  ]);
  it('lets out one carton for three cubes, whole again after a save, and none slips by', () => {
    let world = new World(line());
    let cartons = 0, drops = 0, on = false, saved = false;
    const out = new Set<string>();
    let before = world.parts!.waiting('arrivee');
    for (let k = 0; k < 60 * 60; k++) {
      world.step(0, 0, 1 / 60);
      const now = world.active('carton');
      if (now && !on) cartons++;
      on = !!now;
      const waits = world.parts!.waiting('arrivee');
      if (waits < before) drops++;
      before = waits;
      for (const part of world.parts!.parts) if (part.state === 'belt' && part.at[0] > 0.3) out.add(part.color);
      if (!saved && world.parts!.held('carton') === 2) {
        saved = true;
        world = World.restore(world.room, structuredClone(world.snapshot()))!;
        expect(world.parts!.held('carton')).toBe(2);
      }
    }
    expect(saved).toBe(true);
    expect([...out]).toEqual(['#c79a5e']);
    expect(cartons).toBeGreaterThan(8);
    expect(drops).toBeGreaterThan(cartons * 3 - 3);
  });
  it('is said in « Orchestrer »', () => {
    expect(JSON.stringify(productionLines(line()))).toContain('Réunit 3 pièces en une');
  });
});

describe('an arm that hands the pieces from belt to belt (USINE-3)', () => {
  const laid = () => roomSchema.parse(insertPrefab(room([]), 'transfer-line', [0, 0, 0]));
  it('takes them at the end of the first, without a stop there, and puts them on the second', () => {
    const now = laid();
    expect(productionLines(now)[0]!.warnings).toEqual([]);
    let world = new World(now);
    const handed = new Set<number>();
    for (let k = 0; k < 60 * 60; k++) {
      world.step(0, 0, 1 / 60);
      // In its hand in the middle of a save: it goes on.
      if (k === 60 * 30) world = World.restore(world.room, structuredClone(world.snapshot()))!;
      world.parts!.parts.forEach((part, index) => {
        expect(part.state).not.toBe('floor');
        if (part.state === 'belt' && part.at[0] > 1.5) handed.add(index);
      });
    }
    expect(handed.size).toBeGreaterThan(3);
  });
  it('waits, its piece in hand, while its place on the second belt is taken; says when that belt is too far', () => {
    const now = laid();
    const id = (label: string) => now.entities.find(entity => entity.label === label)!.id;
    const second = id('Tapis de départ');
    const stopped = { ...now, links: now.links.filter(link => link.to !== second), entities: now.entities.map(entity => entity.id === second ? { ...entity, mechanism: { ...entity.mechanism, on: false } } : entity) } as Room;
    const world = new World(stopped);
    for (let k = 0; k < 60 * 60; k++) world.step(0, 0, 1 / 60);
    expect(world.parts!.parts.filter(part => part.state !== 'waiting' && part.at[0] > 0.8)).toHaveLength(1);
    expect(world.parts!.parts.filter(part => part.state === 'floor')).toHaveLength(0);
    const far = { ...now, entities: now.entities.map(entity => entity.id === second ? { ...entity, position: [5, 0.4, 0] } : entity) } as Room;
    expect(productionLines(far).flatMap(line => line.warnings.map(item => item.text)).join()).toContain('hors de portée');
  });
});

describe('a machine cut at its post (USINE-3)', () => {
  const plugged = (links: object[] = [], more: object[] = []) => {
    const made = plug(room([belt(), press({ fittings: [{ kind: 'power' }] }), post(), ...more], links), 'presse', 'power', 'borne');
    if (typeof made === 'string') throw new Error(made);
    return made;
  };
  const done = (made: Room | string) => { if (typeof made === 'string') throw new Error(made); return roomSchema.parse(made); };
  it('turns the post into a switch R-01 works, wired to the machine; taken off, nothing is left', () => {
    const before = plugged();
    const now = done(withSupply(before, 'presse', 'borne'));
    expect(get(now, 'borne').mechanism).toMatchObject({ type: 'switch', initial: true });
    expect(now.links).toEqual([expect.objectContaining({ from: 'borne', to: 'presse', input: 'in' })]);
    expect(supplied(now, 'presse', 'borne')).toBe(true);
    const world = new World(now);
    world.player[0] = 4; world.player[2] = -2.5;
    world.step(0, 0, 1 / 60);
    expect(world.nearestInteractable()?.id).toBe('borne');
    expect(done(withoutSupply(now, 'presse', 'borne')).links).toEqual([]);
  });
  it('asks for both with a command already there, and gives it back', () => {
    const start = { id: 'marche', label: 'Marche', position: [-4, 0.7, 1], size: [0.16, 0.16, 0.08], color: '#35c46a', solid: false, mechanism: { type: 'switch', initial: true } };
    const before = plugged([{ from: 'marche', to: 'presse' }], [start]);
    const now = done(withSupply(before, 'presse', 'borne'));
    const gate = now.entities.find(entity => entity.mechanism?.type === 'and')!;
    expect(now.links.filter(link => link.to === gate.id).map(link => link.from).sort()).toEqual(['borne', 'marche']);
    expect(supplied(now, 'presse', 'borne')).toBe(true);
    const back = done(withoutSupply(now, 'presse', 'borne'));
    expect(back.entities.some(entity => entity.id === gate.id)).toBe(false);
    expect(back.links).toEqual([expect.objectContaining({ from: 'marche', to: 'presse', input: 'in' })]);
  });
});

describe('what a machine leaves on the pieces (USINE-3)', () => {
  const line = (more: object = {}) => room([
    belt(), { id: 'arrivee', label: 'Arrivée', position: [-3.6, 2, 0], size: [0.7, 1, 0.7], color: '#5b8bb0', solid: false, mechanism: { type: 'part-source', shape: 'cube', colors: ['#ff0000'], count: 2, every: 3, size: 0.3 } },
    press({ id: 'perceuse', position: [-1.5, 0.9, 0], mechanism: { type: 'part-station', seconds: 1, mark: 'hole' } }),
    press({ id: 'laser', position: [0.5, 0.9, 0], mechanism: { type: 'part-station', seconds: 1, passage: 'through', mark: 'engraving' } }), ...(more as { last?: object[] }).last ?? [],
  ]);
  const marks = (world: World, from: number, to: number) => {
    const seen = new Set<number>();
    for (let k = 0; k < 60 * 25; k++) { world.step(0, 0, 1 / 60); for (const part of world.parts!.parts) if (part.state === 'belt' && part.at[0] > from && part.at[0] < to) seen.add(part.marks); }
    return [...seen];
  };
  it('adds up from machine to machine, and is kept by a save', () => {
    const world = new World(line());
    expect(world.parts!.marking).toBe(true);
    expect(marks(new World(line()), -3, -2.3)).toEqual([0]);
    expect(marks(new World(line()), -0.7, -0.3)).toEqual([1]);
    expect(marks(world, 1.3, 3)).toEqual([3]);
    const again = World.restore(world.room, structuredClone(world.snapshot()))!;
    expect(again.parts!.parts.map(part => part.marks)).toEqual(world.parts!.parts.map(part => part.marks));
  });
  it('is gone once a machine makes something else of the piece', () => {
    const last = [press({ id: 'carton', position: [2.6, 0.9, 0], mechanism: { type: 'part-station', seconds: 1, shape: 'cube' } })];
    expect(marks(new World(line({ last })), 3.4, 3.9)).toEqual([0]);
  });
  it('costs nothing where no machine leaves anything', () => {
    const material = new MeshBasicMaterial();
    const count = (mark: object) => { const made = new PartsLot(new World(room([belt(), get(line(), 'arrivee'), press({ mechanism: { type: 'part-station', seconds: 1, ...mark } })])).parts!, material); return made.mesh.geometry.getAttribute('position').count; };
    expect(count({})).toBeLessThan(count({ mark: 'label' }));
  });
});

describe('the sensors of the pieces (USINE-3)', () => {
  const source = { id: 'source', label: 'Source', position: [-3, 2, 0], size: [0.7, 1, 0.7], color: '#5b8bb0', solid: false, mechanism: { type: 'part-source', shape: 'cone', colors: ['#ff0000'], count: 1, every: 1, size: 0.24 } };
  const zone = (id: string, mechanism: object) => ({ id, label: id, position: [2, 0.65, 0], size: [0.16, 0.5, 0.8], color: '#f2c230', solid: false, model: 'part-sensor', mechanism: { type: 'zone', ...mechanism } });

  it('turns on while a piece of its shape and colour goes by, and not for R-01', () => {
    const world = new World(room([belt(), source, press({ mechanism: { type: 'part-station', seconds: 1, shape: 'cube', color: '#ffffff' } }),
      zone('tout', { part: 'any' }), zone('cubes', { part: 'cube' }), zone('cones', { part: 'cone' }), zone('blancs', { part: 'any', partColor: '#f8f8f8' }), zone('rouges', { part: 'any', partColor: '#ff0000' }), zone('robot', {})]));
    const seen: Record<string, number> = {};
    let turns = 0, was = false;
    for (let k = 0; k < 60 * 14; k++) {
      world.step(0, 0, 1 / 60);
      for (const id of ['tout', 'cubes', 'cones', 'blancs', 'rouges', 'robot']) if (world.active(id)) seen[id] = (seen[id] ?? 0) + 1;
      if (!!world.active('tout') !== was) { was = !was; turns++; }
    }
    expect(Object.keys(seen).sort()).toEqual(['blancs', 'cubes', 'tout']);
    expect(seen.tout).toBe(seen.cubes);
    expect(turns).toBe(2);
  });

  it('puts one at each end of a machine, and reads it in « Orchestrer »', () => {
    let now = room([belt(), source, press({ position: [0, 0.9, 0] })]);
    for (const end of ['in', 'out'] as const) {
      const made = withSensor(now, 'presse', end);
      if (typeof made === 'string') throw new Error(made);
      now = roomSchema.parse(made.room);
      expect(get(now, made.sensor).position[0] * (end === 'in' ? -1 : 1)).toBeGreaterThan(0.7);
    }
    const steps = () => productionLines(now).flatMap(line => line.sections).flatMap(section => section.steps).filter(step => step.title === 'Capteur de pièces');
    expect(steps()).toHaveLength(2);
    expect(steps()[0]!.lines[1]).toMatch(/Ne commande encore rien/);
    now = { ...now, links: [{ from: 'capteur-entree-presse', to: 'presse', input: 'in' }] } as Room;
    expect(steps()[0]!.lines[1]).toBe('Commande « Presse »');
    expect(withSensor(room([press()]), 'presse', 'in')).toMatch(/Aucun tapis/);
  });
});

describe('the counter of the pieces (USINE-3)', () => {
  it('goes on a machine in one step with the sensor of its way out, and adds one for each piece', () => {
    const line = room([belt(), press(), { id: 'arrivee', label: 'Arrivée', position: [-3.6, 2, 0], size: [0.7, 1, 0.7], color: '#5b8bb0', solid: false, mechanism: { type: 'part-source', shape: 'cube', colors: ['#ff0000'], count: 6, every: 2, size: 0.24 } },
      { id: 'fin', label: 'Fin', position: [3.6, 0.8, 0], size: [0.6, 0.8, 0.8], color: '#4cd9ff', solid: false, mechanism: { type: 'part-exit' } }]);
    const made = withCounter(line, 'presse');
    if (typeof made === 'string') throw new Error(made);
    const now = roomSchema.parse(made.room);
    expect(now.entities).toHaveLength(line.entities.length + 2);
    expect(withCounter(now, 'presse')).toMatch(/déjà comptées/);
    // With the sensor there already, only the counter is added.
    const sensed = withSensor(line, 'presse', 'out');
    if (typeof sensed === 'string') throw new Error(sensed);
    const second = withCounter(sensed.room, 'presse');
    expect(typeof second === 'string' ? second : second.room.entities.length).toBe(line.entities.length + 2);
    const world = new World(now);
    let seen = 0;
    const past = new Set<number>();
    for (let k = 0; k < 60 * 30; k++) {
      world.step(0, 0, 1 / 60);
      world.parts!.parts.forEach((part, index) => { const out = part.state === 'belt' && part.at[0] > 1.4; if (out && !past.has(index)) { past.add(index); seen++; } if (!out) past.delete(index); });
    }
    expect(seen).toBeGreaterThan(5);
    expect(Math.abs(Number(world.signalValue(made.counter)) - seen)).toBeLessThan(2);
  });

  it('shows its number with the bars of three digits', async () => {
    await loadKitAssets(['count-display']);
    const rig = kitRigs['count-display']!({ size: [0.66, 0.36, 0.12], color: '#59636a', home: 1, takesOff: false });
    const at = new Object3D();
    const area = () => { const { array } = rig.geometry.getAttribute('position'); let lit = 0; for (let k = 0; k < array.length; k += 9) if (Math.abs(array[k]! - array[k + 3]!) + Math.abs(array[k + 1]! - array[k + 4]!) + Math.abs(array[k]! - array[k + 6]!) > 0.01) lit++; return lit; };
    rig.update(at, 0, { on: false, value: 1 });
    const one = area();
    expect(rig.update(at, 1, { on: false, value: 1 })).toBe(false);
    expect(rig.update(at, 2, { on: false, value: 888 })).toBe(true);
    // Two bars for a 1, twenty-one for 888.
    expect(area() - one).toBe((21 - 2) * 2);
  });
});

describe('the pusher that sorts the pieces (USINE-3)', () => {
  const source = (id: string, colors: string[], more: object = {}) => ({ id, label: id, position: [-3, 2, 0], size: [0.7, 1, 0.7], color: '#5b8bb0', solid: false, mechanism: { type: 'part-source', shape: 'cube', colors, count: 6, every: 1, size: 0.24, ...more } });
  const pusher = (mechanism: object = {}, more: object = {}) => ({ id: 'pousseur', label: 'Pousseur', model: 'part-pusher', position: [0, 0.55, 0], size: [0.6, 1.1, 1.2], color: '#f2c230', solid: false, mechanism: { type: 'part-station', seconds: 1, passage: 'push', ...mechanism }, ...more });
  const side = (z = -2.3) => belt({ id: 'derive', label: 'Dérivation', position: [0, 0.45, z], size: [0.6, 0.1, 4], mechanism: { type: 'conveyor', axis: 'z', speed: 0.6 * Math.sign(z) } });
  const run = (from: Room, seconds = 30) => { const world = new World(from); for (let k = 0; k < 60 * seconds; k++) world.step(0, 0, 1 / 60); return world.parts!.parts.filter(part => part.state !== 'waiting'); };

  it('sends the pieces of its colour onto the belt behind it, and lets the others go straight on', () => {
    const parts = run(room([belt(), side(), source('source', ['#ff0000', '#00ff00']), pusher({ partColor: '#ff0000' })]), 11);
    const [red, green] = ['#ff0000', '#00ff00'].map(color => parts.filter(part => part.color === color && part.at[0] > -0.05 && part.at[1] > 0.5));
    expect(red!.length).toBeGreaterThan(0);
    expect(green!.length).toBeGreaterThan(0);
    for (const part of red!) { expect(part.at[2]).toBeLessThan(-0.4); expect(part.at[1]).toBeCloseTo(0.62, 1); }
    for (const part of green!) expect(Math.abs(part.at[2])).toBeLessThan(0.05);
  });

  it('turned by half a turn, pushes the other way; off, lets everything by', () => {
    for (const part of run(room([belt(), side(2.3), source('source', ['#ff0000']), pusher({}, { yaw: 2 })])).filter(part => part.at[0] > -0.2)) expect(part.at[2]).toBeGreaterThan(0.4);
    const off = run(room([belt(), side(), source('source', ['#ff0000']), pusher(), { id: 'inter', label: 'Inter', position: [5, 1, 5], size: [0.3, 0.3, 0.3], color: '#ffffff', solid: false, mechanism: { type: 'switch', initial: false } }], [{ from: 'inter', to: 'pousseur', input: 'in' }]));
    expect(off.length).toBeGreaterThan(3);
    for (const part of off) expect(Math.abs(part.at[2])).toBeLessThan(0.05);
  });

  it('waits while the belt beside it is full', () => {
    const still = { ...side(), mechanism: { type: 'conveyor', axis: 'z', speed: 0 } };
    const parts = run(room([belt(), still, source('source', ['#ff0000']), pusher()]), 40);
    // One laid on it; the next one stopped against it, still held by the pusher.
    expect(parts.filter(part => part.at[2] < -0.1)).toHaveLength(2);
    for (const a of parts) for (const b of parts) if (a !== b) expect(Math.max(...[0, 1, 2].map(axis => Math.abs(a.at[axis]! - b.at[axis]!)))).toBeGreaterThan(0.2);
  });

  it('shows its two ways out in « Orchestrer », and says when no belt is behind it', () => {
    const lines = (from: Room) => productionLines(from);
    const [line] = lines(room([belt(), side(), source('source', ['#ff0000']), pusher({ part: 'cube' })]));
    expect(line!.sections.flatMap(section => section.steps).map(step => step.title)).toContain('Pousseur');
    expect(line!.warnings.map(item => item.text).join()).not.toMatch(/Aucun tapis/);
    expect(lines(room([belt(), source('source', ['#ff0000']), pusher()]))[0]!.warnings.map(item => item.text).join()).toMatch(/Aucun tapis derrière/);
  });
});

describe('the lift and the gate (USINE-3)', () => {
  const source = { id: 'source', label: 'Source', position: [-3, 2, 0], size: [0.7, 1, 0.7], color: '#5b8bb0', solid: false, mechanism: { type: 'part-source', shape: 'cube', colors: ['#ff0000'], count: 5, every: 1, size: 0.24 } };
  const low = belt({ position: [-2, 0.45, 0], size: [4.6, 0.1, 0.6] });
  const lift = (more: object = {}) => ({ id: 'lift', label: 'Élévateur', model: 'part-lift', position: [0, 1.3, 0], size: [1, 2.6, 1.1], color: '#f2c230', solid: true, mechanism: { type: 'part-station', seconds: 2, passage: 'lift' }, ...more });
  const high = (speed = 0.6) => belt({ id: 'haut', label: 'Haut', position: [2.5, 1.85, 0], size: [3.96, 0.1, 0.6], mechanism: { type: 'conveyor', axis: 'x', speed } });
  const step = (world: World, seconds: number) => { for (let k = 0; k < 60 * seconds; k++) world.step(0, 0, 1 / 60); return world.parts!.parts.filter(part => part.state !== 'waiting'); };

  it('takes the pieces up to the belt above, and Orchestrer follows them there', () => {
    const laid = room([low, high(), source, lift()]);
    const parts = step(new World(laid), 11);
    const above = parts.filter(part => part.at[0] > 0.52);
    expect(above.length).toBeGreaterThan(1);
    for (const part of above) expect(part.at[1]).toBeCloseTo(2.02, 1);
    expect(productionLines(laid)[0]!.warnings.map(item => item.text).join()).not.toMatch(/Aucun tapis/);
    expect(productionLines(laid)[0]!.sections.flatMap(section => section.steps).map(item => item.title)).toContain('Élévateur');
    expect(productionLines(room([low, source, lift()]))[0]!.warnings.map(item => item.text).join()).toMatch(/Aucun tapis en haut/);
  });

  it('keeps the piece while the belt above is full, and those behind wait on their belt', () => {
    const parts = step(new World(room([low, high(0), source, lift()])), 40);
    expect(parts.filter(part => part.at[0] > 0.5)).toHaveLength(1);
    expect(parts.filter(part => part.at[1] < 0.4)).toHaveLength(0);
  });

  it('stopped, a gate holds the pieces; started again, it lets them go', () => {
    const laid = room([belt(), source, { id: 'butee', label: 'Butée', model: 'part-gate', position: [0, 0.55, 0], size: [0.5, 1.1, 1], color: '#5b8bb0', solid: true, mechanism: { type: 'part-station', seconds: 0.2 } },
      { id: 'inter', label: 'Inter', position: [5, 1, 5], size: [0.3, 0.3, 0.3], color: '#ffffff', solid: false, mechanism: { type: 'switch', initial: false } }], [{ from: 'inter', to: 'butee', input: 'in' }]);
    expect(Math.max(...step(new World(laid), 20).map(part => part.at[0]))).toBeLessThan(0.1);
    const open = { ...laid, entities: laid.entities.map(entity => entity.id === 'inter' ? { ...entity, mechanism: { type: 'switch' as const, initial: true } } : entity) } as Room;
    expect(Math.max(...step(new World(open), 11).map(part => part.at[0]))).toBeGreaterThan(1);
  });
});

describe('the line of sorting and packing, ready to lay (USINE-3)', () => {
  it('packs the cubes, takes the red ones out by the side, and lights its lamp at each carton', () => {
    const laid = roomSchema.parse(insertPrefab(room([]), 'pack-line', [0, 0, 0]));
    const id = (label: string) => laid.entities.find(entity => entity.label === label)!.id;
    const [line] = productionLines(laid);
    expect(line!.warnings).toEqual([]);
    const world = new World(laid);
    const lamp = id('Voyant « carton prêt »');
    let packed = 0, was = false;
    const beside = new Set<string>(), out = new Set<string>();
    // The line is a machine longer than it was: its first carton comes out later.
    let strapped = 0;
    for (let k = 0; k < 60 * 110; k++) {
      world.step(0, 0, 1 / 60);
      if (!!world.active(lamp) !== was) { was = !was; if (was) packed++; }
      for (const part of world.parts!.parts) if (part.state === 'belt') {
        if (part.at[2] < -0.5) beside.add(part.color);
        if (part.at[0] > 3.4) out.add(part.color);
        if (part.at[0] > 4.4 && part.marks === 1 << PART_MARKS.indexOf('strap')) strapped++;
        else expect(part.at[0]).toBeLessThan(4.4);
      }
      expect(world.parts!.parts.filter(part => part.state !== 'waiting' && part.at[1] < 0.4)).toHaveLength(0);
    }
    // Three cubes in each carton.
    expect(packed).toBeGreaterThan(3);
    // Every one strapped, and nothing else left on it.
    expect(strapped).toBeGreaterThan(0);
    expect([...beside]).toEqual(['#ff3424']);
    expect([...out]).toEqual(['#c79a5e']);
  });
});

describe('the end of a line, ready to lay (USINE-3)', () => {
  it('loads a vehicle by eight, that leaves full, is unloaded and comes back by itself', () => {
    const laid = roomSchema.parse(insertPrefab(room([]), 'pallet-line', [0, 0, 0]));
    expect(productionLines(laid).flatMap(line => line.warnings)).toEqual([]);
    const agv = laid.entities.find(entity => entity.model === 'pallet-agv')!;
    const world = new World(laid);
    let trips = 0, away = false;
    const film = 1 << PART_MARKS.indexOf('film');
    for (let k = 0; k < 60 * 150; k++) {
      world.step(0, 0, 1 / 60);
      const [x, , z] = world.position(agv);
      const gone = z! > 2;
      const load = world.parts!.parts.filter(part => part.state === 'carried');
      if (gone && !away) { trips++; expect(load).toHaveLength(8); expect(load.some(part => part.marks & film)).toBe(false); }
      // Past the wrapping, nothing is left without its film.
      if (gone && x! > 4) expect(load.every(part => part.marks & film)).toBe(true);
      away = gone;
      expect(world.parts!.parts.some(part => part.state === 'floor')).toBe(false);
    }
    expect(trips).toBe(2);
  });
});
