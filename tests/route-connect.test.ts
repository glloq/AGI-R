import { describe, expect, it } from 'vitest';
import { connectMarking, connectTube, type ConnectBox, type ConnectRoom } from '../src/content/route-connect';
import { CABLE_PRESETS, MARKING_PRESETS, PIPE_PRESETS, presetOf, ROUTE_PRESETS } from '../src/content/route-presets';
import { cableSchema, floorLineSchema, pipeSchema } from '../src/content/route-schema';
import { tubeTooClose } from '../src/content/tube-route';

/** A cabinet at the west and a machine at the east, both on the floor, offset along z. */
const cabinet: ConnectBox = { position: [-2, 0.5, 0], size: [0.6, 1, 0.6] };
const machine: ConnectBox = { position: [2, 0.4, 1], size: [1, 0.8, 0.8] };
const room: ConnectRoom = { ground: () => 0, ceiling: () => 2.8 };

describe('relier deux objets (docs/55 § 5.6)', () => {
  it('câble au sol : part du flanc qui fait face, angle droit, à plat sur le sol', () => {
    const points = connectTube(cabinet, machine, 0.01, { kind: 'floor' }, false, room);
    expect(points).toEqual([[-1.69, 0.01, 0.29, 3], [-0.1, 0.01, 0.29, 3], [-0.1, 0.01, 0.61, 3], [1.49, 0.01, 0.61, 3]]);
  });

  it('au sol, contourne les meubles quand la salle donne un chemin', () => {
    const around: ConnectRoom = { ...room, avoid: (_from, to) => [[-1.69, 1.5], [1.49, 1.5], to] };
    expect(connectTube(cabinet, machine, 0.01, { kind: 'floor' }, false, around)).toEqual([[-1.69, 0.01, 0.29, 3], [-1.69, 0.01, 1.5, 3], [1.49, 0.01, 1.5, 3], [1.49, 0.01, 0.61, 3]]);
    // No passage: the « Z ».
    expect(connectTube(cabinet, machine, 0.01, { kind: 'floor' }, false, { ...room, avoid: () => undefined })).toHaveLength(4);
  });

  it('tuyau en hauteur : posé contre les deux flancs, à angle droit', () => {
    const points = connectTube(cabinet, machine, 0.03, { kind: 'height', height: 0.6 }, true, room) as number[][];
    expect(points[0]).toEqual([-1.67, 0.6, 0.27, 1]);
    // The machine is 80 cm high: the pipe stays at 60 cm and reaches its west side.
    expect(points.at(-1)).toEqual([1.47, 0.6, 0.63, 2]);
    for (const [from, to] of points.slice(1).map((point, index) => [points[index]!, point])) {
      // Every part is along one axis.
      expect([0, 1, 2].filter(axis => Math.abs(to![axis]! - from![axis]!) > 1e-9)).toHaveLength(1);
    }
  });

  it('plus haut que l’objet : le tuyau reste dans sa hauteur, et descend au milieu vers l’autre', () => {
    const points = connectTube(cabinet, machine, 0.03, { kind: 'height', height: 1.2 }, true, room) as number[][];
    expect(points[0]![1]).toBe(0.97);
    expect(points.at(-1)![1]).toBe(0.77);
    // A plate 2 cm thick: reached a radius over the floor, not inside it.
    const plate: ConnectBox = { position: [2, 0.01, 1], size: [0.6, 0.02, 0.6] };
    expect((connectTube(cabinet, plate, 0.03, { kind: 'height', height: 0.6 }, true, room) as number[][]).at(-1)![1]).toBe(0.03);
  });

  it('suspendu : du dessus de l’un au dessus de l’autre ; au plafond : monte, longe, redescend', () => {
    expect(connectTube(cabinet, machine, 0.012, { kind: 'top' }, false, room)).toEqual([[-2, 1.012, 0, 3], [2, 0.812, 1, 3]]);
    const ceiling = connectTube(cabinet, machine, 0.025, { kind: 'ceiling' }, true, room) as number[][];
    expect(ceiling[0]).toEqual([-2, 1.025, 0, 3]);
    expect(ceiling[1]).toEqual([-2, 2.775, 0, 4]);
    expect(ceiling.at(-1)).toEqual([2, 0.825, 1, 3]);
    expect(connectTube(cabinet, machine, 0.025, { kind: 'ceiling' }, true, { ground: () => 0, ceiling: () => undefined })).toMatch(/Pas de plafond/);
  });

  it('refuse deux objets collés, et donne au marquage deux ancres devant les flancs', () => {
    const touching: ConnectBox = { position: [-1.4, 0.5, 0], size: [0.6, 1, 0.6] };
    expect(connectTube(cabinet, touching, 0.03, { kind: 'floor' }, true, room)).toMatch(/se touchent/);
    expect(connectMarking(cabinet, machine, 0.1)).toEqual([[-1.6, 0.3], [1.4, 0.6]]);
  });

  it('le long des murs : va au mur, le suit, passe un coin au plus', () => {
    // A west wall (inner face x = −2.925) and a north wall (inner face z = −2.925).
    const walls: ConnectBox[] = [{ position: [-3, 1.4, 0], size: [0.15, 2.8, 6] }, { position: [0, 1.4, -3], size: [6, 2.8, 0.15] }];
    const withWalls: ConnectRoom = { ...room, walls };
    const westA: ConnectBox = { position: [-2.3, 0.5, 1], size: [0.6, 1, 0.6] };
    const westB: ConnectBox = { position: [-2.4, 0.5, -1.5], size: [0.6, 1, 0.6] };
    const north: ConnectBox = { position: [1, 0.5, -2.3], size: [0.6, 1, 0.6] };
    // Same wall: side, wall, along it, wall, side; laid against the wall (face 1).
    expect(connectTube(westA, westB, 0.03, { kind: 'walls', height: 0.6 }, true, withWalls)).toEqual([
      [-2.63, 0.6, 1, 2], [-2.895, 0.6, 1, 1], [-2.895, 0.6, -1.5, 1], [-2.73, 0.6, -1.5, 2],
    ]);
    // West then north wall: round the corner.
    const corner = connectTube(westA, north, 0.03, { kind: 'walls', height: 0.6 }, true, withWalls) as number[][];
    expect(corner).toContainEqual([-2.895, 0.6, -2.895, 1]);
    expect(corner.at(-1)).toEqual([1, 0.6, -2.63, 6]);
    for (let i = 1; i < corner.length; i++) expect([0, 1, 2].filter(axis => Math.abs(corner[i]![axis]! - corner[i - 1]![axis]!) > 1e-9)).toHaveLength(1);
    // A cabinet against the wall (2 cm off it): the pipe arrives on its side along the wall.
    const against: ConnectBox = { position: [-2.605, 0.5, -1.5], size: [0.6, 1, 0.6] };
    expect((connectTube(westA, against, 0.03, { kind: 'walls', height: 0.6 }, true, withWalls) as number[][]).at(-1)).toEqual([-2.895, 0.6, -1.17, 5]);
    // No wall in the room: said.
    expect(connectTube(westA, north, 0.03, { kind: 'walls', height: 0.6 }, true, room)).toMatch(/Pas de mur/);
  });

  it('chaque modèle donne un tracé valide entre les deux objets', () => {
    // The two objects along a south wall (inner face z = 1.5), for the rule « le long des murs ».
    const withWall: ConnectRoom = { ...room, walls: [{ position: [0, 1.4, 1.575], size: [6, 2.8, 0.15] }] };
    for (const preset of [...CABLE_PRESETS, ...PIPE_PRESETS]) {
      const rigid = preset.asset === 'pipe' || preset.settings.look !== 'bare';
      const points = connectTube(cabinet, machine, preset.settings.radius, preset.rule, rigid, withWall);
      expect(typeof points, preset.id).not.toBe('string');
      expect(tubeTooClose(points as never), preset.id).toBe(false);
      const schema = preset.asset === 'pipe' ? pipeSchema : cableSchema;
      expect(schema.safeParse({ id: 'essai', profile: preset.asset, ...preset.settings, points }).success, preset.id).toBe(true);
    }
    for (const preset of MARKING_PRESETS) {
      const { avoid, ...look } = preset.settings;
      expect(floorLineSchema.safeParse({ id: 'essai', profile: 'floor-line', ...look, avoid, points: connectMarking(cabinet, machine, 0.1) }).success, preset.id).toBe(true);
    }
    expect(presetOf('pipe', 'absent')).toBe(ROUTE_PRESETS.pipe[0]);
  });
});
