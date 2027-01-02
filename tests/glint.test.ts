import { BoxGeometry, Group, Mesh, MeshStandardMaterial } from 'three';
import { describe, expect, it } from 'vitest';
import { GLINT, Glint, glintAt } from '../src/rendering/glint';
import { OUTLINE_HULL, Outlines } from '../src/rendering/outline';

const setup = () => {
  const outlines = new Outlines(), glint = new Glint(outlines);
  const thing = () => {
    const object = new Group();
    object.add(new Mesh(new BoxGeometry(), new MeshStandardMaterial()));
    outlines.add(object, 'chose');
    return object;
  };
  const objects: Record<string, Group> = { bouton: thing(), levier: thing() };
  const gold = (id: string) => {
    let worn = false;
    objects[id]!.traverse(node => { if (node.userData[OUTLINE_HULL]) worn = (node as Mesh).material === outlines.flash; });
    return worn;
  };
  return { glint, gold, at: (seconds: number, target?: string, on = true) => glint.update(seconds, target, id => objects[id], on) };
};

describe('éclat des objets utiles (GRAPHISME-12)', () => {
  it('brille une fois à l’approche, puis reprend son trait', () => {
    const { glint, gold, at } = setup();
    at(1, 'bouton');
    at(1.1, 'bouton');
    expect(gold('bouton')).toBe(true);
    expect(glint.shining).toBe(true);
    at(1 + GLINT + 0.05, 'bouton');
    expect(gold('bouton')).toBe(false);
    expect(glint.shining).toBe(false);
  });

  it('ne clignote pas quand R-01 passe et repasse', () => {
    const { glint, at } = setup();
    at(1, 'bouton'); at(3); at(4, 'bouton');
    expect(glint.shining).toBe(false);
    at(20); at(21, 'bouton');
    expect(glint.shining).toBe(true);
  });

  it('un seul à la fois, rien quand l’effet est coupé', () => {
    const { glint, gold, at } = setup();
    at(1, 'bouton'); at(1.2, 'levier');
    expect([gold('bouton'), gold('levier')]).toEqual([false, true]);
    at(1.3, 'levier', false);
    expect(glint.shining).toBe(false);
    at(30, 'bouton', false);
    expect(glint.shining).toBe(false);
  });

  it('prête un trait à une boîte qui n’en a pas, et le reprend', () => {
    const outlines = new Outlines(), glint = new Glint(outlines), box = new Group();
    box.add(new Mesh(new BoxGeometry(), new MeshStandardMaterial()));
    const hulls = () => { let count = 0; box.traverse(node => { if (node.userData[OUTLINE_HULL]) count++; }); return count; };
    glint.update(1, 'boite', () => box, true);
    expect([glint.shining, hulls(), outlines.hulls]).toEqual([true, 1, 1]);
    glint.update(3, 'boite', () => box, true);
    expect([glint.shining, hulls(), outlines.hulls]).toEqual([false, 0, 0]);
  });

  it('monte vite et redescend doucement', () => {
    expect(glintAt(0.1)).toBeCloseTo(1);
    expect(glintAt(0.4)).toBeLessThan(0.6);
    expect(glintAt(GLINT)).toBe(0);
  });
});
