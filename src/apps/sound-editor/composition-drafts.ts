import { MAX_SOUND_VARIANTS, type Room } from '../../content/room';
import type { Cue, VariantId } from '../../content/sound-cues';
import { MAX_SOUND_HITS, soundBankIssues, soundDependencies, type SoundPart } from '../../content/sound-bank';
import { variant, variantId, type Entry } from './catalogue/model';

export type Library = NonNullable<NonNullable<Room['settings']>['soundLibrary']>;
export type Draft = NonNullable<Library[VariantId]>;
const sameRecipe=(a:Draft|undefined,b:Draft)=>!!a&&a.base===b.base&&a.seed===b.seed&&JSON.stringify(a.zzfx)===JSON.stringify(b.zzfx)&&JSON.stringify(a.recipe)===JSON.stringify(b.recipe);

/** Draft components are local to the open composer; no editor transaction until Save. */
export function stageCatalogue(room:Room|undefined,drafts:Library,entry:Entry,allocate:()=>VariantId):VariantId {
 const candidate=variant(entry),canonical=variantId(entry),bank=room?.settings?.soundLibrary??{};
 if(sameRecipe(bank[canonical],candidate)||sameRecipe(drafts[canonical],candidate))return canonical;
 const reuse=(Object.keys(drafts) as VariantId[]).find(id=>sameRecipe(drafts[id],candidate));
 if(reuse)return reuse;
 const id=bank[canonical]||drafts[canonical]?allocate():canonical;
 drafts[id]=candidate;return id;
}
export function withDrafts(room:Room|undefined,drafts:Library):Room|undefined {
 if(!room)return undefined;
 return {...room,settings:{...room.settings,soundLibrary:{...room.settings?.soundLibrary,...drafts}}};
}
export function previewBank(room:Room|undefined,refs:Iterable<string>):Library {
 const library=room?.settings?.soundLibrary??{};
 return Object.fromEntries([...soundDependencies(library,refs)].map(id=>[id,library[id]])) as Library;
}
/** Commit only referenced drafts, in the same transaction as the composite. */
export function saveComposition(room:Room,drafts:Library,id:VariantId,label:string,base:Cue,parts:readonly SoundPart[]):Room {
 if(parts.reduce((sum,p)=>sum+(p.repeat??1),0)>MAX_SOUND_HITS)throw new Error(`Au plus ${MAX_SOUND_HITS} déclenchements par son composé.`);
 const original=room.settings?.soundLibrary??{};
 const merged={...original,...drafts};
 const used=soundDependencies(merged,parts.map(p=>p.ref));
 const soundLibrary:Library={...original};
 for(const draftId of used){
  const draft=drafts[draftId];if(!draft)continue;
  if(original[draftId]&&!sameRecipe(original[draftId],draft))throw new Error('Le son du niveau a changé. Rouvrez la composition.');
  if(!original[draftId])soundLibrary[draftId]=draft;
 }
 const previous=original[id];
 soundLibrary[id]={label,base,recipe:previous?.recipe??{pitch:1,gain:1},parts:[...parts]};
 if(Object.keys(soundLibrary).length>MAX_SOUND_VARIANTS)throw new Error(`Limite du niveau : ${MAX_SOUND_VARIANTS} variantes sonores. Retirez des sons inutilisés ou réutilisez une piste existante.`);
 const issues=soundBankIssues(soundLibrary);if(issues.length)throw new Error(issues[0]!.message);
 return {...room,settings:{...room.settings,soundLibrary}};
}
