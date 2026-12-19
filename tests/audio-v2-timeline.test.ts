import { groupPositions, groupProblem } from '../src/apps/sound-editor/timeline-group';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { SoundPlayer } from '../src/audio/sound-player';
import { resetAudioContext } from '../src/audio/context';
import { AUDIO_PROFILES } from '../src/content/audio-profiles';
import { soundBankIssues } from '../src/content/sound-bank';
import { roomSchema } from '../src/content/room-migrations';
import { acousticLabRoom } from '../src/content/maps/acoustic-lab';
import { soundsForPlay } from '../src/content/sound-export';
import { alignClipStart, clipsOverlap, compactPart, partsFrom, partsSeconds, repeatToFit, soundSeconds } from '../src/apps/sound-editor/timeline-composer';
import { fakeAudioContext } from './fake-audio';

let audio: ReturnType<typeof fakeAudioContext>;
beforeEach(() => {
  resetAudioContext();
  audio = fakeAudioContext();
  vi.stubGlobal('AudioContext', audio.FakeContext);
});
afterEach(() => vi.unstubAllGlobals());

const recipe = { pitch: 1, gain: 1 };

it('Ligne de temps : une piste nomme un son du moteur ou du niveau, se répète, le tout borné', () => {
  expect(soundBankIssues({ 'son-a': { parts: [{ ref: 'click', repeat: 4, every: 0.1 }, { ref: 'thud', delay: 0.2 }] } } as never)).toEqual([]);
  expect(soundBankIssues({ 'son-a': { parts: [{ ref: 'son-absent' }] } } as never)[0]?.message).toMatch(/introuvable/);
  expect(soundBankIssues({ 'son-a': { parts: [{ ref: 'click', repeat: 16 }, { ref: 'thud', repeat: 16 }, { ref: 'lamp', repeat: 2 }] } } as never)[0]?.message).toMatch(/au plus 32/);
  const room = acousticLabRoom();
  const parsed = roomSchema.parse({ ...room, settings: { ...room.settings, soundLibrary: { ...room.settings?.soundLibrary,
    'son-cadence': { label: 'Cadence', base: 'thud', recipe, parts: [{ ref: 'click', repeat: 4, every: 0.125 }, { ref: 'son-verin-arret', delay: 0.5 }] },
  }, actionSounds: { push: 'son-cadence' } } } as never);
  expect(() => roomSchema.parse({ ...parsed, settings: { ...parsed.settings, soundLibrary: { ...parsed.settings?.soundLibrary, 'son-x': { label: 'X', base: 'click', recipe, parts: [{ ref: 'click', repeat: 17 }] } } } })).toThrow();
  // The export keeps the composite and the level's sound it plays; an engine cue needs nothing.
  const library = soundsForPlay(parsed).room.settings?.soundLibrary ?? {};
  expect(library).toHaveProperty('son-cadence');
  expect(library).toHaveProperty('son-verin-arret');
});

it('Ligne de temps : durée des pistes et forme gardée sans valeurs par défaut', () => {
  const room = acousticLabRoom();
  expect(soundSeconds(room, 'click')).toBeCloseTo(0.03, 3);
  const parts = [compactPart({ ref: 'click', delay: 0, gain: 1, pitch: 1, repeat: 4, every: 0.25 }), compactPart({ ref: 'thud', delay: 0.5, gain: 0.5, pitch: 2, repeat: 1, every: 0.25 })];
  expect(parts).toEqual([{ ref: 'click', repeat: 4, every: 0.25 }, { ref: 'thud', delay: 0.5, gain: 0.5, pitch: 2 }]);
  // The last click starts at 0.75 s and lasts 0.03 s; the thud ends at 0.5 + 0.18 / 2.
  expect(partsSeconds(room, parts)).toBeCloseTo(0.78, 3);
});

it('Ligne de temps : le joueur programme chaque répétition à son heure, sons du moteur compris', () => {
  const bank = {
    'son-cadence': { label: 'Cadence', base: 'thud', recipe, parts: [{ ref: 'click', repeat: 4, every: 0.125 }, { ref: 'thud', delay: 0.5 }] },
  };
  const sounds = new SoundPlayer(() => true, undefined, bank as never, Math.random, { profile: AUDIO_PROFILES.standard });
  const oscillators = audio.counts.oscillators;
  expect(sounds.play('son-cadence', 0)).toBe(true);
  // Four clicks (one tone layer each) and the thud (noise).
  expect(audio.counts.oscillators - oscillators).toBe(4);
  const starts = audio.sources.map(source => (source as { startedAt?: number }).startedAt).filter((at): at is number => at !== undefined).sort((a, b) => a - b);
  expect(starts.length).toBeGreaterThanOrEqual(5);
  const first = starts[0]!;
  expect(starts.map(at => Math.round((at - first) * 1000))).toEqual(expect.arrayContaining([0, 125, 250, 375, 500]));
  sounds.dispose();
});

