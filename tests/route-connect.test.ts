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

  it('chaque modèle donne un tracé valide entre les deux objets', () => {
    for (const preset of [...CABLE_PRESETS, ...PIPE_PRESETS]) {
      const rigid = preset.asset === 'pipe' || preset.settings.look !== 'bare';
      const points = connectTube(cabinet, machine, preset.settings.radius, preset.rule, rigid, room);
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
