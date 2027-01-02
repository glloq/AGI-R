import { describe, expect, it } from 'vitest';
import { niveau1Room } from '../src/content/maps/niveau-1';
import type { Entity } from '../src/content/room';

// Greg, 2026-12-25: « chaise dans un meuble ». No piece of furniture of level 1 stands in another one.
const room = niveau1Room();
/** What is meant to be in another box: goods on their shelves, a thing on its stand, a ramp on its stage. */
const MEANT = [/^rayon-fete/, /^estrade/, /^capsule-r/, /^objectif-toile/, /^panneau-/, /^cadeau-/, /^piece-/];
const flatOrHidden = (entity: Entity) => ['zone', 'decal', 'light', 'door'].includes(entity.mechanism?.type ?? '') || entity.structure !== undefined || entity.id.startsWith('plan-') || Math.min(...entity.size) <= 0.015;

describe('niveau 1 : rangement des pièces', () => {
  it('aucun meuble n’en traverse un autre', () => {
    const things = room.entities.filter(entity => entity.solid && !flatOrHidden(entity) && !MEANT.some(meant => meant.test(entity.id)));
    const crossed = things.flatMap((a, index) => things.slice(index + 1).filter(b =>
      ([0, 1, 2] as const).every(axis => (a.size[axis] + b.size[axis]) / 2 - Math.abs(a.position[axis] - b.position[axis]) > 0.025)).map(b => `${a.id} × ${b.id}`));
    expect(crossed).toEqual([]);
  });

  it('deux portes de décor par pièce, taille humain et taille robot, que rien n’ouvre', () => {
    const doors = room.floorPlan!.doors.filter(door => door.id.startsWith('decor-'));
    expect(doors).toHaveLength(12);
    for (const { id } of doors) {
      const leaves = room.entities.filter(entity => entity.id === `plan-door-${id}`);
      expect(leaves.map(leaf => [leaf.solid, leaf.mechanism]), id).toEqual([[true, undefined]]);
      expect(room.entities.some(entity => entity.id === `${id}-nom`), id).toBe(true);
    }
  });

  it('au réveil, chaque place des étagères porte une boîte ouverte et vide (greg, 2027-01-02)', () => {
    const boxes = room.entities.filter(entity => /^capsule-r\d/.test(entity.id)), plates = room.entities.filter(entity => /^numero-r\d/.test(entity.id));
    expect(boxes.every(entity => entity.model === 'capsule-crate-open')).toBe(true);
    // R-01's own place has its plate too.
    expect(boxes).toHaveLength(plates.length - 1);
    expect(boxes.length).toBeGreaterThan(30);
  });

  it('l’accueil a une entrée pour les humains : des portes vitrées, et la rue fermée (greg, 2027-01-02)', () => {
    const door = (id: string) => room.floorPlan!.doors.find(item => item.id === id)!;
    expect(door('entree-hall')).toMatchObject({ auto: true, look: 'glass' });
    expect(door('entree-hall').width).toBeGreaterThan(1.5);
    for (const id of ['entree-rue-1', 'entree-rue-2']) {
      expect(door(id)).toMatchObject({ auto: false, look: 'glass' });
      expect(room.reactions!.some(reaction => JSON.stringify(reaction).includes(`plan-door-${id}`)), id).toBe(false);
    }
  });

  it('la salle de fête est encombrée au tiers, sur les côtés, et le tapis reste libre (greg, 2027-01-02)', () => {
    const { x, z, width, depth } = room.floorPlan!.rooms.find(item => item.id === 'fete')!;
    const within = room.entities.filter(entity => entity.solid && !flatOrHidden(entity) && !entity.id.startsWith('estrade')
      && entity.position[0] > x && entity.position[0] < x + width && entity.position[2] > z && entity.position[2] < z + depth && entity.position[1] - entity.size[1] / 2 < 0.3);
    const on = (px: number, pz: number, margin = 0) => within.some(({ position: p, size }) => Math.abs(px - p[0]) < size[0] / 2 + margin && Math.abs(pz - p[2]) < size[2] / 2 + margin);
    let taken = 0, all = 0;
    for (let px = x + 0.05; px < x + width; px += 0.1) for (let pz = z + 0.05; pz < z + depth; pz += 0.1) { all++; if (on(px, pz)) taken++; }
    expect(taken / all).toBeGreaterThan(1 / 3);
    for (let px = 0; px <= 9.5; px += 0.25) expect(on(px, 15, 0.9), String(px)).toBe(false);
  });
});
