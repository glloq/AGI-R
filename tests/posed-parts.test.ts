import { Matrix4, Vector3, type BufferAttribute } from 'three';
import { describe, expect, it } from 'vitest';
import { Mesher } from '../src/rendering/kit/mesher';
import { PosedParts } from '../src/rendering/kit/posed';
import { outlineNormals } from '../src/rendering/outline';

// The parts of robots and machines (docs/133, docs/161): put in place by the processor at each picture.
const part = (x: number) => {
  const m = new Mesher();
  m.box([x, 0.2, 0], [0.4, 0.3, 0.2], [1, 1, 1]);
  return m;
};
const made = () => {
  const parts = [part(0), part(0.5), part(-0.5)];
  const frames = parts.map((_, k) => new Matrix4().makeTranslation(k, 0, 0));
  const posed = new PosedParts(parts, frames, 1);
  posed.geometry.setAttribute('agiOutline', outlineNormals(posed.geometry));
  posed.settle();
  return { parts, frames, posed, at: (name: string) => posed.geometry.getAttribute(name) as BufferAttribute };
};

describe('pièces mobiles posées par le processeur', () => {
  it('chaque sommet, sa normale et son contour suivent leur pièce', () => {
    const { parts, frames, posed, at } = made();
    frames[1]!.makeRotationY(0.7).scale(new Vector3(1, 2, 0.5)).setPosition(1, 2, 3);
    posed.draw();
    const first = parts[0]!.positions.length / 3;
    const point = new Vector3();
    for (let i = 0; i < parts[1]!.positions.length / 3; i++) {
      point.fromArray(parts[1]!.positions, i * 3).applyMatrix4(frames[1]!);
      expect(point.distanceTo(new Vector3().fromBufferAttribute(at('position'), first + i))).toBeLessThan(1e-5);
      point.fromArray(parts[1]!.normals, i * 3).transformDirection(frames[1]!);
      expect(point.distanceTo(new Vector3().fromBufferAttribute(at('normal'), first + i))).toBeLessThan(1e-5);
      expect(new Vector3().fromArray(at('agiOutline').array, (first + i) * 3).length() / 127).toBeCloseTo(1, 1);
    }
  });

  it('n’écrit et n’envoie que les pièces qui ont bougé, une seule fois par image dessinée', () => {
    const { parts, frames, posed, at } = made();
    posed.draw();
    const names = ['position', 'normal', 'agiOutline'];
    for (const name of names) at(name).clearUpdateRanges();
    const before = at('position').version;
    posed.draw();
    expect(at('position').version).toBe(before);
    const [start, count] = [parts[0]!.positions.length, parts[1]!.positions.length];
    for (let k = 1; k < 4; k++) { frames[1]!.makeRotationX(k); posed.draw(); }
    for (const name of names) expect(at(name).updateRanges).toEqual([{ start, count }]);
  });
});
