import type { Room } from '../../../content/room';
import { MAX_SOUND_VARIANTS } from '../../../content/room';
import { MAX_SOUND_FILES, MAX_SOUND_FILE_CHARS, type SoundFileId } from '../../../content/sound-files';
import type { Cue, VariantId } from '../../../content/sound-cues';
import { CUES } from '../../../content/sound-cues';
import { sha256 } from '../audio-import/encode';
import { CATEGORIES, SUBCATEGORIES, normalize, searchTerms, type Category } from './taxonomy';
import type { RecipeEntry } from './recipes';

export interface SampleEntry {
 readonly id:string; readonly label:string; readonly category:Category; readonly subcategory:string;
 readonly tags:readonly string[]; readonly kind:'sample'; readonly base:Cue; readonly seconds:number; readonly bytes:number;
 readonly rate:number; readonly soundId:SoundFileId; readonly sha256:string; readonly original:string;
 readonly author:string; readonly source:string; readonly proof:string; readonly archive:string;
 readonly loopCandidate:boolean; readonly asset:string;
}
export type Entry = RecipeEntry | SampleEntry;
type SoundFiles = NonNullable<NonNullable<Room['settings']>['soundFiles']>;
type Variant = NonNullable<NonNullable<NonNullable<Room['settings']>['soundLibrary']>[VariantId]>;
export const variantId = (entry:Entry):VariantId => `son-ucs-${entry.id}`;
export function validSample(entry: SampleEntry) {
 return entry.kind==='sample' && /^a-[a-z0-9-]+$/.test(entry.id) && variantId(entry).length<=52
  && Object.hasOwn(CATEGORIES,entry.category) && SUBCATEGORIES[entry.category].includes(entry.subcategory)
  && CUES.includes(entry.base) && typeof entry.label==='string' && entry.label.length>0 && entry.label.length<=60
  && Number.isFinite(entry.seconds) && entry.seconds>=.01 && entry.seconds<=12
  && Number.isInteger(entry.bytes) && entry.bytes>0 && entry.bytes<=MAX_SOUND_FILE_CHARS*3/4
  && Number.isInteger(entry.rate) && entry.rate>=8000 && entry.rate<=48000
  && /^[0-9a-f]{64}$/.test(entry.sha256) && entry.soundId==='snd-'+entry.sha256.slice(0,16)
  && /^[0-9a-f]{64}$/.test(entry.original)
  && new RegExp('^'+entry.category+'-[1-9][0-9]*\\.json$').test(entry.asset)
  && typeof entry.author==='string' && entry.author.length<=80
  && typeof entry.source==='string' && /^https:\/\/(kenney\.nl\/assets\/|opengameart\.org\/content\/)/.test(entry.source)
  && entry.proof===entry.source
  && Array.isArray(entry.tags) && entry.tags.every(tag=>typeof tag==='string' && tag.length<=30);
}
export function readManifest(data:unknown): SampleEntry[] {
 const manifest=data as {version?:unknown;entries?:unknown};
 if(!manifest || manifest.version!==1 || !Array.isArray(manifest.entries))throw new Error('Catalogue audio incompatible.');
 const list=manifest.entries as SampleEntry[];
 if(list.some(entry=>!entry||!validSample(entry))||new Set(list.map(e=>e.id)).size!==list.length||new Set(list.map(e=>e.soundId)).size!==list.length)
  throw new Error('Catalogue audio invalide.');
 return list;
}
const searchable = new WeakMap<Entry,string>();
export function searchPredicate(query:string) {
 const terms=searchTerms(query);
 return (entry:Entry) => {
  if(!terms.length)return true;
  let words=searchable.get(entry);
  if(words===undefined){
   words=normalize([entry.id,entry.label,CATEGORIES[entry.category],entry.subcategory,...entry.tags,entry.kind,entry.kind==='sample'?entry.author:'',entry.kind==='sample'&&entry.loopCandidate?'boucle loop':''].join(' '));
   searchable.set(entry,words);
  }
  return terms.every(alternatives=>alternatives.some(word=>words!.includes(word)));
 };
}
export function matches(entry: Entry, query: string) { return searchPredicate(query)(entry); }
export function variant(entry:Entry):Variant {
 return {label:entry.label,base:entry.base,recipe:{pitch:1,gain:1},
  ...(entry.kind==='zzfx'?{zzfx:[...entry.zzfx],seed:entry.seed}:{sample:entry.soundId})};
}
export function soundFile(entry:SampleEntry,data:string):NonNullable<SoundFiles[SoundFileId]> {
 return {label:entry.label,mime:'audio/ogg',data,seconds:entry.seconds,rate:entry.rate,
  credit:{license:'cc0',author:entry.author,url:entry.source,proof:entry.proof},
  original:entry.original,tags:[entry.category,entry.subcategory,...entry.tags].slice(0,8)};
}
export async function fetchSample(entry:SampleEntry,fetcher:typeof fetch=fetch):Promise<string> {
 const result=await fetcher(import.meta.env.BASE_URL+'sound-catalog/'+entry.asset);
 if(!result.ok)throw new Error('Pack sonore indisponible.');
 const shard=await result.json() as Record<string,unknown>;
 const data=shard[entry.soundId];
 if(typeof data!=='string'||data.length!==Math.ceil(entry.bytes/3)*4||!/^[A-Za-z0-9+/]*={0,2}$/.test(data))throw new Error('Son absent ou corrompu.');
 const bytes=Uint8Array.from(atob(data),c=>c.charCodeAt(0));
 if(bytes.length!==entry.bytes||await sha256(bytes)!==entry.sha256)throw new Error('Empreinte du son incorrecte.');
 return data;
}
/** Copies exactly one chosen asset into the existing transactional level data. The catalogue itself
 * never becomes content of a room. Existing edits are not replaced by a repeat selection. */
export function addEntry(room:Room,entry:Entry,data?:string):Room {
 const id=variantId(entry), settings=room.settings??{};
 if(settings.soundLibrary?.[id]) return room;
 if(Object.keys(settings.soundLibrary??{}).length>=MAX_SOUND_VARIANTS)throw new Error(`Limite du niveau : ${MAX_SOUND_VARIANTS} variantes sonores.`);
 let soundFiles=settings.soundFiles;
 if(entry.kind==='sample'&&!soundFiles?.[entry.soundId]) {
  if(!data)throw new Error('Fichier sonore manquant.');
  if(Object.keys(soundFiles??{}).length>=MAX_SOUND_FILES)throw new Error('Limite de fichiers sonores atteinte.');
  if(Object.values(soundFiles??{}).reduce((sum,f)=>sum+(f?.data.length??0),0)+data.length>MAX_SOUND_FILE_CHARS)throw new Error('Budget des fichiers sonores atteint.');
  soundFiles={...soundFiles,[entry.soundId]:soundFile(entry,data)};
 }
 return {...room,settings:{...settings,...(soundFiles?{soundFiles}:{}),soundLibrary:{...settings.soundLibrary,[id]:variant(entry)}}};
}
