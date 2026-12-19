import type { Room } from '../../../content/room';
import type { VariantId } from '../../../audio/cues';
import { CATEGORIES, normalize, searchTerms } from './taxonomy';
import type { RecipeEntry } from './recipes';

export type Entry = RecipeEntry;
type Variant = NonNullable<NonNullable<NonNullable<Room['settings']>['soundLibrary']>[VariantId]>;
export const variantId = (entry:Entry):VariantId => `son-ucs-${entry.id}`;
const searchable = new WeakMap<Entry,string>();
export function searchPredicate(query:string) {
 const raw = query.trim().normalize('NFC').toLowerCase();
 const symbol = /^\/([^/]+)\/$/u.exec(raw)?.[1] ?? (/^[a-zɑɛɔəœøɥɡʃʒɲʁ]̃?$/u.test(raw) ? raw : undefined);
 const terms=searchTerms(query);
 return (entry:Entry) => {
  if (symbol && (entry.category === 'PAR' || raw.startsWith('/'))) {
    return entry.category === 'PAR' && entry.label.startsWith('/' + (symbol === 'g' ? 'ɡ' : symbol) + '/');
  }
  if (entry.category === 'PAR' && /^[éèâ]$/.test(raw) && !entry.label.includes('· ' + raw + ' ·')) return false;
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
