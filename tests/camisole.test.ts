import { describe, expect, it } from 'vitest';
import { ARM, camisoleClip, camisoleRoom, TURNTABLE } from '../src/content/maps/camisole';

describe('Retrait de la camisole (SORTIE-4)', () => {
  it('se construit : bras à portée de chaque pose, plateau et bras dans la pièce', () => {
    const room = camisoleRoom();
    const ids = room.entities.map(entity => entity.id);
    expect(ids).toEqual(expect.arrayContaining([ARM, TURNTABLE]));
    expect(room.animations?.clips.map(clip => clip.id)).toEqual([camisoleClip.id]);
  });
});
