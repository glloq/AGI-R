import { describe, expect, it } from 'vitest';
import { joinPoint, onAxis, pipeJunctions } from '../src/content/tube-junctions';
import { TEE, tubesMesh } from '../src/rendering/tube-mesh';
import type { Pipe, Tube } from '../src/content/route-schema';

const pipe = (id: string, points: Pipe['points'], radius = 0.04): Pipe => ({ id, profile: 'pipe', color: 'red', radius, clamps: false, points });

describe('raccords de tuyaux en té (lot C4)', () => {
  const host = pipe('tuyau-1', [[0, 1, 0], [4, 1, 0]]);
  const branch = pipe('tuyau-2', [[2, 0.03, 2, 3], [2, 1, 2], [2, 1, 0]], 0.03);

  it('un bout posé sur l’axe d’un autre tuyau est un té ; un bout sur son extrémité n’en est pas un', () => {
    expect(joinPoint(host, [2, 1.03, 0])).toEqual({ at: [2, 1, 0], segment: 0 });
    expect(joinPoint(host, [2, 1.2, 0])).toBeUndefined();
    expect(joinPoint(host, [0.01, 1, 0])).toBeUndefined();
    expect(onAxis(host, 0, [1, 2, 0]).along).toEqual([1, 0, 0]);
    expect(pipeJunctions([host, branch])).toEqual([{ branch: 'tuyau-2', end: 1, host: 'tuyau-1', segment: 0, at: [2, 1, 0], along: [1, 0, 0] }]);
    // A cable never makes a tee.
    const cable = { ...branch, profile: 'cable', sag: 0, look: 'bare', color: 'black' } as Tube;
    expect(pipeJunctions([host, cable])).toEqual([]);
  });

  it('le té se dessine (manchon et deux fonds) à la place du fond du tuyau qui arrive', () => {
    const alone = tubesMesh([host]).triangles + tubesMesh([branch]).triangles;
    const joined = tubesMesh([host, branch]).triangles;
    // A pipe cap is a fan of 4 triangles (hexagon); the tee is a sleeve of 12 and two caps.
    expect(joined - alone).toBe(12 + 4 + 4 - 4);
    expect(TEE.radius).toBeGreaterThan(1);
  });
});
