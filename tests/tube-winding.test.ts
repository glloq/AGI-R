import { describe, expect, it } from 'vitest';
import { barrierSchema, cableSchema, glowSchema, pipeSchema, type Cable, type Pipe } from '../src/content/route-schema';
import { glowMesh, tubesMesh } from '../src/rendering/tube-mesh';

const cable = (input: Partial<Cable> & Pick<Cable, 'points'>): Cable => cableSchema.parse({ id: 'cable', profile: 'cable', ...input });
const pipe = (input: Partial<Pipe> & Pick<Pipe, 'points'>): Pipe => pipeSchema.parse({ id: 'tuyau', profile: 'pipe', ...input });

/**
 * Triangles of a tube mesh whose winding faces away from their vertex normals: with the default
 * front-side material, those are culled from outside and the tube is seen from inside (greg, PR 17).
 */
function inverted(mesh: ReturnType<typeof tubesMesh>) {
  const p = mesh.positions;
  const n = mesh.normals;
  let wrong = 0;
  for (let t = 0; t < mesh.indices.length; t += 3) {
    const [a, b, c] = [mesh.indices[t]!, mesh.indices[t + 1]!, mesh.indices[t + 2]!];
    const e1 = [p[b * 3]! - p[a * 3]!, p[b * 3 + 1]! - p[a * 3 + 1]!, p[b * 3 + 2]! - p[a * 3 + 2]!];
    const e2 = [p[c * 3]! - p[a * 3]!, p[c * 3 + 1]! - p[a * 3 + 1]!, p[c * 3 + 2]! - p[a * 3 + 2]!];
    const face = [e1[1]! * e2[2]! - e1[2]! * e2[1]!, e1[2]! * e2[0]! - e1[0]! * e2[2]!, e1[0]! * e2[1]! - e1[1]! * e2[0]!];
    const normal = [0, 1, 2].map(k => n[a * 3 + k]! + n[b * 3 + k]! + n[c * 3 + k]!);
    const area = Math.hypot(face[0]!, face[1]!, face[2]!);
    if (area < 1e-12) continue;
    if (face[0]! * normal[0]! + face[1]! * normal[1]! + face[2]! * normal[2]! < 0) wrong++;
  }
  return wrong;
}

describe('orientation des faces des câbles et tuyaux', () => {
  const air = [[0, 1, 0], [1, 1.2, 0], [1, 2, 0.5], [1.5, 2, 1]] as const;
  const wall = [[0, 1, 0, 5], [1, 1, 0, 5], [1, 2, 0, 5]] as const;
  it.each([
    ['tuyau en l’air', pipe({ points: air.map(p => [...p]) as Pipe['points'] })],
    ['tuyau au mur', pipe({ points: wall.map(p => [...p]) as Pipe['points'] })],
    ['tuyau à colliers', pipe({ points: wall.map(p => [...p]) as Pipe['points'], clamps: true })],
    ['câble en l’air', cable({ points: air.map(p => [...p]) as Cable['points'] })],
    ['câble au mur', cable({ points: wall.map(p => [...p]) as Cable['points'] })],
    ['gaine', cable({ points: air.map(p => [...p]) as Cable['points'], look: 'conduit' })],
    ['canalisation', cable({ points: wall.map(p => [...p]) as Cable['points'], look: 'busbar' })],
    ['rambarde', barrierSchema.parse({ id: 'b', profile: 'barrier', points: [[0, 0, 0, 3], [2, 0, 0, 3], [2, 0, 1.5, 3]] })],
    ['muret', barrierSchema.parse({ id: 'b', profile: 'barrier', kind: 'low-wall', height: 1, radius: 0.05, points: [[0, 0, 0, 3], [2, 0, 0, 3], [3, 0, 1, 3]] })],
    ['plinthe', barrierSchema.parse({ id: 'b', profile: 'barrier', kind: 'plinth', height: 0.08, radius: 0.008, points: [[0, 0, 0, 5], [2, 0, 0, 5]] })],
    ['cordon', barrierSchema.parse({ id: 'b', profile: 'barrier', kind: 'cord', points: [[0, 0, 0, 3], [1.5, 0, 0, 3]] })],
    ['main courante', barrierSchema.parse({ id: 'b', profile: 'barrier', kind: 'handrail', points: [[0, 0.9, 0, 5], [3, 0.9, 0, 5]] })],
    ['bandeau LED', glowSchema.parse({ id: 'g', profile: 'glow', kind: 'strip', points: [[0, 2, 0, 5], [2, 2, 0, 5]] })],
  ])('%s : toutes les faces regardent vers l’extérieur', (_, tube) => {
    const mesh = tube.profile === 'glow' ? glowMesh([tube]) : tubesMesh([tube]);
    expect(mesh.triangles).toBeGreaterThan(0);
    expect(inverted(mesh)).toBe(0);
  });
});
