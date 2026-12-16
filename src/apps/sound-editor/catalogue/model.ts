import type { Room } from '../../../content/room';
import { MAX_SOUND_VARIANTS } from '../../../content/room';
import type { VariantId } from '../../../content/sound-cues';
import { CATEGORIES, normalize, searchTerms } from './taxonomy';
import type { RecipeEntry } from './recipes';

export type Entry = RecipeEntry;
type Variant = NonNullable<NonNullable<NonNullable<Room['settings']>['soundLibrary']>[VariantId]>;
export const variantId = (entry:Entry):VariantId => `son-ucs-${entry.id}`;
const searchable = new WeakMap<Entry,string>();
export function searchPredicate(query:string) {
 const terms=searchTerms(query);
 return (entry:Entry) => {
  if(!terms.length)return true;
  let words=searchable.get(entry);
  if(words===undefined){
   words=normalize([entry.id,entry.label,CATEGORIES[entry.category],entry.subcategory,...entry.tags,entry.kind].join(' '));
   searchable.set(entry,words);
  }
  return terms.every(alternatives=>alternatives.some(word=>words!.includes(word)));
 };
}
export function matches(entry: Entry, query: string) { return searchPredicate(query)(entry); }
export function variant(entry:Entry):Variant {
 return {label:entry.label,base:entry.base,recipe:{pitch:1,gain:1},zzfx:[...entry.zzfx],seed:entry.seed};
}
/** Copy one small recipe into the existing transactional level data. The catalogue itself never
 * becomes room content. Existing variants (including imported samples) are left untouched. */
export function addEntry(room:Room,entry:Entry):Room {
 const id=variantId(entry), settings=room.settings??{};
 if(settings.soundLibrary?.[id]) return room;
 if(Object.keys(settings.soundLibrary??{}).length>=MAX_SOUND_VARIANTS)throw new Error(`Limite du niveau : ${MAX_SOUND_VARIANTS} variantes sonores.`);
 return {...room,settings:{...settings,soundLibrary:{...settings.soundLibrary,[id]:variant(entry)}}};
}
