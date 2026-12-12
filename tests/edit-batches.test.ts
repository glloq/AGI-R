// Lot OP-12 (docs/61 § 18) : la structure de l'éditeur fusionnée par matériau, montrée par plages.
import { describe, expect, it } from 'vitest';
import * as T from 'three';
import { EditBatches } from '../src/rendering/edit-batches';

const material = new T.MeshStandardMaterial();
const other = new T.MeshStandardMaterial();
function item(id: string, x: number, paint = material) {
  const group = new T.Group();
  group.position.set(x, 0, 0);
  const box = new T.BoxGeometry(1, 1, 1);
  box.clearGroups();
  group.add(new T.Mesh(box, paint));
  new T.Scene().add(group);
  return { entity: { id }, object: group as T.Object3D };
}

describe('structure fusionnée de l’éditeur (OP-12)', () => {
  it('un dessin par matériau, placé en coordonnées du monde, montré par plages sans reconstruction', () => {
    const items = [item('a', 0), item('b', 5), item('c', 10, other)];
    const batches = new EditBatches(items);
    expect(batches.size).toBe(3);
    expect(batches.group.children).toHaveLength(2);
    const [first] = batches.group.children as T.Mesh[];
    // Baked where the objects stand: the second box is 5 m away.
    first!.geometry.computeBoundingBox();
    expect(first!.geometry.boundingBox!.max.x).toBeCloseTo(5.5, 5);
    batches.begin();
    for (const entry of items) batches.show(entry);
    expect(batches.end()).toBe(true);
    expect(batches.shown).toBe(3);
    expect(first!.geometry.drawRange.count).toBe(72);
    // Same frame again: nothing written.
    batches.begin();
    for (const entry of items) batches.show(entry);
    expect(batches.end()).toBe(false);
    // One box hidden (cut away, hidden, dragged): only its range leaves the index.
    batches.begin();
    batches.show(items[0]!);
    expect(batches.end()).toBe(true);
    expect(first!.geometry.drawRange.count).toBe(36);
    expect(batches.calls).toBe(1);
    expect([...(first!.geometry.index!.array as Uint32Array).subarray(0, 36)].every(index => index < 24)).toBe(true);
  });

  it('un objet au visuel remplacé ou à maillage spécial n’est plus tenu par le lot', () => {
    const plain = item('a', 0);
    const lit = item('b', 2);
    (lit.object.children[0] as T.Mesh).userData.agirIndicator = true;
    const batches = new EditBatches([plain, lit]);
    expect(batches.has(plain)).toBe(true);
    expect(batches.has(lit)).toBe(false);
    expect(batches.knows(lit)).toBe(true);
    const replaced = { ...plain, object: new T.Group() as T.Object3D };
    expect(batches.knows(replaced)).toBe(false);
    batches.dispose();
    expect(batches.group.parent).toBeNull();
  });
});
