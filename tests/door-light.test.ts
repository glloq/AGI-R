import { describe, expect, it } from 'vitest';
import type { Entity } from '../src/content/room';
import { DoorLight, seen, type DoorLamp } from '../src/rendering/door-light';

const door = (more: object = {}) => ({ id: 'porte', label: 'Porte', model: 'door', color: '#456', position: [0, 1, 0], size: [0.9, 2, 0.08], solid: true, mechanism: { type: 'door', travel: [0.9, 0, 0] }, ...more }) as unknown as Entity;
/** A lamp 1.5 m in front (z > 0) or behind, with its own switch. */
const lamp = (z: number, room = 0, candela = 40) => ({ position: { x: 0, y: 2.4, z }, color: { r: 1, g: 0.8, b: 0.6 }, candela, range: 6, room }) as { candela: number } & DoorLamp;
const setup = (lamps: readonly DoorLamp[], entity = door(), roomAt: (x: number, y: number, z: number) => number = () => 0) => {
  const light = new DoorLight([entity], lamps, roomAt);
  const colour = light.mesh.geometry.attributes.color!;
  /** Brightness of the line on the side z > 0 and on the other. */
  return { light, sides: () => light.mesh.visible ? [colour.getX(0), colour.getX(colour.count / 2)] : [0, 0] };
};

describe('filet de lumière sous les portes (GRAPHISME-13)', () => {
  it('brille du côté sombre quand la pièce derrière est éclairée', () => {
    const { light, sides } = setup([lamp(-1.5)]);
    light.update(() => 0, true);
    expect(sides()[0]).toBeGreaterThan(0.1);
    expect(sides()[1]).toBe(0);
  });

  it('s’éteint avec la lampe, quand la porte s’ouvre et en Éco', () => {
    const behind = lamp(-1.5), { light, sides } = setup([behind]);
    for (const [candela, open, on] of [[0, 0, true], [40, 1, true], [40, 0, false]] as const) {
      behind.candela = candela;
      light.update(() => open, on);
      expect(sides()).toEqual([0, 0]);
    }
  });

  it('rien entre deux pièces éclairées pareil', () => {
    const { light, sides } = setup([lamp(-1.5), lamp(1.5)]);
    light.update(() => 0, true);
    expect(sides()).toEqual([0, 0]);
  });

  it('suit la force de la lampe et ne dépasse jamais le sol d’en face (FILET-1)', () => {
    const line = (candela: number) => {
      const { light, sides } = setup([lamp(-1.5, 0, candela)]);
      light.update(() => 0, true);
      return sides()[0]!;
    };
    expect(line(5)).toBeGreaterThan(0);
    expect(line(5)).toBeLessThan(line(20) * 0.6);
    expect(line(20)).toBeLessThan(line(80) * 0.6);
    // The colours are linear: a floor sends back less than a third of a light of 1/π of its lamp.
    expect(line(20)).toBeLessThan(20 * 0.3 / Math.PI * 0.4);
  });

  it('compte l’ambiance : rien vers une pièce déjà claire, un filet depuis une pièce claire sans lampe', () => {
    const rooms = (_x: number, _y: number, z: number) => z < 0 ? 2 : 1;
    const clear = setup([lamp(-1.5, 2, 10)], door(), rooms);
    clear.light.update(() => 0, true, room => room === 1 ? 2 : 0);
    expect(clear.sides()).toEqual([0, 0]);
    const day = setup([], door(), rooms);
    day.light.update(() => 0, true, room => room === 2 ? 2 : 0);
    expect(day.sides()[0]).toBeGreaterThan(0);
    expect(day.sides()[1]).toBe(0);
  });

  it('un sol sans lumière reste noir, un sol très éclairé ne sature pas', () => {
    expect(seen([0, 0, 0])).toEqual([0, 0, 0]);
    expect(Math.max(...seen([500, 400, 300]))).toBeLessThan(0.95);
  });

  it('ne compte que les lampes de la pièce derrière la porte', () => {
    const { light, sides } = setup([lamp(-1.5, 3)], door(), (_x, _y, z) => z < 0 ? 2 : 1);
    light.update(() => 0, true);
    expect(sides()).toEqual([0, 0]);
  });

  it('laisse les trappes', () => {
    expect(setup([], door({ size: [0.9, 0.08, 0.9] })).light.count).toBe(0);
  });
});
