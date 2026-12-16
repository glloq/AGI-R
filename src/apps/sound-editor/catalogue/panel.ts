import { audioContext, wake } from '../../../audio/context';
import { SoundPlayer } from '../../../audio/sound-player';
import { MAX_SOUND_VARIANTS, type Room } from '../../../content/room';
import { AUDIO_PROFILES } from '../../../content/audio-profiles';
import { button, el } from '../../dom';
import { addEntry, variant, variantId, type Entry } from './model';
import { CATEGORIES } from './taxonomy';
import { catalogueBrowser, recipeCost } from './browser';

interface Host {
 readonly dialog:HTMLDialogElement;
 readonly room:()=>Room|undefined;
 readonly commit:(room:Room)=>boolean;
 readonly enabled:()=>boolean;
 readonly gain:()=>number;
 readonly edit:(entry:Entry)=>void;
 readonly compose:(entry:Entry)=>void;
}
export function openCatalogue(host:Host) {
 const {dialog}=host;
 const preview=new SoundPlayer(host.enabled,undefined,undefined,undefined,{profile:AUDIO_PROFILES['ultra-low']});
 let busy=false, closed=false, generation=0, selected:Entry|undefined;
 const messages=el('p',{className:'sound-result-count',role:'status'});
 const details=el('div',{className:'ucs-details'},'Sélectionnez un son.');
 const stop=button('Arrêter',()=>{generation++;preview.stop();messages.textContent='Préécoute arrêtée.';});
 const add=button('Ajouter au niveau',()=>{if(selected)void use(selected,'add');});
 const listen=button('Écouter',()=>{if(selected)void use(selected,'listen');});
 const transition=(action:(entry:Entry)=>void)=>{
  const entry=selected;if(!entry||busy||closed)return;
  // Close the same dialog first, including its preview, before opening the next tool.
  dialog.addEventListener('close',()=>action(entry),{once:true});dialog.close();
 };
 const edit=button('Modifier une copie',()=>transition(host.edit),'Ouvrir les paramètres ZzFX sans modifier la recette du catalogue.');
 const compose=button('Composer avec ce son',()=>transition(host.compose));
 const browser=catalogueBrowser({inLevel:entry=>!!host.room()?.settings?.soundLibrary?.[variantId(entry)],
  suffix:()=>` · ${Object.keys(host.room()?.settings?.soundLibrary??{}).length} / ${MAX_SOUND_VARIANTS} variantes dans le niveau`,
  onSelection:entry=>{selected=entry;updateDetails();}});
 function updateDetails() {
  const entry=selected,room=host.room();
  listen.disabled=edit.disabled=compose.disabled=busy||!entry;
  add.disabled=busy||!entry||!room||!!(entry&&room?.settings?.soundLibrary?.[variantId(entry)]);
  if(!entry) {details.replaceChildren('Sélectionnez un son.'); return;}
  details.replaceChildren(el('strong',{},entry.label),el('p',{},`${CATEGORIES[entry.category]} · ${entry.subcategory} · ${entry.seconds.toFixed(2)} s · ${recipeCost(entry.bytes)}`),
   el('p',{},'Recette ZzFX · générée à la demande'),
   ...(room?.settings?.soundLibrary?.[variantId(entry)]?[el('p',{},'Déjà dans le niveau. Vos réglages sont conservés.')]:[]));
 }
 async function use(entry:Entry,action:'listen'|'add') {
  if(busy||closed)return;
  if(action==='listen'&&!host.enabled()){messages.textContent='Le son est coupé dans les réglages.';return;}
  if(action==='listen'){const context=audioContext();if(context)wake(context);}
  busy=true;const token=++generation;preview.stop();updateDetails();
  messages.textContent=action==='listen'?'Préparation de la préécoute…':'Ajout au niveau…';
  try {
   if(action==='listen'){
    const id=variantId(entry);
    preview.useBank({[id]:variant(entry)});
    await preview.prepare();
    if(closed||token!==generation)return;
    if(!preview.play(id,performance.now(),host.gain()))throw new Error('Préécoute indisponible.');
    messages.textContent='Préécoute : '+entry.label;
   } else {
    const latest=host.room();if(!latest)throw new Error('Aucun niveau ouvert.');
    const updated=addEntry(latest,entry);
    if(updated!==latest&&!host.commit(updated))throw new Error('Le niveau refuse cet ajout.');
    messages.textContent=updated===latest?'Son déjà présent.':entry.label+' ajouté à la bibliothèque du niveau.';
   }
  } catch(error) {if(!closed)messages.textContent=error instanceof Error?error.message:'Erreur audio.';}
  finally {busy=false;if(!closed)browser.refresh();}
 }
 const form=el('div',{className:'ucs-catalogue'},el('div',{className:'ucs-header'},el('h2',{},'Catalogue UCS-AGIR · ZzFX'),button('Fermer',()=>dialog.close())),
  browser.element,details,el('div',{className:'sound-recipe-actions'},listen,stop,edit,compose,add),messages);
 dialog.replaceChildren(form);
 dialog.onclose=()=>{closed=true;generation++;preview.dispose();};
 dialog.showModal();browser.refresh();
}
