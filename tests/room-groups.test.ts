import { describe, expect, it } from 'vitest';
import { floorPlanRoom, officeFloorPlan } from '../src/content/floor-plan';
import { createPiece } from '../src/content/pieces';
import { createClosedRoom } from '../src/content/room-builder';
import { roomSchema } from '../src/content/room-migrations';
import { Zia } from '../src/runtime/zia';
import { heldWhereTheyStand, planRoomGroups } from '../src/content/room-groups';

describe('arborescence par pièces', () => {
  const base = floorPlanRoom(officeFloorPlan(), 'etage', 'Étage');
  const crate = createPiece(base, 'kit:cargo-crate', -6, -3);
  const lamp = { ...createPiece(base, 'ceiling-light', 2, 3), parent: 'plan-ceiling-pause' };
  const room = roomSchema.parse({ ...base, entities: [...base.entities, crate, lamp] });
  const result = planRoomGroups(room)!;
  const group = (id: string) => result.groups.find(item => item.id === id)!;

  it('une pièce regroupe son sol, son plafond, ses murs propres et ce qui est dedans', () => {
    const office = group('bureau-1');
    expect(office.label).toBe('Bureau 1');
    expect(office.members).toEqual(expect.arrayContaining(['plan-floor-bureau-1', 'plan-ceiling-bureau-1', crate.id]));
    // Its outside walls belong to it; the wall it shares with office 2 does not.
    expect(office.members.some(id => room.entities.find(entity => entity.id === id)?.structure === 'wall')).toBe(true);
    const shared = room.entities.find(entity => entity.label === 'Mur · Bureau 1 / Bureau 2')!;
    expect(office.members).not.toContain(shared.id);
    expect(result.shared).toContain(shared.id);
  });

  it('le contenu suit son support (lampe au plafond de la salle de pause)', () => {
    expect(group('pause').members).toContain(lamp.id);
    expect(group('bureau-1').members).not.toContain(lamp.id);
  });

  it('chaque élément est dans une seule pièce, et les linteaux entre deux pièces sont partagés', () => {
    const all = result.groups.flatMap(item => item.members);
    expect(new Set(all).size).toBe(all.length);
    expect(result.shared.some(id => id.startsWith('plan-lintel-'))).toBe(true);
    expect(all.some(id => result.shared.includes(id))).toBe(false);
  });

  it('une salle sans plan d’étage n’est pas regroupée', () => {
    expect(planRoomGroups(createClosedRoom('simple', 'Simple', { width: 4, depth: 4, height: 3 }))).toBeUndefined();
  });
});

/** docs/219: what the trial level of two stacked offices showed. */
describe('des pièces l’une sur l’autre', () => {
  const { floor, ceiling, walls } = officeFloorPlan().rooms[0]!;
  const finish = { floor, ceiling, walls };
  const plan = { ...officeFloorPlan(), storeys: [{ label: 'Rez-de-chaussée' }, { label: 'Étage 1' }], doors: [], ducts: [], lamps: [], partitions: [], pillars: [], stairs: [], portals: [],
    rooms: [{ ...finish, id: 'bas', label: 'Bas', x: 0, z: 0, width: 4, depth: 4 }, { ...finish, id: 'haut', label: 'Haut', storey: 1, x: 0, z: 0, width: 4, depth: 4 }, { ...finish, id: 'annexe', label: 'Annexe', x: 4, z: 0, width: 4, depth: 4 }] } as unknown as ReturnType<typeof officeFloorPlan>;
  const base = floorPlanRoom(plan, 'pile', 'Pile');
  const groupOf = (room: typeof base, id: string) => planRoomGroups(room)!.groups.find(item => item.members.includes(id))?.id;
  const up = { ...createPiece(base, 'kit:cargo-crate', 2, 2), parent: 'plan-floor-haut' };
  up.position = [2, base.entities.find(item => item.id === 'plan-floor-haut')!.position[1] + 0.075 + up.size[1] / 2, 2];
  const room = roomSchema.parse({ ...base, entities: [...base.entities, up] });
  const moved = (position: [number, number, number]) => ({ ...room, entities: room.entities.map(item => (item.id === up.id ? { ...item, position } : item)) });

  it('un plafond est à la pièce du dessous, pas à celle du dessus', () => {
    expect(groupOf(room, 'plan-ceiling-bas')).toBe('bas');
    expect(groupOf(room, 'plan-ceiling-haut')).toBe('haut');
  });

  it('un objet descendu à l’étage du dessous est tenu par le sol où il arrive', () => {
    const down = heldWhereTheyStand(room, moved([2, up.size[1] / 2, 2]));
    expect(down.entities.find(item => item.id === up.id)!.parent).toBe('plan-floor-bas');
    expect(groupOf(down, up.id)).toBe('bas');
  });

  it('en l’air dans une autre pièce, il n’est tenu par rien ; dans la sienne, rien ne change', () => {
    expect(heldWhereTheyStand(room, moved([6, 1.4, 2])).entities.find(item => item.id === up.id)!.parent).toBeUndefined();
    const same = moved([1, up.position[1] + 0.4, 1]);
    expect(heldWhereTheyStand(room, same)).toBe(same);
  });

  it('sans réseau, une IA parle par le haut-parleur de l’étage de R-01, pas par celui du dessus', () => {
    const speaker = (id: string, y: number) => ({ id, position: [2, y, 2], mechanism: { type: 'speaker' } });
    const zia = new Zia(room.floorPlan, [speaker('dessus', 3.4), speaker('ici', 2.4)] as unknown as ConstructorParameters<typeof Zia>[1]);
    expect(zia.speakerFor([2, 0.3, 2])).toBe('ici');
    expect(zia.speakerFor([2, 3.1, 2])).toBe('dessus');
  });
});
