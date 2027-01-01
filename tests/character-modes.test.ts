// Docs/238 § 4: the modes of a character, their passages and what each plays, as ordinary memories and reactions.
import { describe, expect, it } from 'vitest';
import { addClip, newClip } from '../src/content/animation/edit';
import { firstPlay, playsOf, removeMove, playTriggers, setPlay } from '../src/content/character-plays';
import { objectTriggers } from '../src/content/reaction-words';
import { addMode, layModes, modePassages, modePlay, modesOf, nextPassage, removeMode, renameMode, setModePlay, setPassage, startMode, withTraits } from '../src/content/character-modes';
import { momentChoice, setMoment } from '../src/content/clerk-moments';
import { limitsIn } from '../src/content/mode-traits';
import { complexeAccueilRoom } from './fixtures/maps/complexe-valides-accueil';
import { DOG_TEST } from './fixtures/maps/complexe-valides-accueil/99-chien';
import { createPiece } from '../src/content/pieces';
import { PUPPETS } from '../src/content/puppets';
import { copyEntities } from '../src/content/room-edit';
import { roomSchema } from '../src/content/room-migrations';
import type { Room } from '../src/content/room';
import { QuadrupedBody } from '../src/rendering/kit/quadruped';
import { World } from '../src/runtime/world';

const clip = (id: string, duration: number, more = {}) => ({ id, label: id, duration, tracks: [{ type: 'keys', id: 'k', targets: ['chien'], property: 'transform.scale', keys: [{ t: 0, v: [1, 1, 1] }, { t: duration, v: [1, 1.2, 1] }] }], ...more });
const kennel = (): Room => roomSchema.parse({
  schemaVersion: complexeAccueilRoom().schemaVersion, id: 'niche', title: 'Niche', spawn: [0, 0, 2.5], links: [],
  entities: [{ id: 'sol', label: 'sol', solid: true, color: '#333333', position: [0, -0.1, 0], size: [12, 0.2, 8] },
    { ...createPiece({ entities: [] }, 'kit:quadruped', 0, -2), id: 'chien', label: 'Chien', companion: { range: 1.5 } }],
  animations: { clips: [clip('rage', 0.5), clip('gronde', 0.4), clip('fait-le-beau', 0.5)] },
});
const dog = (room: Room) => room.entities.find(({ id }) => id === 'chien')!;
const angry = () => { const made = addMode(kennel(), 'chien', 'Furieux')!; return made.room; };
const valid = (room: Room) => { const read = roomSchema.safeParse(room); expect(read.error?.issues ?? []).toEqual([]); return room; };

