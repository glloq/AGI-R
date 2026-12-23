import { Texture, Vector4 } from 'three';
import { describe, expect, it } from 'vitest';
import { holdSharedUniforms, warmupKey } from '../src/rendering/play-warmup';
import { complexeRoom } from '../src/content/maps/complexe';

describe('« Tester » prepared at rest (docs/154)', () => {
  it('puts back the uniforms shared by the views, whether replaced or changed in place', () => {
    const map = new Texture();
    const lengths = new Float32Array([1, 2]);
    const box = new Vector4(1, 2, 3, 4);
    const uniforms = { map: { value: map as Texture | null }, on: { value: 1 }, rooms: { value: lengths }, box: { value: box }, dark: { value: new Float32Array(0) } };
    const restore = holdSharedUniforms(uniforms);
    uniforms.map.value = null;
    uniforms.on.value = 0;
    uniforms.rooms.value.set([9, 9]);
    uniforms.box.value.set(0, 0, 0, 0);
    uniforms.dark.value = new Float32Array([5]);
    restore();
    expect(uniforms.map.value).toBe(map);
    expect(uniforms.on.value).toBe(1);
    expect(uniforms.rooms.value).toBe(lengths);
    expect([...lengths]).toEqual([1, 2]);
    expect(box.toArray()).toEqual([1, 2, 3, 4]);
    expect(uniforms.dark.value).toHaveLength(0);
  });

  it('starts again for other lights or another profile, not for a moved object', () => {
    const room = complexeRoom();
    const key = warmupKey(room, 'normal');
    const at = (type: boolean) => room.entities.findIndex(entity => (entity.mechanism?.type === 'light') === type);
    const moved = (index: number) => ({ ...room, entities: room.entities.map((entity, i) => (i === index ? { ...entity, position: [9, 9, 9] as [number, number, number] } : entity)) });
    expect(warmupKey(moved(at(false)), 'normal')).toBe(key);
    expect(warmupKey(moved(at(true)), 'normal')).not.toBe(key);
    expect(warmupKey(room, 'eco')).not.toBe(key);
  });
});
