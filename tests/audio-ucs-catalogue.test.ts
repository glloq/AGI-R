import { syllableBudget } from '../src/apps/sound-editor/timeline-composer';
import { syllables, syllableTiming } from '../src/apps/sound-editor/catalogue/syllables';
import { existsSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { expect, it } from 'vitest';
import { zzfxSamples, ZZFX_PARAMS, ZZFX_RATE } from '../src/audio/zzfx';
import { fullParams, PARAM_INFO } from '../src/apps/sound-editor/zzfx-presets';
import { buildRecipes } from '../src/apps/sound-editor/catalogue/recipes';
import { matches, variant, variantId } from '../src/apps/sound-editor/catalogue/model';
import { CATEGORIES, SUBCATEGORIES } from '../src/apps/sound-editor/catalogue/taxonomy';
import { acousticLabRoom } from '../src/content/maps/acoustic-lab';
import { MAX_SOUND_VARIANTS, readCurrentRoom, type Room } from '../src/content/room';
import { soundsForPlay } from '../src/content/sound-export';

const recipes = buildRecipes();
const room=()=>{const r=acousticLabRoom();return {...r,settings:{},entities:r.entities.map(({soundEvents: _events,...entity})=>{void _events;return entity;})};};
it('UCS-AGIR : 411 recettes ZzFX, toutes les catégories et sous-catégories couvertes, IDs uniques',()=>{
 expect(recipes).toHaveLength(411);
 expect(new Set(recipes.map(e=>variantId(e))).size).toBe(recipes.length);
 expect(new Set(recipes.map(e=>e.label)).size).toBe(recipes.length);
 for(const entry of recipes){
  expect(variantId(entry)).toMatch(/^son-[a-z0-9][a-z0-9-]{0,47}$/);
  expect(entry.label.length).toBeLessThanOrEqual(60);
  expect(entry.kind).toBe('zzfx');
  expect(SUBCATEGORIES[entry.category]).toContain(entry.subcategory);
  expect(entry.bytes).toBeLessThan(200);
 }
 for(const category of Object.keys(CATEGORIES) as (keyof typeof CATEGORIES)[]){
  for(const sub of SUBCATEGORIES[category])expect(recipes.some(e=>e.category===category&&e.subcategory===sub),category+'/'+sub).toBe(true);
 }
 expect(matches(recipes.find(e=>e.id==='z-relay-pick')!,'relay')).toBe(true);
 expect(matches(recipes.find(e=>e.id==='z-relay-pick')!,'électricité relais')).toBe(true);
 expect(matches(recipes.find(e=>e.id==='z-relay-pick')!,'pneumatique')).toBe(false);
 expect(existsSync('public/sound-catalog')).toBe(false);
});
it('UCS-AGIR : recettes déterministes, bornées, PCM distincts et non silencieux',()=>{
 expect(buildRecipes()).toEqual(recipes);
 expect(new Set(recipes.map(e=>JSON.stringify(e.zzfx))).size).toBe(recipes.length);
 const hashes=new Set<string>();
 let minRms=Infinity,maxPeak=0,minPeak=Infinity,maxRms=0,bytes=0,duration=0,maxPcmBytes=0;
 for(const entry of recipes){
  const values=fullParams(entry.zzfx);
  ZZFX_PARAMS.forEach((name,index)=>{
   expect(values[index],entry.id).toBeGreaterThanOrEqual(PARAM_INFO[name].min);
   expect(values[index],entry.id).toBeLessThanOrEqual(PARAM_INFO[name].max);
  });
  const samples=zzfxSamples(entry.zzfx,entry.seed);
  expect(samples.length,entry.id).toBeGreaterThan(100);
  expect(samples.length,entry.id).toBeLessThanOrEqual(ZZFX_RATE*4);
  let peak=0,sum=0;
  for(const x of samples){
   if(!Number.isFinite(x))throw new Error('PCM non fini '+entry.id);
   peak=Math.max(peak,Math.abs(x)); sum+=x*x;
  }
  const rms=Math.sqrt(sum/samples.length);
  minPeak=Math.min(minPeak,peak);maxPeak=Math.max(maxPeak,peak);minRms=Math.min(minRms,rms);maxRms=Math.max(maxRms,rms);
  expect(peak,entry.id).toBeGreaterThan(.01);
  expect(peak,entry.id).toBeLessThanOrEqual(.91);
  expect(rms,entry.id).toBeGreaterThan(.012);
  expect(rms,entry.id).toBeLessThanOrEqual(.46);
  const hash=createHash('sha256').update(Buffer.from(samples.buffer,samples.byteOffset,samples.byteLength)).digest('hex');
  expect(hashes.has(hash),entry.id).toBe(false);hashes.add(hash);
  bytes+=entry.bytes;duration+=entry.seconds;maxPcmBytes=Math.max(maxPcmBytes,samples.byteLength);
 }
 console.log(JSON.stringify({minPeak,maxPeak,minRms,maxRms,bytes,duration,maxPcmBytes,counts:Object.fromEntries(Object.keys(CATEGORIES).map(category=>[category,recipes.filter(e=>e.category===category).length]))}));
});

it('UCS-AGIR : exporte seulement les recettes référencées par la composition utilisée', () => {
  const source = room();
  const first = recipes.find(entry => entry.label === 'Relais attraction')!;
  const second = recipes.find(entry => entry.label === 'Neural Boot hôte prêt')!;
  const unused = recipes.find(entry => entry.label === 'Robot salutation stylisée')!;
  const next: Room = { ...source, settings: {
    soundLibrary: {
      [variantId(first)]: variant(first),
      [variantId(second)]: variant(second),
      [variantId(unused)]: variant(unused),
      'son-import': { label: 'Import manuel', base: 'thud', recipe: { pitch: 1, gain: 1 }, sample: 'snd-0123456789abcdef' },
      'son-composition': { label: 'Montage', base: 'thud', recipe: { pitch: 1, gain: 1 }, parts: [
        { ref: variantId(first) }, { ref: variantId(second), delay: 0.8 },
      ] },
    },
    soundFiles: { 'snd-0123456789abcdef': { label: 'Import manuel', mime: 'audio/ogg', data: 'T2dnUw==', seconds: .5, rate: 24000 } },
    actionSounds: { jump: 'son-composition' },
  } };
  expect(readCurrentRoom(next)).toBeTruthy();
  const played = soundsForPlay(next).room;
  expect(Object.keys(played.settings?.soundLibrary ?? {}).sort()).toEqual(['son-composition', variantId(first), variantId(second)].sort());
  expect(played.settings?.soundLibrary?.[variantId(first)]?.zzfx).toEqual(first.zzfx);
  expect(played.settings?.soundLibrary?.[variantId(second)]?.zzfx).toEqual(second.zzfx);
  expect(played.settings?.soundFiles).toBeUndefined();
  const withImport = soundsForPlay({ ...next, settings: { ...next.settings, actionSounds: { jump: 'son-composition', photo: 'son-import' } } }).room;
  expect(withImport.settings?.soundFiles?.['snd-0123456789abcdef']?.data).toBe('T2dnUw==');
  expect(readCurrentRoom(withImport)).toBeTruthy();
});

it('Parlé : 36 cibles, symboles exacts, mots et export sélectif', () => {
  const spoken = recipes.filter(entry => entry.category === 'PAR');
  expect(SUBCATEGORIES.PAR.map(group => spoken.filter(entry => entry.subcategory === group).length)).toEqual([12,4,3,17]);
  for (const entry of spoken) {
    const [ipa,,word] = entry.label.split(' · ');
    expect(spoken.filter(item => matches(item, ipa!))).toEqual([entry]);
    expect(matches(entry, word!)).toBe(true);
  }
  for (const query of ['é','è','â','ɛ','ɛ̃','œ','œ̃','coeur','pâte','patte']) {
    expect(spoken.filter(entry => matches(entry, query)), query).toHaveLength(1);
  }
  const [first, second] = spoken.map(variantId);
  const source: Room = { ...room(), settings: {
    soundLibrary: { ...Object.fromEntries(spoken.slice(0, 3).map(entry => [variantId(entry), variant(entry)])),
      'son-parle': { label: 'Duo', base: 'thud', recipe: { pitch: 1, gain: 1 }, parts: [
        { ref: first! }, { ref: second!, delay: .2 },
      ] } },
    actionSounds: { jump: 'son-parle' },
  } };
  expect(readCurrentRoom(source)).toBeTruthy();
  const played = soundsForPlay(source).room;
  expect(Object.keys(played.settings!.soundLibrary!).sort()).toEqual(['son-parle', first, second].sort());
  expect(readCurrentRoom(played)).toBeTruthy();
});

it('Parlé : chaque syllabe conserve seulement ses deux sources dans le jeu', () => {
  const byId = new Map(recipes.map(entry => [entry.id, entry]));
  for (const [, attack, vowel] of syllables) {
    const first = byId.get('z-fr-' + attack)!;
    const second = byId.get('z-fr-' + vowel)!;
    const timing = syllableTiming(first.seconds);
    expect(timing.delay - first.seconds).toBeGreaterThanOrEqual(0);
    expect(timing.delay - first.seconds).toBeLessThan(.001);
    const parts = [{ ref: variantId(first) }, { ref: variantId(second), ...timing }];
    const source: Room = { ...room(), settings: {
      soundLibrary: {
        [variantId(first)]: variant(first), [variantId(second)]: variant(second),
        'son-inutilise': variant(first),
        'son-syllabe': { label: 'Syllabe', base: 'chime', recipe: { pitch: 1, gain: 1 }, parts },
      }, actionSounds: { jump: 'son-syllabe' },
    } };
    expect(readCurrentRoom(source)).toBeTruthy();
    const played = soundsForPlay(source).room;
    expect(Object.keys(played.settings!.soundLibrary!).sort()).toEqual(['son-syllabe', variantId(first), variantId(second)].sort());
    expect(played.settings!.soundLibrary!['son-syllabe']!.parts).toEqual(parts);
  }
});

it('Parlé : plafonds de lectures et de variantes, y compris les réutilisations', () => {
  const pair = recipes.filter(entry => ['z-fr-p', 'z-fr-a'].includes(entry.id)).map(entry => ({ ref: variantId(entry), repeat: 1 }));
  const existing = (count: number) => Object.fromEntries(recipes.slice(0, count).map(entry => [variantId(entry), variant(entry)]));
  expect(syllableBudget([...pair, { ref: 'click', repeat: 15 }, { ref: 'thud', repeat: 15 }])).toBe('');
  expect(syllableBudget([...pair, { ref: 'click', repeat: 16 }, { ref: 'thud', repeat: 15 }])).toContain('Limite');
  expect(syllableBudget([...pair, ...pair], existing(MAX_SOUND_VARIANTS - 3))).toBe('');
  expect(syllableBudget(pair, existing(MAX_SOUND_VARIANTS - 2))).toContain('pleine');
  expect(syllableBudget(pair, existing(MAX_SOUND_VARIANTS - 2), variantId(recipes[0]!))).toBe('');
});

it('Parlé : le montage pa, pi, pou partage son attaque et écarte les essais', () => {
  const wanted = ['p', 'a', 'i', 'ou'];
  const entries = [...wanted, 'ch', 'u'].map(id => recipes.find(entry => entry.id === 'z-fr-' + id)!);
  const refs = entries.map(variantId);
  const parts = [1, 2, 3].flatMap((index, pair) => [
    { ref: refs[0]!, delay: pair * .3 },
    { ref: refs[index]!, delay: pair * .3 + syllableTiming(entries[0]!.seconds).delay, gain: .75 },
  ]);
  const source: Room = { ...room(), settings: {
    soundLibrary: { ...Object.fromEntries(entries.map(entry => [variantId(entry), variant(entry)])),
      'son-suite': { label: 'Suite', base: 'chime', recipe: { pitch: 1, gain: 1 }, parts } },
    actionSounds: { jump: 'son-suite' },
  } };
  expect(readCurrentRoom(source)).toBeTruthy();
  const played = soundsForPlay(source).room;
  expect(readCurrentRoom(played)).toBeTruthy();
  const bank = played.settings!.soundLibrary!;
  expect(Object.keys(bank).sort()).toEqual(['son-suite', ...refs.slice(0, wanted.length)].sort());
  expect(bank['son-suite']!.parts).toEqual(parts);
  expect(played.settings?.soundFiles).toBeUndefined();
});
