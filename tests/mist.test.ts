import { PerspectiveCamera, ShaderChunk, ShaderLib } from 'three';
import { describe, expect, it } from 'vitest';
import { Mist, MIST_BOXES, mistBoxes, mistOf } from '../src/rendering/mist';
import { installVivid } from '../src/rendering/vivid';
import type { FloorPlan } from '../src/content/room';

const room = (id: string, x: number, rest: object = {}) => ({ id, label: id, x, z: 0, width: 4, depth: 3, ...rest });
const plan = (...rooms: object[]) => ({ height: 2.6, rooms }) as unknown as FloorPlan;
/** An eye there, looking towards −z turned by `turn`. */
const eye = (x: number, turn = 0) => {
  const camera = new PerspectiveCamera();
  camera.position.set(x, 1, 1);
  camera.rotation.y = turn;
  camera.updateMatrixWorld();
  return camera;
};
const boxes = () => (ShaderLib.standard.uniforms.agiMist as { value: { x: number; y: number; z: number; w: number }[] }).value;

describe('brume des pièces (docs/257)', () => {
  it('rien sans réglage : le niveau ne paie rien', () => {
    expect(mistOf(plan(room('a', 0)), [], 1.2)).toBeUndefined();
    expect(mistOf(undefined, [], 1.2)).toBeUndefined();
  });

  it('remplit sa pièce seulement, parties comprises, à sa hauteur', () => {
    const found = mistBoxes(plan(room('a', 0), room('b', 4, { mist: 0.5, parts: [{ x: 8, z: 0, width: 1, depth: 1 }], raise: 0.2, height: 3 })));
    expect(found.map(({ room: index, low, high }) => [index, low, high])).toEqual([[2, [4, 0.2, 0], [8, 3, 3]], [2, [8, 0.2, 0], [9, 3, 1]]]);
  });

  it('suit les lampes de la pièce : presque noire quand elles s’éteignent', () => {
    const lamp = { position: { x: 1, y: 2, z: 1 }, color: { r: 1, g: 1, b: 1 }, power: 1, level: 1, range: 5, room: 1 };
    const mist = new Mist(mistBoxes(plan(room('a', 0, { mist: 1, light: 'dark' }))), [lamp], 1);
    mist.update(eye(1));
    const lit = boxes()[2]!.x;
    expect(lit).toBeGreaterThan(0.2);
    lamp.level = 0;
    mist.update(eye(1));
    expect(boxes()[2]!.x).toBe(0);
  });

  it('compte les pièces les plus proches de l’œil, la sienne d’abord', () => {
    const many = Array.from({ length: 9 }, (_, k) => room(`r${k}`, k * 4, { mist: 0.3 }));
    const mist = mistOf(plan(...many), [], 1.2)!;
    // In r4, towards +x: its own, then the ones ahead, none of those behind.
    mist.update(eye(18, -Math.PI / 2));
    expect([0, 3, 6, 9].map(k => boxes()[k]!.x)).toEqual([-2, 2, 6, 10]);
    expect(boxes().filter((value, k) => k % 3 === 0 && value.w > 0)).toHaveLength(MIST_BOXES);
    mistOf(plan(many[0]!), [], 1.2)!.update(eye(1));
    expect(boxes().filter((value, k) => k % 3 === 0 && value.w > 0)).toHaveLength(1);
  });

  it('les couleurs plus franches ne touchent que les matières éclairées, une seule fois', () => {
    installVivid();
    installVivid();
    expect(ShaderChunk.colorspace_fragment.match(/vec3 agiGrey/g)).toHaveLength(1);
    expect(ShaderChunk.colorspace_fragment).toContain('defined( STANDARD ) || defined( LAMBERT )');
  });
});
