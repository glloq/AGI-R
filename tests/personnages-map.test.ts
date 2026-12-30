import { describe, expect, it } from 'vitest';
import { characterOf } from '../src/content/characters';
import { modesOf } from '../src/content/character-modes';
import { CAST, personnagesRoom } from '../src/content/maps/personnages';
import { World } from '../src/runtime/world';

const run = (w: World, seconds: number) => { for (let k = 0; k < seconds * 30; k++) w.step(0, 0, 1 / 30); };

describe('Carte « Personnages » (docs/238)', () => {
  const room = personnagesRoom();
  it('a un exemplaire de chaque personnage, et rien qui bloque au départ', () => {
    for (const id of Object.values(CAST)) expect(characterOf(room.entities.find(entity => entity.id === id)!), id).toBeDefined();
    const w = new World(room);
    run(w, 5);
    expect(w.player[1]).toBeLessThan(0.1);
  });
  it('le boss vaincu reste à plat', () => {
    const w = new World(room), boss = room.entities.find(({ id }) => id === CAST.boss)!, { names } = modesOf(room, boss)!;
    expect(names).toEqual(['Phase 1', 'Phase 2', 'Phase 3', 'Vaincu']);
    const clip = boss.modeTraits!.Vaincu!.moves!.sleep!;
    run(w, 1);
    expect(w.animation!.status(clip)).toBe('idle');
  });
});