it('Le catalogue conserve les familles du Lab et masque les dépendances circulaires', async () => {
  const { composerGroups } = await import('../src/apps/sound-editor/composer-catalogue');
  const room = acousticLabRoom();
  const next = roomSchema.parse({ ...room, settings: { ...room.settings, soundLibrary: { ...room.settings?.soundLibrary,
    'son-a': { label: 'Montage', base: 'click', recipe, parts: [{ ref: 'click' }] },
    'son-b': { label: 'Dépendant', base: 'click', recipe, parts: [{ ref: 'son-a' }] },
    'son-c': { label: 'Autre', base: 'click', recipe, parts: [{ ref: 'click' }] },
  } } });
  const groups = composerGroups(next, { click: 'Clic' } as Record<import('../src/audio/cues').Cue, string>, [{ label: 'Robot', cues: ['click'] }], 'son-a');
  expect(groups[0]).toEqual({ label: 'Robot', entries: [{ ref: 'click', label: 'Clic' }] });
  expect(groups.find(group => group.label === 'Compositions')?.entries.map(entry => entry.ref)).toContain('son-c');
  const refs = groups.flatMap(group => group.entries.map(entry => entry.ref));
  expect(refs).not.toContain('son-a');
  expect(refs).not.toContain('son-b');
});

it('Compositeur : les silences entre répétitions peuvent recevoir un autre bloc', () => {
  const pattern = { delay: 0, repeat: 3, every: 0.5 };
  expect(clipsOverlap(pattern, 0.2, { delay: 0.2, repeat: 1, every: 0 }, 0.2)).toBe(false);
  expect(clipsOverlap(pattern, 0.2, { delay: 0.45, repeat: 1, every: 0 }, 0.2)).toBe(true);
  expect(clipsOverlap(pattern, 0.2, { delay: 1.15, repeat: 1, every: 0 }, 0.2)).toBe(true);
});

it('Compositeur : la piste est conservée dans le niveau et retirée de l’export joueur', () => {
  const room = acousticLabRoom();
  const parts = [{ ref: 'click', lane: 0 }, { ref: 'thud', delay: 0.5, lane: 0 }];
  const parsed = roomSchema.parse({ ...room, settings: { ...room.settings, soundLibrary: { ...room.settings?.soundLibrary,
    'son-piste': { label: '-', base: 'thud', recipe, parts },
  }, actionSounds: { push: 'son-piste' } } });
  expect(parsed.settings?.soundLibrary?.['son-piste']?.parts).toEqual(parts);
  expect(soundsForPlay(parsed).room.settings?.soundLibrary?.['son-piste']?.parts).toEqual([{ ref: 'click' }, { ref: 'thud', delay: 0.5 }]);
});

it('Répéter dans la fenêtre : borne sur la fin réelle, pas seulement sur le dernier départ', () => {
  expect(repeatToFit(0.5, 0.5, 0.5, 2, 32)).toBe(3);
  expect(repeatToFit(0.5, 0.5, 0.501, 2, 32)).toBe(2);
  expect(repeatToFit(0, 0.1, 0.03, 30, 32)).toBe(16);
  expect(repeatToFit(0, 0.1, 0.03, 30, 4)).toBe(4);
  expect(repeatToFit(3, 0.5, 0.1, 2, 32)).toBe(0);
});

it('Départ d’écoute : saute les attaques antérieures et conserve les silences restants', () => {
  const parts = [{ ref: 'click' as const, repeat: 6, every: 0.25 }, { ref: 'thud' as const, delay: 0.75 }];
  const shifted = partsFrom(parts, 0.6);
  expect(shifted.map(hit => [hit.ref, hit.repeat, hit.delay?.toFixed(2)])).toEqual([['click', 3, '0.15'], ['thud', 1, '0.15']]);
  expect(partsFrom(parts, 0.75)).toEqual([{ ref: 'click', repeat: 3, every: 0.25, delay: 0 }, { ref: 'thud', delay: 0, repeat: 1 }]);
  expect(partsFrom(parts, 2)).toEqual([]);
});

