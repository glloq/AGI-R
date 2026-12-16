import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { expect, it } from 'vitest';
import { zzfxSamples, ZZFX_PARAMS } from '../src/audio/zzfx';
import { fullParams, PARAM_INFO } from '../src/apps/sound-editor/zzfx-presets';
import { buildRecipes } from '../src/apps/sound-editor/catalogue/recipes';
import { addEntry, matches, readManifest, variantId, type Entry } from '../src/apps/sound-editor/catalogue/model';
import { SUBCATEGORIES } from '../src/apps/sound-editor/catalogue/taxonomy';
import { acousticLabRoom } from '../src/content/maps/acoustic-lab';
import { readCurrentRoom, MAX_SOUND_VARIANTS } from '../src/content/room';
import { soundsForPlay } from '../src/content/sound-export';
import type { VariantId } from '../src/content/sound-cues';

const manifest = readManifest(JSON.parse(readFileSync('public/sound-catalog/samples.json','utf8')));
const recipes = buildRecipes();
const entries: Entry[] = [...manifest,...recipes];
const shard = (asset:string) => JSON.parse(readFileSync('public/sound-catalog/'+asset,'utf8')) as Record<string,string>;
const dataOf=(entry:typeof manifest[number])=>shard(entry.asset)[entry.soundId]!;
const room=()=>{const r=acousticLabRoom();return {...r,settings:{},entities:r.entities.map(({soundEvents: _events,...entity})=>{void _events;return entity;})};};
it('UCS-AGIR : 300 à 400 sons concrets, catégories valides, identifiants uniques',()=>{
 expect(entries.length).toBeGreaterThanOrEqual(300);
 expect(entries.length).toBeLessThanOrEqual(400);
 expect(manifest.length).toBeGreaterThan(200);
 expect(recipes).toHaveLength(147);
 expect(new Set(entries.map(e=>variantId(e))).size).toBe(entries.length);
 for(const entry of entries){
  expect(variantId(entry)).toMatch(/^son-[a-z0-9][a-z0-9-]{0,47}$/);
  expect(SUBCATEGORIES[entry.category]).toContain(entry.subcategory);
 }
 expect(matches(entries.find(e=>e.id==='z-relay-pick')!,'relay')).toBe(true);
 expect(matches(entries.find(e=>e.id==='z-relay-pick')!,'électricité relais')).toBe(true);
 expect(matches(entries.find(e=>e.id==='z-relay-pick')!,'pneumatique')).toBe(false);
});
it('UCS-AGIR : toutes les recettes sont déterministes, bornées et produisent un signal audible',()=>{
 expect(buildRecipes()).toEqual(recipes);
 expect(new Set(recipes.map(e=>JSON.stringify(e.zzfx))).size).toBe(recipes.length);
 for(const entry of recipes){
  const values=fullParams(entry.zzfx);
  ZZFX_PARAMS.forEach((name,index)=>{
   expect(values[index],entry.id).toBeGreaterThanOrEqual(PARAM_INFO[name].min);
   expect(values[index],entry.id).toBeLessThanOrEqual(PARAM_INFO[name].max);
  });
  const samples=zzfxSamples(entry.zzfx,entry.seed);
  expect(samples.length,entry.id).toBeGreaterThan(100);
  expect(samples.every(Number.isFinite),entry.id).toBe(true);
  expect(samples.some(x=>Math.abs(x)>.01),entry.id).toBe(true);
 }
});
it('UCS-AGIR : chaque fichier distribué existe, Ogg Opus, empreinte et taille vérifiées',()=>{
 const shards=new Map<string,Record<string,string>>();
 for(const entry of manifest){
  let files=shards.get(entry.asset);
  if(!files){files=shard(entry.asset);shards.set(entry.asset,files);}
  const raw=Buffer.from(files[entry.soundId]!, 'base64');
  expect(raw.subarray(0,4).toString()).toBe('OggS');
  expect(raw.includes(Buffer.from('OpusHead'))).toBe(true);
  expect(raw.length).toBe(entry.bytes);
  expect(createHash('sha256').update(raw).digest('hex')).toBe(entry.sha256);
 }
});
it('UCS-AGIR : ajout ciblé, schéma et export existants, sans écrasement ou copie du catalogue',()=>{
 const sample=manifest[0]!,recipe=recipes[0]!;
 const source=room();
 const first=addEntry(source,sample,dataOf(sample));
 const next=addEntry(first,recipe);
 expect(readCurrentRoom(next)).toBeTruthy();
 expect(Object.keys(next.settings?.soundLibrary??{})).toHaveLength(2);
 expect(Object.keys(next.settings?.soundFiles??{})).toHaveLength(1);
 expect(addEntry(next,recipe)).toBe(next);
 expect(soundsForPlay(next).room.settings?.soundFiles).toBeUndefined();
 const assigned={...next,settings:{...next.settings,actionSounds:{jump:variantId(sample),photo:variantId(recipe)}}};
 const played=soundsForPlay(assigned).room;
 expect(played.settings?.soundFiles?.[sample.soundId]?.data).toBe(dataOf(sample));
 expect(played.settings?.soundLibrary?.[variantId(recipe)]?.zzfx).toEqual(recipe.zzfx);
 expect(played.settings?.soundFiles?.[sample.soundId]?.tags).toBeUndefined();
 expect(readCurrentRoom(played)).toBeTruthy();
 const filled={...source,settings:{soundLibrary:Object.fromEntries(Array.from({length:MAX_SOUND_VARIANTS},(_,i)=>[`son-fixture-${i}` as VariantId,{label:'Fixture',base:'click' as const,recipe:{pitch:1,gain:1}}]))}};
 expect(()=>addEntry(filled,recipe)).toThrow(/24/);
});
