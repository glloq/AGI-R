import { describe, expect, it } from 'vitest';
import type { Entity } from '../src/content/room';
import { DoorLight, type DoorLamp } from '../src/rendering/door-light';

const door = (more: object = {}) => ({ id: 'porte', label: 'Porte', model: 'door', color: '#456', position: [0, 1, 0], size: [0.9, 2, 0.08], solid: true, mechanism: { type: 'door', travel: [0.9, 0, 0] }, ...more }) as unknown as Entity;
/** A lamp 1.5 m in front (z > 0) or behind, with its own switch. */
const lamp = (z: number, room = 0) => ({ position: { x: 0, y: 2.4, z }, color: { r: 1, g: 0.8, b: 0.6 }, power: 3, level: 1, range: 6, room }) as { level: number } & DoorLamp;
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
    expect(sides()[0]).toBeGreaterThan(0.5);
    expect(sides()[1]).toBe(0);
  });

  it('s’éteint avec la lampe, quand la porte s’ouvre et en Éco', () => {
    const behind = lamp(-1.5), { light, sides } = setup([behind]);
    for (const [level, open, on] of [[0, 0, true], [1, 1, true], [1, 0, false]] as const) {
      behind.level = level;
      light.update(() => open, on);
      expect(sides()).toEqual([0, 0]);
    }
  });

  it('rien entre deux pièces éclairées pareil', () => {
    const { light, sides } = setup([lamp(-1.5), lamp(1.5)]);
    light.update(() => 0, true);
    expect(sides()).toEqual([0, 0]);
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
