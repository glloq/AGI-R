import { describe, expect, it } from 'vitest';
import { reveilRoom } from './fixtures/scenes/demos/reveil';
import { roomAlone, roomOfPoint } from '../src/content/room-groups';
import { ceilingsOf } from '../src/apps/view-aids';

describe('aides de la vue de « Construire » (lot C2)', () => {
  const room = reveilRoom();

  it('une pièce seule garde ses murs, ses murs partagés et son contenu, et cache le reste', () => {
    const alone = roomAlone(room, 'reserve')!;
    expect(alone.label).toBe('Réserve');
    expect(alone.keep.has('caisse')).toBe(true);
    expect(alone.keep.has('terminal')).toBe(false);
    // The wall shared with the workshop (and its door) stays: the room is closed.
    const shared = room.entities.filter(entity => entity.structure === 'wall' && alone.keep.has(entity.id));
    expect(shared.length).toBeGreaterThanOrEqual(4);
    expect(alone.hide).toContain('terminal');
    expect(new Set([...alone.keep, ...alone.hide]).size).toBe(room.entities.length);
    expect(roomAlone(room, 'absente')).toBeUndefined();
  });

  it('la pièce vient de la sélection, sinon du point au centre de la vue', () => {
    expect(roomOfPoint(room, 'caisse', [-3, 0, 0])).toBe('reserve');
    expect(roomOfPoint(room, undefined, [-3, 0, 0])).toBe('atelier');
    expect(roomOfPoint(room, undefined, [40, 0, 40])).toBeUndefined();
    expect(roomOfPoint({ entities: room.entities }, 'caisse', [0, 0, 0])).toBeUndefined();
  });

  it('les plafonds du plan et ce qui y pend', () => {
    const ids = ceilingsOf(room.entities);
    const ceilings = room.entities.filter(entity => entity.structure === 'ceiling');
    expect(ceilings.length).toBe(3);
    for (const ceiling of ceilings) expect(ids).toContain(ceiling.id);
  });
});
