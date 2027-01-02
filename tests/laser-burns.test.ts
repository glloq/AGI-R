import { Scene } from 'three';
import { describe, expect, it } from 'vitest';
import type { LaserShot } from '../src/runtime/laser';
import { BURN, LaserShow, sideOf } from '../src/rendering/laser-show';

const wall = { position: [0, 1, -2], size: [4, 2, 0.2] };
const shot = (id: number, entity?: string): LaserShot => ({ id, segments: [], left: 8, ends: [{ at: [0.5, 1, -1.9], ...(entity ? { entity } : {}) }] });

describe('marque du laser (docs/257)', () => {
  it('trouve la face touchée d’une boîte, rien ailleurs', () => {
    expect(sideOf([0.5, 1, -1.9], wall)).toEqual({ axis: 2, way: 1 });
    expect(sideOf([0.5, 1, -2.1], wall)).toEqual({ axis: 2, way: -1 });
    expect(sideOf([0.5, 1, -1.5], wall)).toBeUndefined();
  });

  it('une marque par tir, sur ce qui ne bouge pas, qui s’efface', () => {
    const { burns } = new LaserShow(new Scene());
    const count = () => burns.mesh.geometry.drawRange.count / 6;
    burns.update([shot(1)], 1, () => wall);
    burns.update([shot(2, 'porte')], 1, () => undefined);
    expect(burns.mesh.visible).toBe(false);
    burns.update([shot(3, 'mur')], 2, () => wall);
    burns.update([shot(3, 'mur')], 2.1, () => wall);
    expect([burns.mesh.visible, count()]).toEqual([true, 1]);
    for (let id = 4; id < 40; id++) burns.update([shot(id, 'mur')], 3, () => wall);
    expect(count()).toBe(BURN.most);
    burns.update([], 3 + BURN.stays, () => wall);
    expect(burns.mesh.visible).toBe(false);
  });

  it('tout est dans la scène dès la création, caché, pour que le préchauffage le prépare', () => {
    const scene = new Scene();
    new LaserShow(scene);
    expect(scene.children.map(({ name, visible }) => [name, visible])).toEqual([['laser-shots', false], ['laser-burns', false], ['laser-hatch', false]]);
  });
});
