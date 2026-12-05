import { expect, test } from 'vitest';
import { EditorPivot } from '../src/rendering/editor-pivot';

test('pivot de la caméra d’édition : même taille à l’écran, ligne et anneau seulement en hauteur', () => {
  const pivot = new EditorPivot();
  expect(pivot.group.visible).toBe(false);
  expect(pivot.place([1, 0.02, 2], 10, 0)).toBe(true);
  expect(pivot.group.visible).toBe(true);
  expect(pivot.group.position.toArray()).toEqual([1, 0.02, 2]);
  const [cross, stem, ring] = pivot.group.children as unknown as [{ scale: { x: number } }, { visible: boolean }, { visible: boolean }];
  expect(cross.scale.x).toBeCloseTo(0.2, 6);
  // On the ground: the cross alone.
  expect([stem.visible, ring.visible]).toEqual([false, false]);
  // Nothing changed: nothing to draw.
  expect(pivot.place([1, 0.02, 2], 10, 0)).toBe(false);
  // Twice as far: twice as large in the room, the same on the screen; raised: the line and the ring.
  expect(pivot.place([1, 1.2, 2], 20, 0)).toBe(true);
  expect(cross.scale.x).toBeCloseTo(0.4, 6);
  expect([stem.visible, ring.visible]).toEqual([true, true]);
  expect(pivot.place(undefined, 20, 0)).toBe(true);
  expect(pivot.group.visible).toBe(false);
  expect(pivot.place(undefined, 20, 0)).toBe(false);
  pivot.dispose();
});
