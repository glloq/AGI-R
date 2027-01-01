import { describe, expect, it } from 'vitest';
import { BoxGeometry, Group, Mesh, MeshBasicMaterial, Raycaster, Vector3 } from 'three';
import { RoomLightMask, viewTops } from '../src/rendering/room-mask';
import { fullSlabs, slabHides } from '../src/rendering/wall-shade';
import { escalierDroitRoom } from './fixtures/maps/escalier-droit';

const room = escalierDroitRoom();
const plan = room.floorPlan!;

describe('l’étage du dessus, vu d’en bas par la trémie (ETAGE-VU-1)', () => {
  it('le dessin n’est plus coupé sous l’étage quand un escalier droit y monte', () => {
    const cutAt = (floorPlan: typeof plan) => {
      const mask = new RoomLightMask(floorPlan, []);
      const cut = mask.cutAbove(0, 0.9, 3.6);
      mask.dispose();
      return cut;
    };
    expect(cutAt(plan)).toBeUndefined();
    // Without stairs, the storey above stays cut away.
    expect(cutAt({ ...plan, stairs: [] })).toBeCloseTo(2.755, 3);
  });

  it('une trémie, une trappe ou un ascenseur ouvert aussi ; une cage murée, non', () => {
    const bare = { ...plan, doors: [], stairs: [] };
    const hole = { id: 'trou', storey: 1, x: 3, z: 3, width: 1, depth: 1 };
    expect(viewTops(bare)).toEqual([0, 0, 1, 1]);
    expect(viewTops({ ...bare, wells: [hole] })).toEqual([1, 0, 1, 1]);
    expect(viewTops({ ...bare, hatches: [hole] })).toEqual([1, 0, 1, 1]);
    expect(viewTops({ ...bare, lifts: [hole] })).toEqual([1, 0, 1, 1]);
    expect(viewTops({ ...bare, lifts: [{ ...hole, core: 'cage' }] })).toEqual([0, 0, 1, 1]);
    expect(viewTops({ ...bare, stairs: plan.stairs.map(item => ({ ...item, steps: 'spiral' as const })) })).toEqual([0, 0, 1, 1]);
    // Through the passage, from the room beside it.
    expect(viewTops(plan)).toEqual([1, 1, 1, 1]);
  });

  it('deux escaliers l’un au-dessus de l’autre : la vue va jusqu’en haut', () => {
    const third = { ...plan.rooms[2]!, id: 'toit', storey: 2 };
    const tall = { ...plan, doors: [], storeys: [...plan.storeys!, { label: 'Étage 2' }], rooms: [...plan.rooms, third], stairs: [...plan.stairs, { ...plan.stairs[0]!, id: 'haut', storey: 1 }] };
    expect(viewTops(tall)).toEqual([2, 0, 2, 1, 2]);
  });

  it('les sols ne cachent jamais ce qu’un rayon peut atteindre, d’en bas comme d’en haut', () => {
    const slabs = fullSlabs(room.entities);
    // The floor of the ground storey, its ceiling, the floor upstairs, the ceiling upstairs.
    expect(slabs).toHaveLength(4);
    expect(slabs.map(slab => slab.holes.length)).toEqual([0, 1, 1, 0]);
    const group = new Group();
    for (const { structure, shape, position, size } of room.entities) if ((structure === 'floor' || structure === 'ceiling') && !shape) {
      const mesh = new Mesh(new BoxGeometry(...size), new MeshBasicMaterial());
      mesh.position.set(...position);
      group.add(mesh);
    }
    group.updateMatrixWorld(true);
    let seed = 11;
    const next = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    const ray = new Raycaster();
    let hidden = 0;
    for (let k = 0; k < 4000; k++) {
      const up = k % 2;
      const eye = [0.3 + next() * 13.4, (up ? 2.9 : 0.2) + next() * 2.2, 0.3 + next() * 5.4];
      const centre = [0.5 + next() * 13, (up ? 0.6 : 3.4) + next() * 1.4, 0.5 + next() * 5];
      const half = [0.05 + next() * 0.4, 0.05 + next() * 0.5, 0.05 + next() * 0.4];
      if (!slabs.some(slab => slabHides(slab, eye, centre.map((value, axis) => value - eye[axis]!), half, 0.01))) continue;
      hidden++;
      const from = new Vector3(...eye as [number, number, number]);
      for (let point = 0; point < 4; point++) {
        const to = new Vector3(...centre.map((value, axis) => value + (next() < 0.5 ? -1 : 1) * half[axis]!) as [number, number, number]);
        ray.set(from, to.clone().sub(from).normalize());
        ray.far = from.distanceTo(to);
        expect(ray.intersectObject(group, true).length, `${eye} → ${to.toArray()}`).toBeGreaterThan(0);
      }
    }
    expect(hidden).toBeGreaterThan(1500);
    // Right over the first steps, the landing is in sight.
    expect(slabs.some(slab => slabHides(slab, [3, 0.5, 2], [0, 3, 0], [0.1, 0.1, 0.1], 0.01))).toBe(false);
  });
});
