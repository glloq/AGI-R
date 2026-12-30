import { describe, expect, it } from 'vitest';
import { slime, slimeRoom } from './essai-slime';
import { removeClip, renameClip } from '../src/content/animation/edit';
import { clipStarters } from '../src/content/animation/clip-starters';
import { builtMoves, ownVersion, setOwnMove, standsFor } from '../src/content/built-moves';
import { entityMotions } from '../src/content/clerk-copy';
import { roomSchema } from '../src/content/room-migrations';
import type { Entity, Room } from '../src/content/room';
import { SLIME_GESTURES, SLIME_MOVES, slimeKeys } from '../src/content/slime-gestures';
import { moveKeys } from '../src/apps/move-keys';
import { slimePlace } from '../src/rendering/slime/place';
import { World } from '../src/runtime/world';

const room = (...entities: Entity[]): Room => {
  const base = slimeRoom();
  return roomSchema.parse({ ...base, reactions: [], entities: [...base.entities.filter(entity => !entity.slime), ...entities] });
};
const run = (w: World, seconds: number, each?: () => void) => { for (let k = 0; k < seconds * 30; k++) { w.step(0, 0, 1 / 30); each?.(); } };
async function own(level: Room, id: string, move: string, mode?: string) {
  const entity = level.entities.find(item => item.id === id)!, built = builtMoves(entity).find(item => item.id === move)!;
  const made = ownVersion(level, entity, built, await moveKeys(entity, move), mode)!;
  return { room: roomSchema.parse(made.room), clip: made.clip };
}

describe('Mouvements propres à un personnage (docs/238 § 6)', () => {
  it('un slime animé reste dessiné sur son corps, où qu’il soit allé', () => {
    expect(slimePlace([9, 0.35, 5], [2, 0.35, 5.5], [9.4, 0.6, 5])).toEqual([2, 0.6, 5.5]);
    expect(slimePlace([9, 0.35, 5], [2, 0.35, 5.5], undefined)).toEqual([2, 0.35, 5.5]);
  });

  it('chaque personnage a ses mouvements, avec les clés de ses pièces', async () => {
    for (const entity of [slime('s', 's', [5, 5], 'hunter', { laser: 'stun' })]) for (const move of builtMoves(entity)) {
      const parts = new Set(entityMotions(entity, undefined)!.map(({ id }) => id));
      const keys = await moveKeys(entity, move.id);
      expect(keys.length, move.id).toBeGreaterThan(0);
      for (const track of keys) {
        expect(parts.has(track.part)).toBe(true);
        for (const [t, share] of track.keys) { expect(t).toBeLessThanOrEqual(move.seconds + 1e-6); expect(share).toBeGreaterThanOrEqual(0); expect(share).toBeLessThanOrEqual(1); }
      }
    }
    for (const gesture of Object.values({ ...SLIME_MOVES, ...SLIME_GESTURES })) expect(slimeKeys(gesture).length).toBeGreaterThan(0);
    expect(entityMotions(slime('s', 's', [5, 5], 'hunter'), undefined)!.some(({ id }) => id === 'canons')).toBe(false);
  });

  it('un slime joue la version de l’auteur quand il avance, et l’arrête ensuite', async () => {
    const made = await own(room(slime('s', 's', [6.5, 5.5], 'curious')), 's', 'goes');
    const w = new World(made.room);
    w.player[0] = 1.5; w.player[2] = 5.5;
    let moved = false;
    run(w, 3, () => { moved ||= w.animation!.status(made.clip) === 'playing'; });
    expect(moved).toBe(true);
    run(w, 6);
    expect(w.animation!.status(made.clip)).toBe('idle');
  });

  it('le geste d’un robot chien dure autant que la version de l’auteur', async () => {
    const dog = { id: 'chien', label: 'Chien', shape: 'box', position: [3, 0.3, 5.5], size: [0.6, 0.6, 0.6], color: '#888888', solid: true, model: 'quadruped', companion: { range: 2 } } as Entity;
    const made = await own(room(dog), 'chien', 'sit');
    const clips = made.room.animations!.clips.map(clip => (clip.id === made.clip ? { ...clip, duration: 7 } : clip));
    const w = new World(roomSchema.parse({ ...made.room, animations: { ...made.room.animations!, clips }, reactions: [{ id: 'r', label: 'r', when: [{ on: 'companion', entity: 'chien', event: 'arrives' }], do: [{ do: 'companion', entity: 'chien', gesture: 'sit' }] }] }));
    w.player[0] = 4.2; w.player[2] = 5.5;
    run(w, 0.5);
    expect(w.animation!.status(made.clip)).toBe('playing');
    run(w, 5.5);
    expect(w.companions!.show('chien')!.gesture?.id).toBe('sit');
    run(w, 2);
    expect(w.companions!.show('chien')!.gesture).toBeUndefined();
    expect(w.animation!.status(made.clip)).toBe('idle');
  });

  it('suit l’animation qui change de nom ou disparaît, et dit ce qui la joue', async () => {
    const { room: level, clip } = await own(room(slime('s', 's', [6, 5], 'curious')), 's', 'rests');
    const moves = (of: Room) => of.entities.find(({ id }) => id === 's')!.moves;
    expect(moves(level)).toEqual({ rests: clip });
    expect(clipStarters(level).get(clip)).toMatchObject([{ kind: 'own', id: 's' }]);
    expect(standsFor(level.entities.find(({ id }) => id === 's')!, clip).map(({ id }) => id)).toEqual(['rests']);
    expect(moves(renameClip(level, clip, 'autre'))).toEqual({ rests: 'autre' });
    expect(moves(removeClip(level, clip).room)).toBeUndefined();
    expect(moves(setOwnMove(level, 's', 'rests', undefined))).toBeUndefined();
    const inMode = setOwnMove(level, 's', 'rests', clip, 'Colère');
    expect(removeClip(inMode, clip).room.entities.find(({ id }) => id === 's')).not.toHaveProperty('modeTraits');
  });
});
