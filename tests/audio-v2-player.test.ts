import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { SoundPlayer, type LoopLevel } from '../src/audio/sound-player';
import { AUDIO_PROFILES } from '../src/content/audio-profiles';
import { resetAudioContext } from '../src/audio/context';
import { fakeAudioContext } from './fake-audio';

let audio: ReturnType<typeof fakeAudioContext>;
beforeEach(() => {
  resetAudioContext();
  audio = fakeAudioContext();
  vi.stubGlobal('AudioContext', audio.FakeContext);
});
afterEach(() => vi.unstubAllGlobals());

const player = (profile: keyof typeof AUDIO_PROFILES = 'ultra-low') => new SoundPlayer(() => true, undefined, undefined, Math.random, { profile: AUDIO_PROFILES[profile] });

it('A1 : le plafond de sons déclenchés est celui du profil du niveau', () => {
  const sounds = player('ultra-low');
  for (let index = 0; index < 12; index++) sounds.play('thud', index * 200, 1, undefined, false, { source: `p${index}` });
  expect(sounds.effectsPlaying).toBe(AUDIO_PROFILES['ultra-low'].effects);
  expect(sounds.dropped).toBe(0);
});

it('A2 : une confirmation ne cède pas la place à une machine ; un indice joue toujours', () => {
  const sounds = player('ultra-low');
  for (let index = 0; index < 8; index++) sounds.play('success', index * 200);
  expect(sounds.effectsPlaying).toBe(8);
  // A machine (P3) finds only confirmations (P1): refused, counted.
  sounds.play('thud', 5000);
  expect(sounds.dropped).toBe(1);
  // Another confirmation takes the place of the oldest one.
  sounds.play('success', 6000);
  expect(sounds.dropped).toBe(1);
  expect(sounds.effectsPlaying).toBe(8);
  // A clue (P0) fills every place; another clue still plays, past the cap if it must.
  for (let index = 0; index < 9; index++) sounds.play('detect', 7000 + index * 200, 1, undefined, false, { priority: 0, source: `c${index}` });
  expect(sounds.effectsPlaying).toBe(9);
  expect(sounds.dropped).toBe(1);
});

it('A1 : l’écart entre deux mêmes sons dépend de la source et de la priorité', () => {
  const sounds = player('standard');
  expect(sounds.play('thud', 0, 1, undefined, false, { source: 'a' })).toBe(true);
  // Same source within 90 ms (P3): merged.
  expect(sounds.play('thud', 50, 1, undefined, false, { source: 'a' })).toBe(false);
  // Other sources: up to three within the gap, then merged.
  expect(sounds.play('thud', 50, 1, undefined, false, { source: 'b' })).toBe(true);
  expect(sounds.play('thud', 60, 1, undefined, false, { source: 'c' })).toBe(true);
  expect(sounds.play('thud', 70, 1, undefined, false, { source: 'd' })).toBe(false);
  // A confirmation (P1) comes back after 40 ms, and is never merged across sources.
  expect(sounds.play('success', 0)).toBe(true);
  expect(sounds.play('success', 45)).toBe(true);
  for (const source of ['x', 'y', 'z', 'w']) expect(sounds.play('unlock', 100, 1, undefined, false, { source })).toBe(true);
  // A gap of 0 never merges.
  const free = new SoundPlayer(() => true, undefined, undefined, Math.random, { gapMs: { 3: 0 } });
  expect(free.play('thud', 0)).toBe(true);
  expect(free.play('thud', 0)).toBe(true);
});

it('A1 : les boucles en fondu comptent dans le plafond (aucun dépassement)', () => {
  const sounds = player('low-spec');
  const cap = AUDIO_PROFILES['low-spec'].loops;
  const level = (id: string, gain: number): LoopLevel => ({ id, kind: 'machine', gain, muffled: false });
  let peak = 0;
  // Twelve machines in a row; R-01 walks past them: the loudest four change every step.
  for (let step = 0; step < 60; step++) {
    const levels = Array.from({ length: 12 }, (_, index) => level(`m${index}`, Math.max(0, 1 - Math.abs(index - step / 5) / 2)));
    sounds.loops(levels);
    audio.advance(0.2);
    peak = Math.max(peak, sounds.loopsSounding, audio.sources.filter(source => source.loop && source.started && !source.ended).length);
  }
  expect(peak).toBeLessThanOrEqual(cap);
  // A clue's loop (P0) goes first, however faint.
  sounds.loops([level('a', 0.9), level('b', 0.8), level('c', 0.7), level('d', 0.6), { ...level('indice', 0.05), priority: 0 }]);
  expect(Object.keys(sounds.loopGains).sort()).toEqual(['a', 'b', 'c', 'indice']);
  sounds.dispose();
});

