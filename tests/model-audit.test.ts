import { describe, expect, it } from 'vitest';
import { Mesher } from '../src/rendering/kit/mesher';
import { audit, type Soup } from '../tools/model-audit/geometry';

type Vec3 = [number, number, number];
const grey: Vec3 = [0.5, 0.5, 0.5];
const red: Vec3 = [1, 0, 0];

/** One soup of boxes, each a solid primitive of 12 triangles. */
function boxes(...list: [center: Vec3, size: Vec3, color: Vec3][]): Soup {
  const mesher = new Mesher();
  const prims = list.map(([center, size, color], index) => {
    mesher.box(center, size, color);
    return { start: index * 12, end: index * 12 + 12, solid: true };
  });
  return { group: 0, part: 'body', positions: mesher.positions, colors: mesher.colors, prims };
}

describe('audit des modèles (tools/model-audit)', () => {
  it('garde un volume seul tel quel', () => {
    const result = audit([boxes([[0, 0, 0], [1, 1, 1], grey])]);
    expect(result.triangles).toBe(12);
    expect(result.kept).toBe(12);
    expect(result.conflicts).toEqual([]);
  });

  it('retire les faces en contact et celles enfermées dans un autre volume', () => {
    // A small box standing on a large one: its underside touches the top of the large box.
    const stacked = audit([boxes([[0, 0, 0], [2, 1, 2], grey], [[0, 1, 0], [1, 1, 1], red])]);
    expect(stacked.kept).toBe(22);
    expect(stacked.conflicts).toEqual([]);
    // A box entirely inside another one disappears.
    const nested = audit([boxes([[0, 0, 0], [2, 2, 2], grey], [[0, 0, 0], [1, 1, 1], red])]);
    expect(nested.kept).toBe(12);
    // A face covered by two neighbours together is hidden too (neither covers it alone).
    const straddling = audit([boxes([[-0.5, 0, 0], [1, 1, 1], grey], [[0.5, 0, 0], [1, 1, 1], grey], [[0, 1, 0], [1, 1, 1], red])]);
    expect(straddling.kept).toBe(36 - 4 - 2);
  });

  it('ne retire rien entre deux pièces mobiles distinctes', () => {
    const a = boxes([[0, 0, 0], [2, 2, 2], grey]);
    const b = { ...boxes([[0, 0, 0], [1, 1, 1], red]), group: 1 };
    expect(audit([a, b]).kept).toBe(24);
  });

  it('signale deux faces de couleurs différentes sur le même plan', () => {
    // A red inlay flush with the top of a grey slab: both top faces share a plane.
    const flush = audit([boxes([[0, 0, 0], [2, 1, 2], grey], [[0, 0.25, 0], [1, 0.5, 1], red])]);
    const visible = flush.conflicts.filter(conflict => conflict.visible);
    expect(visible).toHaveLength(1);
    expect(visible[0]!.kind).toBe('exact');
    expect(visible[0]!.area).toBeCloseTo(1, 6);
    expect(visible[0]!.solved).toBe(false);
    // The inlay keeps its top only; the slab keeps everything (its top is only partly covered).
    expect(flush.kept).toBe(12 + 2);
    // Same colour: no visible flicker.
    const plain = audit([boxes([[0, 0, 0], [2, 1, 2], grey], [[0, 0.25, 0], [1, 0.5, 1], grey])]);
    expect(plain.conflicts.filter(conflict => conflict.visible)).toEqual([]);
    // Two millimetres proud: no conflict at all.
    const proud = audit([boxes([[0, 0, 0], [2, 1, 2], grey], [[0, 0.251, 0], [1, 0.502, 1], red])]);
    expect(proud.conflicts).toEqual([]);
  });

  it('résout une superposition quand la face du dessous est entièrement recouverte', () => {
    // Two boxes with the same top face: the later one wins, the other top is removed.
    const twin = audit([boxes([[0, 0, 0], [1, 1, 1], grey], [[0, 0.25, 0], [1, 0.5, 1], red])]);
    const top = twin.conflicts.find(conflict => conflict.visible && conflict.area > 0.99);
    expect(top?.solved).toBe(true);
  });

  it('signale deux faces à moins d’un demi-millimètre', () => {
    const near = audit([boxes([[0, 0, 0], [2, 1, 2], grey], [[0, 0.2501, 0], [1, 0.5002, 1], red])]);
    expect(near.conflicts.some(conflict => conflict.kind === 'near' && conflict.visible)).toBe(true);
  });
});
