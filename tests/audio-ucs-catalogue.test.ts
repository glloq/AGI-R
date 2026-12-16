import { existsSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { expect, it } from 'vitest';
import { zzfxSamples, ZZFX_PARAMS, ZZFX_RATE } from '../src/audio/zzfx';
import { fullParams, PARAM_INFO } from '../src/apps/sound-editor/zzfx-presets';
import { buildRecipes } from '../src/apps/sound-editor/catalogue/recipes';
import { addEntry, matches, variantId } from '../src/apps/sound-editor/catalogue/model';
import { CATEGORIES, SUBCATEGORIES } from '../src/apps/sound-editor/catalogue/taxonomy';
import { acousticLabRoom } from '../src/content/maps/acoustic-lab';
import { readCurrentRoom, MAX_SOUND_VARIANTS, type Room } from '../src/content/room';
import { soundsForPlay } from '../src/content/sound-export';
import type { VariantId } from '../src/content/sound-cues';

const recipes = buildRecipes();
const room=()=>{const r=acousticLabRoom();return {...r,settings:{},entities:r.entities.map(({soundEvents: _events,...entity})=>{void _events;return entity;})};};
it('UCS-AGIR : 375 recettes ZzFX, toutes les catégories et sous-catégories couvertes, IDs uniques',()=>{
 expect(recipes).toHaveLength(375);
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
it('UCS-AGIR : ajout ciblé, schéma et export existants, sans écrasement ni fichier audio',()=>{
 const firstRecipe=recipes[0]!,secondRecipe=recipes.at(-1)!;
 const source=room();
 const first=addEntry(source,firstRecipe);
 const next=addEntry(first,secondRecipe);
 expect(readCurrentRoom(next)).toBeTruthy();
 expect(Object.keys(next.settings?.soundLibrary??{})).toHaveLength(2);
 expect(next.settings?.soundFiles).toBeUndefined();
 expect(addEntry(next,firstRecipe)).toBe(next);
 const unused=soundsForPlay(next).room;
 expect(unused.settings?.soundFiles).toBeUndefined();
 expect(unused.settings?.soundLibrary).toBeUndefined();
 const assigned={...next,settings:{...next.settings,actionSounds:{jump:variantId(firstRecipe),photo:variantId(secondRecipe)}}};
 const played=soundsForPlay(assigned).room;
 expect(played.settings?.soundLibrary?.[variantId(firstRecipe)]?.zzfx).toEqual(firstRecipe.zzfx);
 expect(played.settings?.soundLibrary?.[variantId(secondRecipe)]?.zzfx).toEqual(secondRecipe.zzfx);
 expect(played.settings?.soundFiles).toBeUndefined();
 expect(readCurrentRoom(played)).toBeTruthy();
 const filled={...source,settings:{soundLibrary:Object.fromEntries(Array.from({length:MAX_SOUND_VARIANTS},(_,i)=>[`son-fixture-${i}` as VariantId,{label:'Fixture',base:'click' as const,recipe:{pitch:1,gain:1}}]))}};
 expect(()=>addEntry(filled,firstRecipe)).toThrow(/24/);
});

it('UCS-AGIR : les importations facultatives existantes restent intactes',()=>{
 const source=room();
 const imported:Room={...source,settings:{
  soundFiles:{'snd-0123456789abcdef':{label:'Import local',mime:'audio/ogg',data:'T2dnUw==',seconds:.5,rate:24000}},
  soundLibrary:{'son-import':{label:'Import local',base:'thud',recipe:{pitch:1,gain:1},sample:'snd-0123456789abcdef'}},
  actionSounds:{jump:'son-import'},
 }};
 const next=addEntry(imported,recipes[0]!);
 expect(next.settings?.soundFiles).toBe(imported.settings?.soundFiles);
 expect(next.settings?.soundLibrary?.['son-import']).toBe(imported.settings?.soundLibrary?.['son-import']);
 expect(soundsForPlay(next).room.settings?.soundFiles?.['snd-0123456789abcdef']?.data).toBe('T2dnUw==');
 expect(readCurrentRoom(next)).toBeTruthy();
});
