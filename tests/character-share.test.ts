import { describe, expect, it } from 'vitest';
import { costOf, costWord } from '../src/apps/character-editor/cost';
import { screens } from '../src/apps/character-editor/senses';
import { setSound, soundAt } from '../src/apps/animation-editor/steps';
import { addClip, newClip } from '../src/content/animation/edit';
import { builtMoves, ownVersion } from '../src/content/built-moves';
import { copyCharacter, copyMood, copyMove, twins } from '../src/content/character-copy';
import { layModes, modePassages, modesOf } from '../src/content/character-modes';
import { layTemper, temperOf, tempersOf } from '../src/content/character-tempers';
import { clipUses } from '../src/content/clip-uses';
import { CAST, personnagesRoom } from '../src/content/maps/personnages';
import type { Entity, Room } from '../src/content/room';
import { roomSchema } from '../src/content/room-migrations';
import { World } from '../src/runtime/world';

const entityOf = (room: Room, id: string) => room.entities.find(entity => entity.id === id)!;
const run = (w: World, seconds: number) => { for (let k = 0; k < seconds * 30; k++) w.step(0, 0, 1 / 30); };
const change = (room: Room, id: string, next: (entity: Entity) => Entity): Room => ({ ...room, entities: room.entities.map(entity => (entity.id === id ? next(entity) : entity)) });

