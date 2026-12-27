import { describe, expect, it } from 'vitest';
import { createClosedRoom } from '../src/content/room-builder';
import { type Entity } from '../src/content/room';
import { roomSchema } from '../src/content/room-migrations';
import { climb, descend, jumpLinks, jumpReach, linkLabel, topOf } from '../src/runtime/jump-reach';
import { robotDimensions } from '../src/runtime/robot';
import { JUMP_CHARGE, JUMP_HEIGHT, STEP_HEIGHT } from '../src/runtime/terrain';
import { World } from '../src/runtime/world';

const block = (id: string, position: Entity['position'], size: Entity['size']): Entity =>
  ({ id, label: id, position, size, color: '#888888', solid: true }) as Entity;

describe('aide au saut (lot P-1)', () => {
  it('classe la montée : à pied, saut simple, saut chargé, impossible', () => {
    expect(climb(STEP_HEIGHT, 0)).toBe('walk');
    expect(climb(0.12, 0)).toBe('hop');
    expect(climb(0.4, 0)).toBe('hop');
    expect(climb(0.48, 0)).toBe('charged');
    expect(climb(JUMP_CHARGE.max + STEP_HEIGHT + 0.01, 0)).toBe('none');
    expect(climb(0, 0.3)).toBe('walk');
    expect(climb(0, 0.32)).toBe('hop');
    expect(climb(0, 0.6)).toBe('hop');
    expect(climb(0, 0.7)).toBe('charged');
    expect(climb(0, 1)).toBe('none');
    // Higher means shorter: the same gap is no longer reachable 40 cm up.
    expect(climb(0.4, 0.6)).toBe('none');
    expect(jumpReach(JUMP_HEIGHT, 0.45)).toBe(-1);
    expect(descend(1, 0.2)).toBe(true);
    expect(descend(0.5, 2)).toBe(false);
  });

  it('liens : le sol sous une plateforme, les voisines proches, pas les murs ni ce qui est dessous', () => {
    const shell = createClosedRoom('p', 'P', { width: 6, depth: 6, height: 2.6 });
    const a = block('a', [0, 0.15, 0], [1, 0.3, 1]);
    const near = block('b', [1.2, 0.3, 0], [0.8, 0.6, 0.8]);
    const far = block('c', [0, 0.3, -2.8], [0.8, 0.6, 0.8]);
    const under = block('d', [0, 0.35, 0], [0.4, 0.1, 0.4]);
    const entities = [...shell.entities, a, near, far, under];
    const links = jumpLinks(topOf(a)!, entities, [0, 1, 5]);
    expect(links.map(link => link.to)).toEqual(['floor', 'b']);
    expect(links[0]!.from).toEqual([0, 0.3, 0.5]);
    expect(links[0]!.up).toBe('hop');
    expect(links[1]!.gap).toBeCloseTo(0.3, 6);
    expect(links[1]!.rise).toBeCloseTo(0.3, 6);
    expect(linkLabel(links[1]!)).toBe('↑ 30 cm · ↔ 30 cm · montée : saut simple');
    expect(linkLabel(links[0]!)).toBe('↓ 30 cm · montée : saut simple');
    expect(linkLabel({ ...links[1]!, up: climb(0.48, 0) })).toContain('montée : saut chargé');
  });

  // What the aid says possible is possible in the game: R-01 drives off the edge and jumps.
  const cases: [number, number, 0 | 1][] = [[0, 0.32, 0], [0.12, 0.2, 0], [0, 0.6, 0], [0.3, 0.3, 0], [0.4, 0.1, 0], [-0.3, 0.8, 1], [0, 0.7, 1], [0.45, 0.4, 1], [0.1, 0.2, 0]];
  for (const [rise, gap, power] of cases) {
    it(`au jeu : ${Math.round(rise * 100)} cm plus haut, ${Math.round(gap * 100)} cm d’écart, ${power ? 'saut chargé' : 'saut simple'}`, () => {
      const kind = rise >= 0 ? climb(rise, gap) : (descend(-rise, gap) ? 'charged' : 'none');
      expect(kind).toBe(power ? 'charged' : 'hop');
      const base = 0.5;
      const edge = 1;
      const shell = createClosedRoom('p', 'P', { width: 6, depth: 8, height: 3 });
      const source = block('source', [0, base / 2, 2], [1.2, base, 2]);
      const top = base + rise;
      const target = block('target', [0, top / 2, edge - gap - 0.5], [1.2, top, 1]);
      const world = new World(roomSchema.parse({ ...shell, spawn: [0, base, 2.6], entities: [...shell.entities, source, target] }));
      expect(world.player[1]).toBeCloseTo(base, 6);
      let jumped = false;
      let last = Infinity;
      for (let i = 0; i < 90; i++) {
        // At the edge, or stopped against the side of a higher target: it jumps.
        const stalled = world.player[2] > last - 1e-4;
        last = world.player[2];
        if (!jumped && (world.player[2] <= edge + 1e-6 || (i > 5 && stalled))) jumped = world.apply({ type: 'jump', power }) === true;
        world.drive(1, 0, 1 / 30);
        if (jumped && Math.abs(world.player[1] - top) < 1e-6 && world.player[2] < edge - gap - robotDimensions.radius) break;
      }
      expect(jumped).toBe(true);
      expect(world.player[1]).toBeCloseTo(top, 6);
    });
  }
});
