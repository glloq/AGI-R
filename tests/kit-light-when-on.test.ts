import { describe, expect, it } from 'vitest';
import { Group, Mesh } from 'three';
import { kitAssetIds, kitLightWhenOn } from '../src/content/asset-kit';
import { roomSchema, type Entity } from '../src/content/room';
import { KitLibrary } from '../src/rendering/kit/scene';
import fixture from './e2e/fixtures/veilleuse.json';

const burner = (mechanism?: Entity['mechanism']) => roomSchema.parse({
  ...fixture,
  entities: [...fixture.entities, { id: 'bec', label: 'Bec', position: [0.5, 0.09, 0.5], size: [0.1, 0.18, 0.1], color: '#6c7a83', solid: false, model: 'bunsen-burner', ...(mechanism ? { mechanism } : {}) }],
}).entities.find(entity => entity.id === 'bec')!;
const triangles = (group: Group) => {
  let count = 0;
  group.traverse(node => { if (node instanceof Mesh) count += node.geometry.getAttribute('position').count / 3; });
  return count;
};

describe('partie lumineuse visible seulement allumée (flamme)', () => {
  it('seul le bec Bunsen porte le drapeau', () => {
    expect(kitAssetIds.filter(kitLightWhenOn)).toEqual(['bunsen-burner']);
  });

  it('lampe : la flamme apparaît allumée et disparaît éteinte', () => {
    const kit = new KitLibrary();
    const made = kit.instantiate(burner({ type: 'lamp' }));
    const flame = (made.object as Group).children.find(child => child.userData.agirIndicator)!;
    expect(flame.visible).toBe(false);
    made.indicator!(true);
    expect(flame.visible).toBe(true);
    made.indicator!(false);
    expect(flame.visible).toBe(false);
    kit.dispose();
  });

  it('simple décor : pas de flamme, ni en instance ni dans les lots statiques', () => {
    const kit = new KitLibrary();
    const decor = kit.instantiate(burner()).object as Group;
    const lamp = kit.instantiate(burner({ type: 'lamp' })).object as Group;
    expect(decor.children.some(child => child.userData.agirIndicator)).toBe(false);
    expect(triangles(decor)).toBeLessThan(triangles(lamp));
    const merged = kit.buildStatic([burner()]);
    expect(merged.reduce((sum, mesh) => sum + mesh.geometry.getAttribute('position').count / 3, 0)).toBe(triangles(decor));
    kit.dispose();
  });
});
