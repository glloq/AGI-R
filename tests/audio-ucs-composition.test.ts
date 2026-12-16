import { expect,it } from 'vitest';
import { buildRecipes } from '../src/apps/sound-editor/catalogue/recipes';
import { stageCatalogue, saveComposition, withDrafts, previewBank, type Library } from '../src/apps/sound-editor/composition-drafts';
import { acousticLabRoom } from '../src/content/maps/acoustic-lab';
import { readCurrentRoom, MAX_SOUND_VARIANTS, type Room } from '../src/content/room';
import { soundsForPlay } from '../src/content/sound-export';
import type { VariantId } from '../src/content/sound-cues';

const entries=buildRecipes();
const empty=():Room=>{const room=acousticLabRoom();return {...room,settings:{},entities:room.entities.map(({soundEvents:_events,...entity})=>{void _events;return entity;})};};
let sequence=0;
const allocate=():VariantId=>`son-draft-${++sequence}`;

it('UCS : composer directement par recettes, enregistrer uniquement les brouillons utilisés',()=>{
 const room=empty(), drafts:Library={};
 const first=stageCatalogue(room,drafts,entries[0]!,allocate),second=stageCatalogue(room,drafts,entries[1]!,allocate),unused=stageCatalogue(room,drafts,entries[2]!,allocate);
 expect(room.settings?.soundLibrary).toBeUndefined();
 expect(stageCatalogue(room,drafts,entries[0]!,allocate)).toBe(first);
 expect(Object.keys(previewBank(withDrafts(room,drafts),[first]))).toEqual([first]);
 const parts=[{ref:first},{ref:second,delay:.2,pitch:1.5,gain:.5,repeat:3,every:.1}];
 const next=saveComposition(room,drafts,'son-composed','Assemblage','thud',parts);
 expect(next.settings?.soundLibrary).not.toHaveProperty(unused);
 expect(Object.keys(next.settings?.soundLibrary??{})).toHaveLength(3);
 expect(next.settings?.soundLibrary?.['son-composed']?.parts).toEqual(parts);
 expect(readCurrentRoom(next)).toBeTruthy();
 const assigned={...next,settings:{...next.settings,actionSounds:{jump:'son-composed' as const}}};
 expect(Object.keys(soundsForPlay(assigned).room.settings?.soundLibrary??{}).sort()).toEqual([first,second,'son-composed'].sort());
});

it('UCS : une recette du catalogue modifiée dans le niveau reste intacte, variante locale distincte',()=>{
 const room=empty(), drafts:Library={};
 const id=stageCatalogue(room,drafts,entries[0]!,allocate);
 const original= drafts[id]!;
 const edited={...original,zzfx:[.2,0,440]};
 const level:Room={...room,settings:{soundLibrary:{[id]:edited}}};
 const temporary:Library={};
 const copy=stageCatalogue(level,temporary,entries[0]!,allocate);
 expect(copy).not.toBe(id);
 expect(stageCatalogue(level,temporary,entries[0]!,allocate)).toBe(copy);
 const saved=saveComposition(level,temporary,'son-assembly','Assemblée','click',[{ref:copy}]);
 expect(saved.settings?.soundLibrary?.[id]).toBe(edited);
 expect(saved.settings?.soundLibrary?.[copy]?.zzfx).toEqual(original.zzfx);
});

it('UCS : plafond du niveau et refus de cycle, sans mutation du document',()=>{
 const room=empty(), drafts:Library={};
 const ref=stageCatalogue(room,drafts,entries[0]!,allocate);
 const filled:Room={...room,settings:{soundLibrary:Object.fromEntries(Array.from({length:MAX_SOUND_VARIANTS-1},(_,i)=>[`son-fixture-${i}`,{label:'Son',base:'click',recipe:{pitch:1,gain:1}}]))}};
 expect(()=>saveComposition(filled,drafts,'son-new','Composé','click',[{ref}])).toThrow(/24/);
 expect(Object.keys(filled.settings?.soundLibrary??{})).toHaveLength(MAX_SOUND_VARIANTS-1);
 expect(()=>saveComposition(room,{},'son-self','Cycle','click',[{ref:'son-self'}])).toThrow(/contenir/);
});