it('A1 : un seul contexte audio partagé, fermé par le dernier utilisateur', () => {
  const one = player();
  const two = player();
  one.play('click', 0);
  two.play('thud', 0);
  expect(audio.counts.contexts).toBe(1);
  one.dispose();
  expect(audio.counts.closed).toBe(0);
  two.dispose();
  expect(audio.counts.closed).toBe(1);
});

it('A1 : les voix libérées se déconnectent (pas de nœud vivant après la fin)', () => {
  const sounds = player('standard');
  for (let index = 0; index < 50; index++) sounds.play(index % 2 ? 'thud' : 'door-open', index * 300);
  audio.advance(30);
  sounds.loops([{ id: 'a', kind: 'eau', gain: 0.5, muffled: false }]);
  sounds.loops([]);
  audio.advance(5);
  sounds.loops([]);
  expect(sounds.effectsPlaying).toBe(0);
  expect(sounds.loopsSounding).toBe(0);
  sounds.dispose();
  // Only the destination stays (the master and the shared nodes are unhooked at dispose).
  expect(audio.counts.alive).toBeLessThanOrEqual(1);
});

it('A7 : les trajets des sons continus ne sont refaits que si R-01 bouge ou si une porte change', async () => {
  const { LoopHearing } = await import('../src/audio/loop-hearing');
  const { acousticLabRoom } = await import('../src/content/maps/acoustic-lab');
  const { soundBarriers, soundPath } = await import('../src/audio/occlusion');
  const room = acousticLabRoom();
  const sources = room.entities.filter(entity => entity.soundLoop);
  const barriers = soundBarriers(room.entities);
  let openDoors = false;
  const hearing = new LoopHearing(sources, barriers, () => openDoors);
  expect(hearing.update([8, 0.4, 9.5])).toBe(true);
  expect(hearing.update([8.1, 0.4, 9.5])).toBe(false);
  expect(hearing.update([8.2, 0.4, 9.6])).toBe(false);
  // The same as worked out from scratch where it was last computed.
  const first = soundPath(sources[0]!, [8, 0.4, 9.5], barriers, () => false);
  expect(hearing.gains[0]).toBeCloseTo(first.gain, 5);
  openDoors = true;
  expect(hearing.update([8.2, 0.4, 9.6])).toBe(true);
  expect(hearing.update([8.6, 0.4, 9.6])).toBe(true);
  expect([hearing.computed, hearing.kept]).toEqual([3, 2]);
});

it('A7 : une boucle qui sonne garde sa place face à une à peine plus forte (pas de va-et-vient)', () => {
  const sounds = player('ultra-low');
  const level = (id: string, gain: number): LoopLevel => ({ id, kind: 'machine', gain, muffled: false });
  // Two loops at once in this profile: a and b sound.
  sounds.loops([level('a', 0.5), level('b', 0.5), level('c', 0.3)]);
  expect(Object.keys(sounds.loopGains).sort()).toEqual(['a', 'b']);
  // c gets 10 % louder than b: b keeps its place; twice as loud, c takes it.
  sounds.loops([level('a', 0.5), level('b', 0.5), level('c', 0.55)]);
  expect(Object.keys(sounds.loopGains).sort()).toEqual(['a', 'b']);
  sounds.loops([level('a', 0.5), level('b', 0.5), level('c', 1)]);
  expect(Object.keys(sounds.loopGains).sort()).toEqual(['a', 'c']);
  // A new loop needs twice the silence threshold to start; one sounding fades only below it.
  const quiet = player('standard');
  quiet.loops([level('x', 0.008)]);
  expect(quiet.loopsSounding).toBe(0);
  quiet.loops([level('x', 0.02)]);
  quiet.loops([level('x', 0.008)]);
  expect(Object.keys(quiet.loopGains)).toEqual(['x']);
  sounds.dispose();
  quiet.dispose();
});