describe('Partager, écouter, se souvenir (docs/238 § 8)', () => {
  it('duplique chaque personnage entier : ses humeurs, ses mouvements, ses réactions, à part du premier', () => {
    const room = personnagesRoom(), own = (value: Room, id: string) => (value.reactions ?? []).filter(reaction => JSON.stringify(reaction).includes(`"${id}"`)).length;
    for (const id of Object.values(CAST)) {
      const first = entityOf(room, id), made = copyCharacter(room, id);
      if ('refusal' in made) throw new Error(`${id} : ${made.refusal}`);
      const next = roomSchema.parse(made.room), copy = entityOf(next, made.id), modes = modesOf(room, first), same = modesOf(next, copy);
      expect(made.skipped, id).toEqual([]);
      expect(same?.names, id).toEqual(modes?.names);
      expect(own(next, made.id), id).toBe(own(room, id));
      if (modes) {
        expect(same!.memory).not.toBe(modes.memory);
        expect(own(next, same!.memory)).toBe(own(room, modes.memory));
        expect(modePassages(next, same!.memory).passages.length).toBe(modePassages(room, modes.memory).passages.length);
      }
      for (const key of ['moves', 'variants', 'life', 'modeTraits'] as const) expect(Object.keys(copy[key] ?? {}), `${id} ${key}`).toEqual(Object.keys(first[key] ?? {}));
      // Nothing of the copy plays an animation of the first one.
      for (const clip of next.animations!.clips.filter(item => item.owner === id)) expect(JSON.stringify([copy, next.reactions!.slice(room.reactions!.length)]), id).not.toContain(`"${clip.id}"`);
      expect(entityOf(next, id)).toEqual(first);
      run(new World(next), 1);
    }
  });

  it('copie un mouvement et une humeur vers un personnage de mêmes pièces', () => {
    const room = personnagesRoom(), boss = entityOf(room, CAST.boss);
    expect(twins(room, boss).map(({ id }) => id)).toEqual([CAST.slime]);
    expect(twins(room, entityOf(room, CAST.clerk))).toEqual([]);
    const third = 'Phase 3', clip = boss.modeTraits![third]!.moves!.rests!;
    const moved = copyMove(room, CAST.boss, CAST.slime, clip, 'rests', third)!;
    expect(entityOf(moved.room, CAST.slime).moves).toEqual({ rests: moved.clip });
    const copy = moved.room.animations!.clips.find(({ id }) => id === moved.clip)!;
    expect(copy.owner).toBe(CAST.slime);
    expect(copy.mode).toBeUndefined();
    expect(JSON.stringify(copy.tracks)).not.toContain(`"${CAST.boss}"`);

    const mood = roomSchema.parse(copyMood(room, CAST.boss, CAST.slime, third)!), slime = entityOf(mood, CAST.slime);
    expect(modesOf(mood, slime)!.names).toEqual(['Calme', 'En colère', third]);
    expect(slime.modeTraits![third]).toMatchObject({ speed: 1.8, aim: 0.8, armor: { hits: 2 } });
    expect(slime.modeTraits![third]!.moves!.rests).not.toBe(clip);
    // The first one keeps its own.
    expect(entityOf(mood, CAST.boss)).toEqual(boss);
  });

  it('une humeur copiée emporte ce qui y mène, quand cela parle du personnage ou du temps', () => {
    let room = layModes(change(personnagesRoom(), CAST.slime, entity => ({ ...Object.fromEntries(Object.entries(entity).filter(([key]) => key !== 'modes' && key !== 'modeTraits')) as unknown as Entity })), CAST.slime, 'boss');
    const passages = (of: Room, id: string) => modePassages(of, modesOf(of, entityOf(of, id))!.memory).passages.map(({ from, to, when }) => [from, to, 'on' in when && 'entity' in when ? when.entity : when]);
    const only = modesOf(room, entityOf(room, CAST.boss))!.memory;
    room = { ...room, reactions: room.reactions!.filter(({ id }) => !modePassages(room, only).passages.some(({ reaction }) => reaction.id === id)) };
    expect(passages(room, CAST.boss)).toEqual([]);
    const given = roomSchema.parse(copyMood(room, CAST.slime, CAST.boss, 'Phase 2')!);
    expect(passages(given, CAST.boss)).toEqual([['Phase 1', 'Phase 2', CAST.boss], ['Phase 2', 'Phase 3', CAST.boss]]);
    expect(passages(given, CAST.slime)).toEqual(passages(room, CAST.slime));
    expect(passages(copyMood(given, CAST.slime, CAST.boss, 'Phase 2')!, CAST.boss)).toHaveLength(2);
  });

  it('dit où une animation est utilisée', () => {
    const room = personnagesRoom(), clip = entityOf(room, CAST.boss).modeTraits!['Phase 3']!.moves!.rests!;
    expect(clipUses(room, clip)).toEqual([expect.objectContaining({ at: 'move', id: 'rests', entity: CAST.boss })]);
    const made = newClip(room.animations, 'Bond', { owner: CAST.dog });
    const played = { ...room, animations: addClip(room.animations, made), reactions: [...room.reactions!, { id: 'r-bond', label: 'Bondir', when: [{ on: 'level-starts' }], do: [{ do: 'play', clip: made.id }] }] } as Room;
    expect(clipUses(played, made.id)).toEqual([{ at: 'reaction', id: 'r-bond', text: 'Réaction « Bondir »' }]);
    expect(clipUses(room, 'rien')).toEqual([]);
  });

  it('part d’un modèle de caractère, et sait lequel c’est encore', () => {
    const room = personnagesRoom();
    for (const id of [CAST.slime, CAST.boss, CAST.dog, CAST.pet, CAST.clerk]) for (const [temper] of tempersOf(entityOf(room, id))) {
      const laid = roomSchema.parse(layTemper(room, id, temper));
      expect(temperOf(laid, id), `${id} ${temper}`).toBe(temper);
    }
    expect(tempersOf(entityOf(room, CAST.vacuum))).toEqual([]);
    const shy = layTemper(room, CAST.slime, 'shy');
    expect(temperOf(change(shy, CAST.slime, entity => ({ ...entity, slime: { ...entity.slime!, sight: 4 } })), CAST.slime)).toBeUndefined();
  });

  it('un personnage qui entend va voir un bruit de R-01, même sans le voir', () => {
    const quiet = change(personnagesRoom(), CAST.slime, entity => ({ ...Object.fromEntries(Object.entries(entity).filter(([key]) => key !== 'modes' && key !== 'modeTraits')) as unknown as Entity, slime: { temper: 'curious', sight: 1 } }));
    const steps = (room: Room, boost: boolean) => {
      const w = new World(roomSchema.parse(room)), far = [...w.slimes!.actor(CAST.slime)!.at];
      w.player[0] = 4; w.player[2] = 2.6;
      for (let k = 0; k < 40; k++) { w.drive(boost ? 1 : 0, 0, 1 / 30, boost); w.step(0, 0, 1 / 30); }
      const at = w.slimes!.actor(CAST.slime)!.at;
      return Math.hypot(at[0] - far[0]!, at[2] - far[2]!);
    };
    const hears = change(quiet, CAST.slime, entity => ({ ...entity, hears: 8 }));
    expect(steps(quiet, true)).toBeLessThan(0.05);
    expect(steps(hears, false)).toBeLessThan(0.05);
    expect(steps(hears, true)).toBeGreaterThan(0.1);
  });

  it('CLERK, dérangé par un bruit de R-01, réclame le silence une fois par bruit', () => {
    const loud = (hears: number | undefined, boost: boolean) => {
      const room = change(personnagesRoom(), CAST.clerk, entity => ({ ...entity, ...(hears ? { hears } : {}) }));
      const memories = [...room.memories ?? [], { id: 'bruits', label: 'Bruits', kind: 'counter' as const, min: 0, max: 99, initial: 0 }];
      const w = new World(roomSchema.parse({ ...room, memories, reactions: [...room.reactions ?? [], { id: 'bruit', label: 'Bruit', when: [{ on: 'clerk', entity: CAST.clerk, event: 'hears' }], do: [{ do: 'add-memory', memory: 'bruits', value: 1 }] }] }));
      w.player[0] = 4; w.player[2] = 2.6;
      let said = false;
      for (let k = 0; k < 40; k++) { w.drive(boost ? 1 : 0, 0, 1 / 30, boost); w.step(0, 0, 1 / 30); said ||= w.clerk(CAST.clerk)!.text === 'SILENCE'; }
      return [said, w.reactions!.memory('bruits')];
    };
    expect(loud(undefined, true)).toEqual([false, 0]);
    expect(loud(10, false)).toEqual([false, 0]);
    expect(loud(10, true)).toEqual([true, 1]);
  });

  it('se souvient d’un mauvais coup et d’une aide', () => {
    const base = personnagesRoom();
    const w = new World(roomSchema.parse(layModes(base, CAST.pet, 'remembers')));
    const room = w.room, modes = modesOf(room, entityOf(room, CAST.pet))!;
    expect(modes.names).toEqual(['Neutre', 'Méfiant', 'Ami']);
    expect(modePassages(room, modes.memory).passages).toHaveLength(4);
    const now = () => modes.names[Number(w.reactions!.memory(modes.memory)) - 1];
    const at = entityOf(room, CAST.pet).position;
    const help = () => { w.player[0] = at[0]; w.player[2] = at[2] + 0.8; run(w, 0.2); expect(w.interact(CAST.pet)).toBe(true); run(w, 0.2); };
    help();
    expect(now()).toBe('Ami');
    w.takeShot(CAST.pet); run(w, 0.2);
    expect(now()).toBe('Méfiant');
    // It keeps it: time alone does not make it forget.
    run(w, 20);
    expect(now()).toBe('Méfiant');
    help();
    expect(now()).toBe('Neutre');
    help();
    expect(now()).toBe('Ami');
  });

  it('pose un son sur une étape, dit ce qui cache R-01 et ce que coûte un personnage', () => {
    const room = personnagesRoom(), pet = entityOf(room, CAST.pet), look = builtMoves(pet).find(({ id }) => id === 'look')!;
    const made = ownVersion(room, pet, look, [{ part: 'yeux-cote', keys: [[0, 0], [1, 1]] }])!;
    const clip = made.room.animations!.clips.find(({ id }) => id === made.clip)!;
    const said = setSound(setSound(clip, 0, { cue: 'click' }), 1, { says: 'joy' });
    expect(soundAt(said, 1)).toMatchObject({ do: 'voice', says: 'joy' });
    expect(said.tracks.filter(({ type }) => type === 'events')).toHaveLength(1);
    expect(setSound(setSound(said, 0, undefined), 1, undefined).tracks).toEqual(clip.tracks);
    roomSchema.parse({ ...made.room, animations: { ...made.room.animations!, clips: made.room.animations!.clips.map(item => (item.id === clip.id ? said : item)) } });
    expect(screens(room, entityOf(room, CAST.dog), 5).length).toBeGreaterThan(0);
    const cost = costOf(entityOf(made.room, CAST.pet), made.room);
    expect(cost).toMatchObject({ clips: 1, keys: 2 });
    expect(cost.triangles).toBeGreaterThan(0);
    expect(costWord({ triangles: 20000, clips: 0, keys: 0, bytes: 0 })).toBe('lourd');
  });
});
