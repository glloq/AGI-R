import { describe, expect, it } from 'vitest';
import { DOOR_FAMILIES, doorFamilyOf, familyLooks, familyPick } from '../src/apps/plan/door-tabs';
import { doorModelMotions } from '../src/apps/object-panel';
import { DOOR_LOOK_SPECS, doorMotion, doorMotionsFor, type DoorLook } from '../src/content/floor-plan-data';

/** Lot PORTES-1 (docs/129): the doors sorted by how they open; a look only with its own motions. */
describe('portes rangées en onglets (PORTES-1)', () => {
  it('chaque onglet de vantaux ne montre que les modèles qui s’ouvrent ainsi', () => {
    expect(familyLooks('swing')).not.toContain('airlock');
    expect(familyLooks('swing')).not.toContain('rollup');
    expect(familyLooks('swing')).toContain('bulkhead');
    expect(familyLooks('slide')).not.toContain('bulkhead');
    expect(familyLooks('slide')).toContain('airlock');
    expect(familyLooks('lift')).toEqual([undefined, 'industrial', 'airlock', 'rollup', 'bars']);
    // Every look that opens is in at least one tab; the plain panel in all three.
    for (const [look, spec] of Object.entries(DOOR_LOOK_SPECS)) {
      if (spec.nowhere || !spec.kinds.includes('door')) continue;
      expect(['swing', 'slide', 'lift'].some(family => familyLooks(family as never).includes(look as DoorLook)), look).toBe(true);
    }
  });

  it('un modèle choisi dans un onglet prend un mouvement de cet onglet qu’il accepte, et le type qui va avec', () => {
    for (const family of DOOR_FAMILIES.filter(item => item.motions)) {
      for (const look of familyLooks(family.id)) {
        const pick = familyPick(family.id, look, { kind: 'door' }, false);
        const motion = doorMotion(pick, look);
        expect(family.motions, `${family.id} ${look}`).toContain(motion);
        expect(doorMotionsFor(look)).toContain(motion);
        expect(pick.kind).toBe(family.id === 'slide' ? 'sliding' : 'door');
        expect(doorFamilyOf(pick)).toBe(family.id);
      }
    }
    // The motion shown is kept when the new look takes it (two glass leaves, then two airlock leaves).
    expect(familyPick('slide', 'airlock', { kind: 'sliding', look: 'glass', motion: 'slide2' }, false).motion).toBe('slide2');
    expect(familyPick('swing', 'bulkhead', { kind: 'door', look: 'wood', motion: 'swing2' }, false).motion).toBe('swing');
    // On an outside wall the leaf stays shut: a door, never a sliding door.
    expect(familyPick('slide', 'barn', { kind: 'door' }, true).kind).toBe('door');
  });

  it('range passages et ouvertures robot à part', () => {
    expect(doorFamilyOf({ kind: 'passage' })).toBe('passage');
    expect(doorFamilyOf({ kind: 'arch' })).toBe('passage');
    expect(doorFamilyOf({ kind: 'door', look: 'bricked' })).toBe('passage');
    expect(doorFamilyOf({ kind: 'crawl', look: 'flap' })).toBe('robot');
    expect(doorFamilyOf({ kind: 'sliding' })).toBe('slide');
    expect(doorFamilyOf({ kind: 'door' })).toBe('lift');
  });

  it('une porte du catalogue ne pivote que si son modèle bat, ne coulisse que s’il coulisse', () => {
    expect(doorModelMotions('airlock-door')).toEqual({ slide: true, swing: false });
    expect(doorModelMotions('bulkhead-door')).toEqual({ slide: false, swing: true });
    expect(doorModelMotions('rollup-door')).toEqual({ slide: true, swing: false });
    expect(doorModelMotions('vault-door')).toEqual({ slide: false, swing: true });
    expect(doorModelMotions('wooden-door')).toEqual({ slide: true, swing: true });
    expect(doorModelMotions(undefined)).toEqual({ slide: true, swing: true });
  });
});