describe('les modes d’un personnage (docs/238 § 4)', () => {
  it('le premier en crée deux : celui d’avant et le nouveau, dans une mémoire d’étapes du niveau', () => {
    const room = valid(angry());
    expect(modesOf(room, dog(room))).toEqual({ memory: 'chien-modes', names: ['Normal', 'Furieux'], start: 'Normal' });
    expect(modesOf(kennel(), dog(kennel()))).toBeUndefined();
    expect(addMode(room, 'chien')!.mode).toBe('Humeur 3');
    expect(copyEntities([dog(room)], new Set(['chien']), 1).copies[0]!.modes).toBeUndefined();
  });

  it('en y passant il joue une animation, puis une autre en boucle tant qu’il y reste ; un délai le calme', () => {
    let room = setModePlay(angry(), 'chien', 'Furieux', { enter: 'rage', stay: 'gronde' });
    room = setPassage(room, 'chien', { from: 'Normal', to: 'Furieux', when: { on: 'companion', entity: 'chien', event: 'arrives' } });
    room = valid(setPassage(room, 'chien', { from: 'Furieux', to: 'Normal', when: { after: 2 } }));
    expect(modePlay(room, 'chien-modes', 'Furieux')).toEqual({ enter: 'rage', stay: 'gronde' });
    expect(modePassages(room, 'chien-modes').passages.map(({ from, to, when }) => [from, to, 'after' in when ? when.after : when.on])).toEqual([['Normal', 'Furieux', 'companion'], ['Furieux', 'Normal', 2]]);
    expect(room.animations!.clips.find(({ id }) => id === 'gronde')!.loop).toBe('loop');
    const world = new World(room), seen: string[] = [];
    const playing = (id: string) => world.animation?.snapshot()?.clips[id]?.s === 'playing';
    const go = (z: number, seconds: number) => { world.player[2] = z; for (let t = 0; t < seconds * 30; t++) {
      world.step(0, 0, 1 / 30);
      const now = `${world.signalValue('chien-modes')}${['rage', 'gronde'].filter(playing).map(id => ` ${id}`).join('')}`;
      if (now !== seen.at(-1)) seen.push(now);
    } };
    go(2.5, 0.5);
    go(-1, 4);
    expect(seen.filter(now => now.includes(' ') || now === '1')).toEqual(['1', '2 rage', '2 gronde', '1 gronde', '1']);
  });

  it('un geste choisi pour un mode y remplace celui des autres, et l’un et l’autre le disent', () => {
    const mode = { memory: 'chien-modes', name: 'Furieux' }, puppet = PUPPETS.companion;
    let room = setMoment(angry(), 'chien', 'arrives', 'g:paw', puppet);
    room = valid(setMoment(room, 'chien', 'arrives', 'g:refuse', puppet, mode));
    expect([momentChoice(room, 'chien', 'arrives', puppet), momentChoice(room, 'chien', 'arrives', puppet, mode)]).toEqual(['g:paw', 'g:refuse']);
    expect(room.reactions!.map(reaction => reaction.if?.terms)).toEqual([[{ is: false, group: { mode: 'any', terms: [{ memory: 'chien-modes', step: 'Furieux' }] } }], [{ memory: 'chien-modes', step: 'Furieux' }]]);
    const both = (start: string) => { const world = new World(startMode(room, 'chien', start)); world.player[2] = -1; for (let t = 0; t < 10; t++) world.step(0, 0, 1 / 30); return world.companions!.show('chien')!.gesture?.id; };
    expect([both('Normal'), both('Furieux')]).toEqual(['paw', 'refuse']);
    room = setMoment(room, 'chien', 'arrives', undefined, puppet, mode);
    expect(room.reactions!.map(reaction => reaction.if)).toEqual([undefined]);
  });

  it('renommé partout, ou supprimé avec ce que les ateliers ont écrit ; une réaction faite à la main le retient', () => {
    let room = setPassage(setModePlay(angry(), 'chien', 'Furieux', { enter: 'rage' }), 'chien', { to: 'Furieux', when: { on: 'companion', entity: 'chien', event: 'blocked' } });
    room = { ...room, entities: room.entities.map(item => (item.id === 'chien' ? { ...item, limits: { antenne: [-30, 30] }, modeTraits: { Furieux: { limits: { 'tete-tourne': [-5, 5] } } } } : item)) };
    room = valid(renameMode(room, 'chien', 'Furieux', 'Enragé'));
    expect(JSON.stringify(room)).not.toContain('"Furieux"');
    expect(modePlay(room, 'chien-modes', 'Enragé')).toEqual({ enter: 'rage' });
    expect(limitsIn(dog(room), 'Enragé')).toEqual({ antenne: [-30, 30], 'tete-tourne': [-5, 5] });
    expect(limitsIn(dog(room), 'Normal')).toEqual({ antenne: [-30, 30] });
    const gone = removeMode(room, 'chien', 'Enragé');
    expect('room' in gone && [modesOf(gone.room, dog(gone.room)), gone.room.memories, gone.room.reactions, dog(gone.room).modeTraits]).toEqual([undefined, undefined, undefined, undefined]);
    const held = { ...room, reactions: [...room.reactions!, { id: 'main', label: 'À la main', when: [{ on: 'level-starts' as const }], do: [{ do: 'set-memory' as const, memory: 'chien-modes', value: 'Enragé' }, { do: 'wait' as const, seconds: 1 }], rerun: 'ignore' as const }] };
    expect(removeMode(held, 'chien', 'Enragé')).toEqual({ uses: ['À la main'] });
    const three = removeMode(valid(addMode(room, 'chien')!.room), 'chien', 'Enragé');
    expect('room' in three && modesOf(valid(three.room), dog(three.room))!.names).toEqual(['Normal', 'Humeur 3']);
  });

  it('un degré de liberté d’un mode suit le mode pendant le jeu', () => {
    const now: { limits?: Record<string, [number, number]> } = {};
    const body = new QuadrupedBody(undefined, () => now.limits);
    const turn = () => { body.drive('tete-tourne', 1); body.update({ forward: 0, turned: 0, going: 0, air: 1, speed: 0, seconds: 0 }, 0, undefined, undefined); return body.value('tete-tourne'); };
    expect(turn()).toBe(80);
    now.limits = { 'tete-tourne': [-15, 15] };
    expect(turn()).toBe(15);
  });

  it('Complexe : le robot chien, quitté par R-01, se vexe puis pardonne', () => {
    const room = complexeAccueilRoom(), entity = room.entities.find(({ id }) => id === DOG_TEST.dog)!;
    expect(modesOf(room, entity)?.names).toEqual(['Content', 'Vexé']);
    expect(modePlay(room, DOG_TEST.modes, DOG_TEST.cross)).toEqual({ stay: DOG_TEST.sulks });
    const { passages, others } = modePassages(room, DOG_TEST.modes);
    expect([passages.map(({ from, to }) => [from, to]), others]).toEqual([[['Content', 'Vexé'], ['Vexé', 'Content']], []]);
    expect([momentChoice(room, DOG_TEST.dog, 'arrives', PUPPETS.companion), momentChoice(room, DOG_TEST.dog, 'arrives', PUPPETS.companion, { memory: DOG_TEST.modes, name: 'Vexé' })]).toEqual(['g:paw', 'g:refuse']);
  });

  it('un boss en trois phases, tout prêt : chaque coup le fait passer à la suivante, plus rapide, puis il s’arrête', () => {
    const base = roomSchema.parse({
      schemaVersion: complexeAccueilRoom().schemaVersion, id: 'arene', title: 'Arène', spawn: [0, 0, 3], links: [],
      entities: [{ id: 'sol', label: 'sol', solid: true, color: '#333333', position: [0, -0.1, 0], size: [16, 0.2, 16] },
        { id: 'boss', label: 'Boss', solid: true, color: '#aa3333', position: [0, 0.3, -4], size: [0.6, 0.6, 0.6], slime: { temper: 'curious', sight: 15, speed: 0.5, laser: 'stun' } }],
    });
    const room = valid(layModes(base, 'boss', 'boss'));
    const memory = room.entities[1]!.modes!;
    expect(modePassages(room, memory).passages.map(({ from, to, when }) => [from, to, 'on' in when && when.on])).toEqual([['Phase 1', 'Phase 2', 'shot'], ['Phase 2', 'Phase 3', 'shot'], ['Phase 3', 'Vaincu', 'shot']]);
    // How far it goes in two seconds in each phase, and whether it aims.
    const run = (start: string) => {
      const world = new World(startMode(room, 'boss', start)), boss = world.room.entities[1]!;
      let aims = false;
      for (let t = 0; t < 60; t++) { world.step(0, 0, 1 / 30); aims ||= (world.slimes!.actor('boss')!.gun?.open ?? 0) > 0; }
      return { way: Math.hypot(world.position(boss)[0], world.position(boss)[2] + 4), aims };
    };
    const [one, last] = [run('Phase 1'), run('Vaincu')];
    expect([one.aims, run('Phase 2').aims, last.aims]).toEqual([false, true, false]);
    expect(one.way).toBeGreaterThan(0.5);
    expect(last.way).toBeCloseTo(0, 3);
    // One blow, one phase.
    const world = new World({ ...room, settings: { capabilities: { laser: 'start' } } }), boss = world.room.entities[1]!;
    const seen = [1, 2, 3, 4].map(() => {
      const now = world.signalValue(memory), [x, y, z] = world.position(boss);
      world.heading = Math.atan2(-(x - world.player[0]), -(z - world.player[2]));
      expect(world.apply({ type: 'laser', at: [x, y, z] })).toBe(true);
      for (let t = 0; t < 40; t++) world.step(0, 0, 1 / 30);
      return now;
    });
    expect(seen).toEqual([1, 2, 3, 4]);
  });

  it('la vitesse d’un mode vaut sur son trajet', () => {
    const room = setPassage({ ...angry(), entities: angry().entities.map(item => (item.id === 'chien' ? { ...item, route: { points: [[4, 0, 0]], mode: 'cycle' as const, speed: 1, dwell: 0 }, modeTraits: { Furieux: { speed: 2 } } } : item)) }, 'chien', undefined);
    const gone = (start: string) => { const world = new World(startMode(valid(room), 'chien', start)); for (let t = 0; t < 60; t++) world.step(0, 0, 1 / 30); return world.position(dog(world.room))[0]; };
    expect(gone('Furieux')).toBeGreaterThan(gone('Normal') + 0.8);
  });

  it('« Autres déclenchements » : une animation à n’importe quel instant du niveau, dans un mode ou dans tous', () => {
    const room = complexeAccueilRoom(), porter = room.entities.find(item => item.id === 'porteur-hall')!, button = room.entities.find(item => objectTriggers(item, room).some(({ value }) => value === 'activated'))!;
    const made = { ...newClip(room.animations, 'Clignote'), owner: porter.id };
    const base = { ...room, animations: addClip(room.animations, made) };
    const first = firstPlay(base, porter, () => true)!;
    expect(first.clip).toBe(made.id);
    const one = valid(setPlay(base, porter.id, { clip: made.id, when: { on: 'activated', entity: button.id } }));
    const [play] = playsOf(one, porter);
    expect(play).toMatchObject({ clip: made.id, when: { on: 'activated', entity: button.id }, mode: undefined });
    // Its own events keep their own line, and it goes away as it came.
    expect(playTriggers(porter, one).some(choice => 'event' in choice.make())).toBe(false);
    expect(playsOf(setPlay(one, porter.id, undefined, play!.reaction.id), porter)).toEqual([]);
    const moded = layModes(one, porter.id, 'angry'), now = moded.entities.find(item => item.id === porter.id)!;
    const only = valid(setPlay(moded, porter.id, { clip: made.id, when: play!.when, mode: 'En colère' }, play!.reaction.id));
    expect(playsOf(only, now).map(({ mode }) => mode)).toEqual(['En colère']);
  });

  it('supprimer une animation retire ce que les ateliers ont écrit pour la jouer, pas ce qui est fait à la main', () => {
    const room = complexeAccueilRoom(), hall = room.entities.find(item => item.id === 'chien-hall')!;
    // The sulk of the demo: played as long as it stays cross.
    const sulk = modePlay(room, hall.modes!, 'Vexé').stay!, done = removeMove(room, hall, sulk);
    if (!('room' in done)) throw new Error(done.uses.join());
    expect([valid(done.room).animations!.clips.some(clip => clip.id === sulk), modePlay(done.room, hall.modes!, 'Vexé').stay]).toEqual([false, undefined]);
    // On a route, it is taken off its stages.
    const cleaner = room.entities.find(item => item.id === 'robot-aspirateur-detour')!, shake = cleaner.route!.legs!.find(leg => leg.play)!.play!;
    const still = removeMove(room, cleaner, shake);
    expect('room' in still && JSON.stringify(valid(still.room)).includes(`"${shake}"`)).toBe(false);
    // By hand: another step beside it.
    const hand = { id: 'main', label: 'À la main', when: [{ on: 'clip-ends' as const, clip: 'autre' }], do: [{ do: 'play' as const, clip: shake }, { do: 'wait' as const, seconds: 1 }], rerun: 'ignore' as const };
    expect(removeMove({ ...room, reactions: [...room.reactions!, hand] }, cleaner, shake)).toEqual({ uses: ['À la main'] });
  });

  it('un mode a son propre trajet : le robot finit son tour, part de sa place sans sauter, et reprend l’autre ensuite', () => {
    const base = setPassage(setPassage(angry(), 'chien', { from: 'Normal', to: 'Furieux', when: { after: 6 } }), 'chien', { from: 'Furieux', to: 'Normal', when: { after: 10 } });
    const room = valid({ ...base, entities: base.entities.map(item => (item.id === 'chien' ? { ...item, companion: undefined, route: { points: [[1, 0, 0]], mode: 'cycle' as const, speed: 1, dwell: 0.5 }, modeTraits: { Furieux: { way: { points: [[0, 0, 1], [-1, 0, 1]], closed: true as const } } } } : item)) });
    const world = new World(room), chien = dog(world.room), home = world.position(chien);
    let last = [...home], leap = 0;
    const walk = (seconds: number) => {
      const seen: number[][] = [];
      for (let t = 0; t < seconds * 30; t++) {
        world.step(0, 0, 1 / 30);
        const now = [...world.position(chien)];
        leap = Math.max(leap, Math.hypot(now[0]! - last[0]!, now[2]! - last[2]!));
        seen.push([now[0]! - home[0], now[2]! - home[2]]);
        last = now;
      }
      return seen;
    };
    const far = (seen: number[][]) => [Math.max(...seen.map(([x]) => x!)), Math.min(...seen.map(([x]) => x!)), Math.max(...seen.map(([, z]) => z!))].map(value => Math.round(value * 10) / 10 + 0);
    const all = walk(21);
    // The end of its first way (there, half a turn, back, half a turn), then the other one, then the first again.
    const parts = [all.slice(0, 7 * 30), all.slice(9 * 30, 15 * 30), all.slice(17 * 30, 21 * 30)].map(far);
    expect(parts).toEqual([[1, 0, 0], [0, -1, 1], [1, 0, 0]]);
    expect(leap).toBeLessThan(0.06);
  });

  it('un slime fait la ronde de son mode', () => {
    const base = roomSchema.parse({
      schemaVersion: complexeAccueilRoom().schemaVersion, id: 'ronde', title: 'Ronde', spawn: [0, 0, 7], links: [],
      entities: [{ id: 'sol', label: 'sol', solid: true, color: '#333333', position: [0, -0.1, 0], size: [16, 0.2, 16] },
        { id: 's', label: 'S', solid: true, color: '#aa3333', position: [0, 0.3, -4], size: [0.6, 0.6, 0.6], slime: { temper: 'curious', sight: 2, speed: 1 } }],
    });
    const two = addMode(base, 's', 'Garde')!.room;
    const room = valid({ ...two, entities: two.entities.map(item => (item.id === 's' ? withTraits(item, 'Garde', { way: { points: [[2, 0, 0]] } }) : item)) });
    const far = (start: string) => { const world = new World(startMode(room, 's', start)); let most = 0; for (let t = 0; t < 300; t++) { world.step(0, 0, 1 / 30); most = Math.max(most, world.position(world.room.entities[1]!)[0]); } return most; };
    expect(far('Normal')).toBeLessThan(0.1);
    expect(far('Garde')).toBeGreaterThan(1.5);
  });

  it('un boss fait de zéro : chaque humeur ajoutée part de la précédente, à un tir ; le boss tout prêt reçoit de quoi tirer', () => {
    const base = roomSchema.parse({
      schemaVersion: complexeAccueilRoom().schemaVersion, id: 'zero', title: 'Zéro', spawn: [0, 0, 4], links: [], settings: { capabilities: { laser: 'start' } },
      entities: [{ id: 'sol', label: 'sol', solid: true, color: '#333333', position: [0, -0.1, 0], size: [16, 0.2, 16] },
        { id: 's', label: 'S', solid: true, color: '#aa3333', position: [0, 0.3, -4], size: [0.6, 0.6, 0.6], slime: { temper: 'curious', sight: 2, speed: 1 } }],
    });
    const slime = (room: Room) => room.entities[1]!;
    let room: Room = base;
    for (const [name, before] of [['Humeur 2', 'Normal'], ['Humeur 3', 'Humeur 2'], ['Humeur 4', 'Humeur 3']] as const) {
      room = addMode(room, 's')!.room;
      const next = nextPassage(room, slime(room), modesOf(room, slime(room))!, name);
      expect(next).toEqual({ from: before, to: name, when: objectTriggers(slime(room), room).find(({ value }) => value === 'shot')!.make() });
      room = setPassage(room, 's', next);
    }
    expect(modePassages(valid(room), 's-modes').passages).toHaveLength(3);
    const ready = slime(valid(layModes(base, 's', 'boss')));
    expect(ready.slime!.laser).toBe('stun');
    expect(['Phase 1', 'Phase 2', 'Phase 3', 'Vaincu'].map(name => ready.modeTraits![name]!.laser)).toEqual([false, undefined, undefined, false]);
  });

  it('le mode de départ joue ses animations dès le début du niveau, et son délai part aussitôt', () => {
    const made = setModePlay(angry(), 'chien', 'Normal', { stay: 'gronde' });
    const world = new World(valid(setPassage(made, 'chien', { from: 'Normal', to: 'Furieux', when: { after: 1 } }))), memory = world.room.entities[1]!.modes!;
    const run = (seconds: number) => { for (let t = 0; t < seconds * 30; t++) world.step(0, 0, 1 / 30); };
    run(0.5);
    expect([world.signalValue(memory), world.animation!.status('gronde')]).toEqual([1, 'playing']);
    run(1);
    expect([world.signalValue(memory), world.animation!.status('gronde')]).toEqual([2, 'idle']);
  });
});
