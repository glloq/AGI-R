import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
// @ts-expect-error outil en JavaScript, sans types
import { shade } from '../tools/robot-beta/shade.mjs';

const json = (file: Buffer) => JSON.parse(file.subarray(20, 20 + file.readUInt32LE(12)).toString());
const bin = (file: Buffer) => file.subarray(28 + file.readUInt32LE(12));

describe('ombre peinte de R-01 (docs/257)', () => {
  const plain = readFileSync('tools/robot-beta/r01-beta.plain.glb');
  const shaded = readFileSync('public/robot/r01-beta.glb');

  it('ne change que les couleurs : mêmes pièces, mêmes sommets', () => {
    const { asset, ...rest } = json(shaded);
    const { asset: before, ...model } = json(plain);
    expect(rest).toEqual(model);
    expect(asset).toEqual({ ...before, extras: { ...before.extras, agirShaded: true } });
    const colours = new Set<number>();
    for (const mesh of model.meshes) for (const { attributes } of mesh.primitives) if (attributes.COLOR_0 !== undefined) colours.add(model.accessors[attributes.COLOR_0].bufferView);
    const [a, b] = [bin(plain), bin(shaded)];
    expect(b.length).toBe(a.length);
    let painted = 0;
    model.bufferViews.forEach((view: { byteOffset?: number; byteLength: number }, index: number) => {
      const from = view.byteOffset ?? 0, same = a.subarray(from, from + view.byteLength).equals(b.subarray(from, from + view.byteLength));
      if (!colours.has(index)) expect(same).toBe(true);
      else if (!same) painted++;
    });
    expect(painted).toBeGreaterThan(20);
  });

  it('refuse un modèle déjà ombré', () => {
    expect(() => shade(shaded)).toThrow();
  });
});
