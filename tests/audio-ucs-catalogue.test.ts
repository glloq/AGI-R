import { existsSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { expect, it } from 'vitest';
import { zzfxSamples, ZZFX_PARAMS, ZZFX_RATE } from '../src/audio/zzfx';
import { fullParams, PARAM_INFO } from '../src/apps/sound-editor/zzfx-presets';
import { buildRecipes } from '../src/apps/sound-editor/catalogue/recipes';
import { matches, variant, variantId } from '../src/apps/sound-editor/catalogue/model';
import { CATEGORIES, SUBCATEGORIES } from '../src/apps/sound-editor/catalogue/taxonomy';
import { acousticLabRoom } from '../src/content/maps/acoustic-lab';
import { readCurrentRoom, type Room } from '../src/content/room';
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
