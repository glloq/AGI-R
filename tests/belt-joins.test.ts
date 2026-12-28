// Docs/223 (greg 2026-12-28, « raccorder les motifs entre les lignes droites et les virages ») : la
// bande continue d'une pièce à l'autre, sans saut du motif ni tambour au milieu.
import { describe, expect, it } from 'vitest';
import type * as T from 'three';
import { floorPlanEntities, singleRoomPlan } from '../src/content/floor-plan';
import { lineEntities, type ConveyorLine } from '../src/content/conveyor-line';
import { floorPlanSchema, type Entity } from '../src/content/room';
import { BeltVisual, joinBelts } from '../src/rendering/animation/belt';
import { beltJoins } from '../src/rendering/animation/belt-joins';

const belts = (entities: readonly Entity[]) => entities.filter(item => item.mechanism?.type === 'conveyor');
/** The belts of a scene, joined, their surfaces in world coordinates. */
function laid(entities: readonly Entity[]) {
  const items = belts(entities).map(entity => ({ entity, belt: new BeltVisual(entity as never) }));
  joinBelts(items);
  return items.map(({ entity, belt }) => {
    const [x, y, z] = entity.position;
    belt.update({ x, y, z }, 0, true);
    belt.mesh.updateMatrix();
    const geometry = belt.mesh.geometry.clone().applyMatrix4(belt.mesh.matrix);
    const [at, uv, up] = ['position', 'uv', 'normal'].map(name => geometry.getAttribute(name)) as [T.BufferAttribute, T.BufferAttribute, T.BufferAttribute];
    return Array.from({ length: at.count }, (_, i) => ({ id: entity.id, x: at.getX(i), y: at.getY(i), z: at.getZ(i), u: uv.getX(i), up: up.getY(i) })).filter(point => point.up > 0.5);
  });
}
/** Points of two pieces at the same place: how far their marks are from one another (repeats), and their heights (m). */
function seams(entities: readonly Entity[]) {
  const pieces = laid(entities);
  return pieces.flatMap((a, i) => pieces.slice(i + 1).flatMap(b => a.flatMap(p => b.filter(q => Math.hypot(p.x - q.x, p.z - q.z) < 0.012).map(q => ({
    pair: `${p.id} ${q.id}`, jump: Math.abs(p.u - q.u - Math.round(p.u - q.u)), step: Math.abs(p.y - q.y),
  })))));
}
const line = (extra: Partial<ConveyorLine> = {}): ConveyorLine => ({ id: 'l', points: [[-4, 0.4, -3], [-1, 0.4, -3], [-1, 0.4, 0], [2, 0.4, 0], [4.13, 0.9, 0], [5, 0.9, 0]], width: 0.7, curve: { radius: 0.83 }, ...extra });

describe('raccord des bandes', () => {
  for (const [name, extra] of [['chevrons', {}], ['flèches, relevé', { look: 'arrows', curve: { radius: 1, bank: 26 } }], ['nervures, à l’envers', { look: 'ribs', speed: -0.8 }], ['plaques', { look: 'slats' }]] as const) {
    it(`ligne : le motif passe les virages et la pente sans saut (${name})`, () => {
      const pieces = lineEntities(line(extra as Partial<ConveyorLine>));
      const found = seams(pieces);
      expect(new Set(found.map(seam => seam.pair)).size).toBe(pieces.length - 1);
      for (const seam of found) {
        expect(seam.jump, seam.pair).toBeLessThan(0.02);
        expect(seam.step, seam.pair).toBeLessThan(0.01);
      }
    });
  }

  for (const belt of [1.4, -1.4]) it(`conduit : droit, virage puis montée, ${belt > 0 ? 'aller' : 'retour'}`, () => {
    const plan = floorPlanSchema.parse({ ...singleRoomPlan(10, 8), ducts: [{ id: 'tapis', points: [[-4, -2], [1, -2], [1, 3]], levels: [0, 0, 0.8], incline: true, capped: [true, true], belt, beltCurve: {} }] });
    const found = seams(floorPlanEntities(plan));
    // First side, curve, the flat before the slope, the slope, the flat after it.
    expect(new Set(found.map(seam => seam.pair)).size).toBe(4);
    for (const seam of found) {
      expect(seam.jump, seam.pair).toBeLessThan(0.03);
      expect(seam.step, seam.pair).toBeLessThan(0.01);
    }
  });

  it('un tapis seul, d’un autre aspect ou de sens contraire ne se raccorde pas', () => {
    const [first, second] = lineEntities({ id: 'l', points: [[0, 0.4, 0], [2, 0.4, 0], [4, 0.8, 0]] }) as [Entity, Entity];
    expect(beltJoins([first] as never).size).toBe(0);
    expect(beltJoins([first, second] as never).size).toBe(2);
    for (const other of [{ look: 'ribs' }, { speed: -0.5 }]) expect(beltJoins([first, { ...second, mechanism: { ...second.mechanism, ...other } }] as never).size).toBe(0);
  });

  it('une pièce retirée rend son bout à la voisine ; en rond, chaque pièce est raccordée', () => {
    const [a, b] = lineEntities({ id: 'l', points: [[0, 0.4, 0], [2, 0.4, 0], [4, 0.8, 0]] }) as [Entity, Entity];
    const visual = new BeltVisual(a as never);
    const alone = visual.mesh.geometry.getAttribute('position').count;
    expect(joinBelts([{ entity: a, belt: visual }, { entity: b, belt: new BeltVisual(b as never) }])).toBe(true);
    expect(visual.mesh.geometry.getAttribute('position').count).toBeLessThan(alone);
    expect(joinBelts([{ entity: a, belt: visual }])).toBe(true);
    expect(visual.mesh.geometry.getAttribute('position').count).toBe(alone);
    expect(joinBelts([{ entity: a, belt: visual }])).toBe(false);
    const curve = (id: string, position: number[], centre: number[], speed: number) => ({ id, position, size: [1, 0.1, 1], mechanism: { type: 'conveyor', axis: 'x', speed, curve: { centre, inner: 0.4 } } });
    const ring = [curve('a', [0.5, 0, 0.5], [-1, -1], 1), curve('b', [-0.5, 0, 0.5], [1, -1], -1), curve('c', [-0.5, 0, -0.5], [1, 1], 1), curve('d', [0.5, 0, -0.5], [-1, 1], -1)];
    const joins = beltJoins(ring as never);
    expect(joins.size).toBe(4);
    expect([...joins.values()].every(join => join.on[0] && join.on[1])).toBe(true);
  });
});
