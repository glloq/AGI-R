import { describe, expect, it } from 'vitest';
import { createClosedRoom } from '../src/content/room-builder';
import { type Entity } from '../src/content/room';
import { roomSchema } from '../src/content/room-migrations';
import { createFormPiece, withFormChange } from '../src/content/forms';
import { bounds } from '../src/geometry/mesh';
import { buildPrimitive } from '../src/geometry/primitives';
import { PLATFORM_EDGES, PLATFORM_KINDS, PLATFORM_STYLES, platformColliders } from '../src/geometry/platform';
import { jumpLinks, mainTop } from '../src/runtime/jump-reach';
import { World } from '../src/runtime/world';

const shell = () => createClosedRoom('p', 'P', { width: 6, depth: 6, height: 2.6 });
const platform = (params: Record<string, number>, x = 0, z = 0) => {
  let entity = createFormPiece({ entities: [] }, 'platform', x, z);
  for (const [key, value] of Object.entries(params)) entity = withFormChange(entity, { param: [key, value] });
  return entity;
};
const triangles = (params: Record<string, number>) => buildPrimitive('platform', params).faces.reduce((sum, face) => sum + face.verts.length - 2, 0);

describe('plateforme paramétrique (lot P-0)', () => {
  it('toutes les formes, styles et bords : une forme légère, des boîtes de collision valides', () => {
    for (let kind = 0; kind < PLATFORM_KINDS.length; kind++) {
      for (let style = 0; style < PLATFORM_STYLES.length; style++) {
        for (let edge = 0; edge < PLATFORM_EDGES.length; edge++) {
          const params = { w: 2, d: 2, h: 0.45, kind, style, edge };
          expect(triangles(params), `${kind}/${style}/${edge}`).toBeLessThan(1200);
          const colliders = platformColliders(params);
          expect(colliders.length).toBeGreaterThan(0);
          expect(colliders.length).toBeLessThanOrEqual(12);
          for (const { min, max } of colliders) for (let k = 0; k < 3; k++) expect(min[k]).toBeLessThan(max[k]!);
          const entity = platform(params);
          expect(() => roomSchema.parse({ ...shell(), entities: [...shell().entities, entity] })).not.toThrow();
        }
      }
    }
  });

  it('la boîte suit les cotes ; la rambarde ajoute 50 cm au-dessus du plateau', () => {
    const plain = platform({ w: 1.2, d: 0.8, h: 0.3 });
    expect(plain.size).toEqual([1.2, 0.3, 0.8]);
    expect(plain.position[1]).toBeCloseTo(0.15, 6);
    const railed = platform({ w: 1.2, d: 0.8, h: 0.3, edge: 1 });
    expect(railed.size[1]).toBeCloseTo(0.8, 3);
    expect(railed.position[1]).toBeCloseTo(0.4, 3);
    // The jump aid measures from the deck, not from the railing.
    expect(mainTop(railed)!.y).toBeCloseTo(0.3, 3);
    const box = bounds(buildPrimitive('platform', { w: 1.2, d: 0.8, h: 0.3, kind: 1 }))!;
    expect(box.max[0] - box.min[0]).toBeCloseTo(1.2, 3);
  });

  it('joué : R-01 monte des marches de 12 cm en sautant, et la rambarde l’arrête', () => {
    const steps = platform({ w: 1, d: 1.5, h: 0.36, kind: 3 }, 0, 0);
    const world = new World(roomSchema.parse({ ...shell(), spawn: [0, 0, -1.6], entities: [...shell().entities, steps] }));
    world.placeRobot(0, -1.6, 0);
    let last = -Infinity;
    for (let i = 0; i < 300 && world.player[1] < 0.36 - 1e-6; i++) {
      // Stopped against the next step: a jump.
      const stalled = world.player[2] < last + 1e-4;
      last = world.player[2];
      if (i > 3 && stalled) world.apply({ type: 'jump' });
      world.step(0, 1, 1 / 30);
    }
    for (let i = 0; i < 20; i++) world.step(0, 0, 1 / 30);
    expect(world.player[1]).toBeCloseTo(0.36, 4);

    // A square deck 10 cm high with a railing: from the side, the rail stops R-01.
    const railed = platform({ w: 1.6, d: 1.6, h: 0.05, edge: 1 }, 0, 0);
    const blocked = new World(roomSchema.parse({ ...shell(), spawn: [-1.6, 0, 0], entities: [...shell().entities, railed] }));
    blocked.placeRobot(-1.6, 0, Math.PI / 2);
    for (let i = 0; i < 90; i++) blocked.step(1, 0, 1 / 30);
    expect(blocked.player[0]).toBeLessThan(-0.8);
    // From the open front (−z), it drives on.
    const open = new World(roomSchema.parse({ ...shell(), spawn: [0, 0, -1.6], entities: [...shell().entities, railed] }));
    open.placeRobot(0, -1.6, 0);
    for (let i = 0; i < 60; i++) open.step(0, 1, 1 / 30);
    expect(open.player[2]).toBeGreaterThan(-0.5);
    expect(open.player[1]).toBeCloseTo(0.05, 4);
  });

  it('l’aide au saut voit les plateaux d’une plateforme en L comme un seul objet', () => {
    const l = platform({ w: 1.2, d: 1.2, h: 0.3, kind: 2 }, 0, 0);
    const block = { id: 'b', label: 'b', position: [1.2, 0.15, 0], size: [0.4, 0.3, 0.4], color: '#888888', solid: true } as Entity;
    const links = jumpLinks(mainTop(block)!, [...shell().entities, l]);
    expect(links.filter(link => link.to === l.id)).toHaveLength(1);
  });
});
