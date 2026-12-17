import { expect, it } from 'vitest';
import { adjustEnvelope } from '../src/apps/sound-editor/zzfx-envelope';
import { ZZFX_DEFAULTS, ZZFX_PARAMS, zzfxSamples } from '../src/audio/zzfx';
import {
  compactParams, fullParams, mutate, PARAM_INFO, parseZzfxCode, presetOf, PRESET_FAMILIES, readFavourites, saveFavourite, zzfxCode,
} from '../src/apps/sound-editor/zzfx-presets';

it('A3 : chaque famille donne un préréglage déterministe, dans les bornes, audible', () => {
  for (const family of PRESET_FAMILIES) {
    const one = presetOf(family, 42);
    expect(presetOf(family, 42)).toEqual(one);
    ZZFX_PARAMS.forEach((name, index) => {
      expect(one[index]).toBeGreaterThanOrEqual(PARAM_INFO[name].min);
      expect(one[index]).toBeLessThanOrEqual(PARAM_INFO[name].max);
    });
    const samples = zzfxSamples(one);
    expect(samples.length, family.id).toBeGreaterThan(100);
    expect(samples.some(value => Math.abs(value) > 0.05), family.id).toBe(true);
  }
});

it('A3 : les mutations respectent les verrous, et leur force', () => {
  const base = presetOf(PRESET_FAMILIES.find(family => family.id === 'moteur')!, 3);
  const locked = new Set(['frequency', 'release'] as const);
  const distance = (a: readonly number[]) => a.reduce((sum, value, index) => sum + Math.abs(value - base[index]!) / (PARAM_INFO[ZZFX_PARAMS[index]!].max - PARAM_INFO[ZZFX_PARAMS[index]!].min), 0);
  let light = 0;
  let strong = 0;
  for (let seed = 1; seed <= 30; seed++) {
    const soft = mutate(base, 'legere', locked, seed);
    const hard = mutate(base, 'importante', locked, seed);
    for (const next of [soft, hard]) {
      expect(next[2]).toBe(base[2]);
      expect(next[5]).toBe(base[5]);
    }
    light += distance(soft);
    strong += distance(hard);
  }
  expect(strong).toBeGreaterThan(light * 3);
});

it('A3 : forme compacte (défauts en null, fin retirée), code ZzFX aller-retour', () => {
  const values = fullParams([1, 0, 440, 0, 0.1]);
  const compact = compactParams(values);
  expect(compact).toEqual([null, 0, 440, null, 0.1]);
  expect(fullParams(compact)).toEqual(values);
  expect(fullParams([]).length).toBe(ZZFX_DEFAULTS.length);
  const code = zzfxCode(compact);
  expect(code).toBe('zzfx(...[,0,440,,.1])');
  expect(parseZzfxCode(code)).toEqual(compact);
  expect(parseZzfxCode('zzfx(...[1,.05,220,0,0,.1,,,,,,,,,,,,,,,,,,,])')).toBeUndefined();
  expect(parseZzfxCode('[1,alert(1)]')).toBeUndefined();
});

it('A3 : favoris de l’auteur gardés dans ce navigateur, sans doublon de nom', () => {
  const memory = new Map<string, string>();
  const storage = { getItem: (key: string) => memory.get(key) ?? null, setItem: (key: string, value: string) => { memory.set(key, value); } };
  saveFavourite({ label: 'A', params: [1] }, storage);
  saveFavourite({ label: 'B', params: [2] }, storage);
  saveFavourite({ label: 'A', params: [3] }, storage);
  expect(readFavourites(storage)).toEqual([{ label: 'A', params: [3] }, { label: 'B', params: [2] }]);
  expect(readFavourites({ getItem: () => 'pas du json' })).toEqual([]);
});

it('Enveloppe : les poignées bornent le segment choisi sans étirer les autres', () => {
  const values = fullParams(undefined);
  const at = (data: readonly number[], key: typeof ZZFX_PARAMS[number]) => data[ZZFX_PARAMS.indexOf(key)];
  const attack = adjustEnvelope(values, 'attack', 10, -1);
  expect(at(attack, 'attack')).toBe(PARAM_INFO.attack.max);
  expect(at(attack, 'release')).toBe(at(values, 'release'));
  expect(at(attack, 'sustainVolume')).toBe(at(values, 'sustainVolume'));
  const decline = adjustEnvelope(attack, 'decay', 0.071, -0.26);
  expect(at(decline, 'decay')).toBe(0.07);
  expect(at(decline, 'sustainVolume')).toBe(0.74);
  const hold = adjustEnvelope(decline, 'sustain', -10);
  expect(at(hold, 'sustain')).toBe(0);
  expect(at(hold, 'decay')).toBe(0.07);
  expect(values).toEqual(ZZFX_DEFAULTS);
});
