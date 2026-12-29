import { expect, it } from 'vitest';
import { FLOOR_GRAINS, floorGrain, GRAIN_METRES } from '../src/audio/floor-grain';
import { bumpSettings, knockSettings, sizePitch } from '../src/audio/impacts';
import { MATTERS, METALS, metalShape } from '../src/audio/matter';
import { ROLL_FULL_SPEED, ROLL_RECIPES, rubRing } from '../src/audio/rolling';
import { SCRAPE_RECIPES, scrapeLevel } from '../src/audio/scrape';
import { SOUND_FAMILIES } from '../src/content/material-sounds';
import { MAX_SOUND_LAYERS } from '../src/content/sound-cues';

const tones = (layers: ReturnType<typeof knockSettings>['layers']) => layers!.flatMap(layer => 'wave' in layer ? [layer] : []);
const contact = (layers: ReturnType<typeof knockSettings>['layers']) => layers!.flatMap(layer => 'wave' in layer ? [] : [layer])[0]!;

it('matières : une seule table fait le choc, le roulement et le frottement de chaque famille, sans aigu', () => {
  for (const table of [MATTERS, FLOOR_GRAINS, ROLL_RECIPES, SCRAPE_RECIPES]) expect(Object.keys(table).sort()).toEqual([...SOUND_FAMILIES].sort());
  for (const { ring, contact: { top }, rattle = [] } of [...Object.values(MATTERS), ...Object.values(METALS)]) {
    // The Lab's sounds hold this many layers: a knock must fit when it is copied into a level.
    expect(1 + ring.length + rattle.length).toBeLessThanOrEqual(MAX_SOUND_LAYERS);
    expect(Math.max(top, ...ring.map(([hz]) => hz))).toBeLessThan(2500);
    expect(ring.map(([hz]) => hz)).toEqual(ring.map(([hz]) => hz).sort((a, b) => a - b));
  }
  for (const family of SOUND_FAMILIES) {
    MATTERS[family].ring.slice(0, 3).forEach(([hz], index) => expect(rubRing(family, index)!.hz).toBe(hz));
    // Every contact is a filtered noise with its top said: none hisses up to 20 kHz.
    expect(contact(knockSettings(family).layers).filter).toBe('lowpass');
  }
});

it('matières : un choc faible ou sur du mou est plus sourd, un petit objet plus aigu qu’un gros', () => {
  const hard = knockSettings('metal', 1).layers, weak = knockSettings('metal', 0.3).layers, soft = knockSettings('metal', 1, { on: 'carpet' }).layers;
  for (const duller of [weak, soft]) {
    expect(contact(duller).cutoff).toBeLessThan(contact(hard).cutoff);
    expect(tones(duller).at(-1)!.gain).toBeLessThan(tones(hard).at(-1)!.gain / 2);
    expect(tones(duller)[0]!.gain).toBe(tones(hard)[0]!.gain);
  }
  expect(sizePitch(undefined)).toBe(1);
  expect(sizePitch([0.4, 0.4, 0.4])).toBeCloseTo(1);
  expect(sizePitch([0.1, 0.1, 0.1])).toBe(1.4);
  expect(sizePitch([2, 2, 2])).toBe(0.7);
  expect(tones(bumpSettings('wood', undefined, 1, { size: [0.2, 0.2, 0.2] }).layers)[0]!.from).toBeGreaterThan(tones(bumpSettings('wood').layers)[0]!.from);
});

it('matières : la forme d’un objet de métal dit son choc, la grille cliquette, deux chocs ne sont jamais tout à fait pareils', () => {
  expect(metalShape(undefined)).toBe('sheet');
  expect(metalShape([1, 1, 0.03])).toBe('sheet');
  expect(metalShape([0.6, 1.8, 0.5])).toBe('hollow');
  expect(metalShape([0.08, 2, 0.08])).toBe('tube');
  expect(metalShape([0.15, 0.15, 0.2])).toBe('solid');
  const heard = [[1, 1, 0.03], [0.6, 1.8, 0.5], [0.08, 2, 0.08], [0.15, 0.15, 0.2]].map(size => JSON.stringify(knockSettings('metal', 1, { size }).layers));
  expect(new Set(heard).size).toBe(4);
  expect(knockSettings('metal', 1, { metal: 'tube' }).layers).not.toEqual(knockSettings('metal').layers);
  expect(knockSettings('grate').layers!.filter(layer => !('wave' in layer))).toHaveLength(3);
  expect(knockSettings('wood', 1, { strike: 0.2 }).layers).not.toEqual(knockSettings('wood', 1, { strike: 0.7 }).layers);
});

it('matières : le relief d’un sol boucle sans couture, avec ses joints à leur distance', () => {
  const rate = 16_000;
  const relief = floorGrain('tile', rate, ROLL_FULL_SPEED);
  expect(relief.length).toBe(Math.round(GRAIN_METRES * rate / ROLL_FULL_SPEED));
  expect(floorGrain('tile', rate, ROLL_FULL_SPEED)).toEqual(relief);
  for (const { joint } of Object.values(FLOOR_GRAINS)) if (joint) expect(GRAIN_METRES / joint[0]).toBeCloseTo(Math.round(GRAIN_METRES / joint[0]));
  // The strongest sample of each 30 cm is its joint: 14 of them along the 4.2 m.
  const step = relief.length / 14;
  const loud = Array.from({ length: 14 }, (_, k) => Math.max(...relief.slice(Math.max(0, Math.round((k - 0.1) * step)), Math.round((k + 0.2) * step))));
  const between = Math.max(...Array.from({ length: 14 }, (_, k) => Math.max(...relief.slice(Math.round((k + 0.3) * step), Math.round((k + 0.8) * step)))));
  expect(Math.min(...loud)).toBeGreaterThan(0.3);
  expect(loud.filter(level => level > between).length).toBeGreaterThan(7);
  for (const floor of SOUND_FAMILIES) expect(Math.max(...floorGrain(floor, rate, ROLL_FULL_SPEED).map(Math.abs))).toBeLessThan(2.5);
});

it('matières : un objet mou frotte plus sourd qu’un objet dur sur le même sol', () => {
  expect(scrapeLevel('concrete', 0.4, 1, 'carpet').cutoff).toBeLessThan(scrapeLevel('concrete', 0.4, 1, 'metal').cutoff);
});
