import { describe, expect, it } from 'vitest';
import { floorPlanRoom, officeFloorPlan } from '../src/content/floor-plan';
import { createPiece } from '../src/content/pieces';
import { createClosedRoom } from '../src/content/room-builder';
import { roomSchema } from '../src/content/room-migrations';
import { planRoomGroups } from '../src/content/room-groups';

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