it('Transport Lab : le lecteur ne ferme ni le contexte emprunté ni le contexte partagé', async () => {
  const audition = new AudioContext();
  const game = new SoundPlayer(() => true);
  expect(game.play('click')).toBe(true);
  const transport = new SoundPlayer(() => true, undefined, undefined, undefined, { transportContext: audition });
  expect(transport.play('click')).toBe(true);
  expect(audio.counts.contexts).toBe(2);
  transport.dispose();
  expect(audio.counts.closed).toBe(0);
  await audition.close();
  expect(audio.counts.closed).toBe(1);
  game.dispose();
  expect(audio.counts.closed).toBe(2);
});

it('Coupe sur une copie de lecture : même buffer, offset et longueur réduite, sans nœud de fondu', async () => {
  const part = { ref: 'son-bip' as const, trim: 0.25, fadeIn: 0.1, fadeOut: 0.2 };
  const bank = {
    'son-bip': { base: 'click' as const, recipe, zzfx: [1, 0, 330, 0.01, 0.24, 0.05] },
    'son-montage': { base: 'click' as const, recipe, parts: [part, { ref: 'son-bip' as const, delay: 0.5 }] },
  };
  const sounds = new SoundPlayer(() => true, undefined, bank);
  await sounds.prepare();
  expect(sounds.play('son-montage')).toBe(true);
  const [cut, uncut] = audio.sources;
  expect(cut?.buffer).toBe(uncut?.buffer);
  const seconds = (cut?.buffer as AudioBuffer).duration;
  expect(cut?.offset).toBeCloseTo(seconds * 0.25, 6);
  expect(cut?.playFor).toBeCloseTo(seconds * 0.75, 6);
  expect(uncut?.offset).toBeUndefined();
  expect(soundBankIssues(bank)).toEqual([]);
  expect(soundBankIssues({ 'son-montage': { parts: [{ ref: 'click', fadeIn: 0.2 }] } })).toEqual([]);
});

it('Coupe sur une recette intégrée : reprend à la bonne fréquence et arrête les couches', () => {
  const cue = { ...recipe, layers: [{ wave: 'sine' as const, gain: 0.2, from: 200, to: 600, seconds: 1 }] };
  const bank = {
    'son-montage': { base: 'click' as const, recipe, parts: [{ ref: 'click' as const, trim: 0.25, fadeOut: 0.25 }] },
  };
  const sounds = new SoundPlayer(() => true, { click: cue }, bank);
  expect(sounds.play('son-montage')).toBe(true);
  const oscillator = audio.sources[0]!;
  expect(oscillator.frequency.value).toBe(300);
  expect(oscillator.stopAt! - oscillator.startedAt!).toBeCloseTo(0.75, 6);
  sounds.dispose();
  expect(audio.counts.alive).toBe(1); // Only the destination survives.
});

it('Compositeur : aimante au bord le plus proche sans rogner l’alignement à l’export', () => {
  expect(alignClipStart(.181, .25, [.1841], .016, false)).toEqual({ at: .185, anchor: .1841 });
  expect(alignClipStart(.244, .25, [.23], .02, false)).toEqual({ at: .25, anchor: .25 });
  expect(alignClipStart(.18, .25, [.1841], .016, true)).toEqual({ at: .18, anchor: undefined });
  expect(alignClipStart(4.02, .25, [4], .05, false).anchor).toBeUndefined();
});

it('Groupe : rang des pistes, millisecondes, collision sur une répétition et historique atomique', () => {
  const rows = [0, 2, 5, 8];
  const a = { lane: 0, delay: 0, repeat: 1, every: .25 };
  const b = { lane: 5, delay: .023, repeat: 2, every: .25 };
  const other = { lane: 8, delay: .773, repeat: 1, every: .25 };
  const tracks = [a, b, other];
  const plan = (delta: number, vertical: number) => groupPositions([a,b], rows, delta, vertical);
  const check = (moves: ReturnType<typeof plan>, redo = true) =>
    groupProblem(tracks, rows, moves, 4, (x, y) => clipsOverlap(x, .02, y, .02), redo);
  const moves = plan(.5, 1);
  expect(moves.map(m => m.after)).toEqual([{ lane: 2, delay: .5 }, { lane: 8, delay: .523 }]);
  expect(check(moves)).toBe('Chevauchement');
  expect(check(plan(.5, 2))).toBe('Hors des pistes');
  expect(check(plan(-.01, 0))).toBe('Départ hors limites');
  expect(check(plan(3.99, 0))).toBe('Départ hors limites');
  expect([a.delay, b.delay]).toEqual([0, .023]);
  other.delay = .7;
  expect(check(moves)).toBe('');
  for (const move of moves) Object.assign(move.clip, move.after);
  expect(check(moves, false)).toBe('');
  other.lane = 5;
  other.delay = .273;
  expect(check(moves, false)).toBe('Chevauchement');
  expect([a.delay, b.delay]).toEqual([.5, .523]);
});
