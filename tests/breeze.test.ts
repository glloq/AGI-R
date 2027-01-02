import { Group, PerspectiveCamera } from 'three';
import { describe, expect, it } from 'vitest';
import { BREEZE_REACH, swayings } from '../src/content/breeze';
import type { Entity } from '../src/content/room';
import { Breeze, MOST } from '../src/rendering/breeze';

const thing = (id: string, model: string | undefined, position: [number, number, number], more: object = {}) => ({
  id, label: id, ...(model ? { model } : {}), color: '#88aa77', position, size: [0.4, 0.8, 0.2], ...more,
}) as unknown as Entity;
const grille = (more: object = {}) => thing('grille', 'wall-ac', [0, 2, 0], more);
const plant = (id: string, x: number, z: number) => thing(id, 'plant', [x, 1.2, z]);
const camera = (x: number, z: number) => {
  const eye = new PerspectiveCamera(60, 1, 0.1, 50);
  eye.position.set(x, 1.5, z);
  eye.updateMatrixWorld();
  return eye;
};
const posed = (entity: Entity) => {
  const object = new Group();
  object.position.set(...entity.position);
  object.userData.agiRest = object.quaternion.clone();
  return { entity, object };
};

describe('air des grilles (GRAPHISME-10)', () => {
  it('fait bouger ce qui est léger et devant, pas derrière, ni trop loin, ni ce qui est lourd', () => {
    const moved = swayings([grille(), plant('devant', 0, 1), plant('derriere', 0, -1), plant('loin', 0, BREEZE_REACH + 0.5), thing('table', 'desk', [0, 1, 1])]);
    expect([...moved.keys()]).toEqual(['devant']);
    expect(moved.get('devant')!.from[1]).toBeCloseTo(-1);
  });

  it('ne souffle pas quand l’auteur le coupe', () => {
    expect(swayings([grille({ breeze: 'off' }), plant('a', 0, 1)]).size).toBe(0);
  });

  it('ne prend que le décor libre, et un nombre borné d’objets', () => {
    const many = Array.from({ length: 20 }, (_, k) => plant(`p${k}`, 0, 0.5 + k * 0.1));
    expect(new Breeze([grille(), ...many], () => true).moved.size).toBe(MOST);
    expect(new Breeze([grille(), ...many], () => false).moved.size).toBe(0);
  });

  it('penche la plante du côté opposé à la grille, le pied en place, et la remet droite au repos', () => {
    const item = posed(plant('a', 0, 1));
    const breeze = new Breeze([grille(), item.entity], entity => entity.id === 'a');
    breeze.update(3, camera(0, 5), [item], true);
    expect(breeze.inSight).toBe(true);
    const head = item.object.localToWorld(item.object.position.clone().set(0, 0.4, 0)), foot = item.object.localToWorld(item.object.position.clone().set(0, -0.4, 0));
    expect(head.z).toBeGreaterThan(1);
    expect(foot.z).toBeCloseTo(1);
    expect(foot.y).toBeCloseTo(0.8);
    breeze.update(3, camera(0, 5), [item], false);
    expect(breeze.inSight).toBe(false);
    expect(item.object.position.toArray()).toEqual([0, 1.2, 1]);
    expect(item.object.quaternion.w).toBe(1);
  });

  it('laisse la pièce au repos quand rien n’est à l’image', () => {
    const item = posed(plant('a', 0, 1));
    const breeze = new Breeze([grille(), item.entity], () => true);
    breeze.update(3, camera(0, -3), [item], true);
    expect(breeze.inSight).toBe(false);
    expect(item.object.quaternion.w).toBe(1);
  });

  it('n’a des rubans que si l’auteur les met', () => {
    expect(new Breeze([grille()], () => true).mesh).toBeUndefined();
    const breeze = new Breeze([grille({ breeze: 'ribbons' })], () => true), mesh = breeze.mesh!;
    const before = [...mesh.geometry.attributes.position!.array];
    breeze.update(3, camera(0, 5), [], true);
    expect([...mesh.geometry.attributes.position!.array]).not.toEqual(before);
    expect(mesh.geometry.index!.count / 3).toBe(60);
  });
});
