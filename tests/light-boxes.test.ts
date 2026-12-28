import { describe, expect, it } from 'vitest';
import { BOX_EDGES, boxCorners, framing, hull } from '../src/apps/automation-editor/light-boxes';

describe('the boxes drawn round the objects of a sentence', () => {
  const box = { position: [1, 2, 3], size: [2, 4, 6] };
  it('has eight corners and twelve edges along the axes', () => {
    const corners = boxCorners(box);
    expect(corners).toContainEqual([0, 0, 0]);
    expect(corners).toContainEqual([2, 4, 6]);
    expect(BOX_EDGES).toHaveLength(12);
    for (const [a, b] of BOX_EDGES) expect([0, 1, 2].filter(axis => corners[a]![axis] !== corners[b]![axis])).toHaveLength(1);
  });
  it('goes round the points and leaves the inner ones out', () => {
    expect(hull([[0, 0], [2, 0], [1, 1], [2, 2], [0, 2]])).toHaveLength(4);
  });
  it('turns round the middle of all the boxes, never too close nor beyond the editor', () => {
    const far = framing([box, { position: [11, 2, 3], size: [2, 4, 6] }], 60);
    expect(far.focus).toEqual([6, 2, 3]);
    expect(far.distance).toBeGreaterThan(framing([box], 60).distance);
    expect(framing([{ position: [0, 0, 0], size: [0.1, 0.1, 0.1] }], 60).distance).toBe(1.6);
    expect(framing([{ position: [0, 0, 0], size: [900, 1, 900] }], 60).distance).toBe(60);
  });
});
