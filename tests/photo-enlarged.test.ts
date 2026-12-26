import { expect, it } from 'vitest';
import { movePhoto, WHOLE, zoomPhoto } from '../src/apps/photo-enlarged';

it('la photo agrandie se zoome autour du doigt et couvre toujours son cadre (docs/198)', () => {
  const near = zoomPhoto(WHOLE, 2, 0.25, 0.5);
  expect(near).toEqual({ scale: 2, x: -0.25, y: -0.5 });
  // The point under the finger has not moved.
  expect((0.25 - near.x) / near.scale).toBeCloseTo(0.25);
  expect(movePhoto(near, 5, -5)).toEqual({ scale: 2, x: 0, y: -1 });
  expect(movePhoto(WHOLE, 0.3, -0.3)).toMatchObject({ scale: 1 });
  expect(zoomPhoto(near, 0.01).scale).toBe(1);
  expect(zoomPhoto(near, 0.01).x).toBeCloseTo(0);
  expect(zoomPhoto(WHOLE, 100).scale).toBe(6);
});
