import { audioContext, wake } from '../../../audio/context';
import { SoundPlayer } from '../../../audio/sound-player';
import type { Room } from '../../../content/room';
import { button, el } from '../../dom';
import { addEntry, fetchSample, searchPredicate, readManifest, soundFile, variant, variantId, type Entry } from './model';
import { buildRecipes } from './recipes';
import { CATEGORIES, SUBCATEGORIES, type Category } from './taxonomy';
import './panel.css';

interface Host {
 readonly dialog:HTMLDialogElement;
 readonly room:()=>Room|undefined;
 readonly commit:(room:Room)=>boolean;
 readonly enabled:()=>boolean;
 readonly gain:()=>number;
}
const PAGE_SIZE=25;
const FAVOURITES='agi-r.sons.ucs-favoris';
const number=(n:number)=>n.toLocaleString('fr-FR',{maximumFractionDigits:2});
const cost=(bytes:number)=>bytes<1024?bytes+' o':number(bytes/1024)+' Kio';
function readFavourites():Set<string>{
 try {const value=JSON.parse(localStorage.getItem(FAVOURITES)??'[]') as unknown;return new Set(Array.isArray(value)?value.filter((item):item is string=>typeof item==='string'):[]);}
 catch{return new Set();}
}
export function openCatalogue(host:Host) {
 const {dialog}=host;
 const preview=new SoundPlayer(host.enabled);
 const favourites=readFavourites();
 const recipes=buildRecipes();
 let entries:Entry[]=recipes, page=0, busy=false, closed=false, generation=0, selected:Entry|undefined;
 let cached:{id:string;data:string}|undefined;
 const search=el('input',{type:'search',placeholder:'Relais, servo, door, boucle…',ariaLabel:'Rechercher dans UCS-AGIR'});
 const category=el('select',{ariaLabel:'Catégorie sonore'},el('option',{value:''},'Toutes les catégories'),
  ...Object.entries(CATEGORIES).map(([id,label])=>el('option',{value:id},label)));
 const sub=el('select',{ariaLabel:'Sous-catégorie'},el('option',{value:''},'Toutes les sous-catégories'));
 const kind=el('select',{ariaLabel:'Type de son'},el('option',{value:''},'Tous les types'),el('option',{value:'zzfx'},'ZzFX'),el('option',{value:'sample'},'Opus CC0'));
 const sort=el('select',{ariaLabel:'Tri des sons'},el('option',{value:'name'},'Nom'),el('option',{value:'weight'},'Poids'),el('option',{value:'duration'},'Durée'));
 const onlyFavourites=el('input',{type:'checkbox'});
 const loopOnly=el('input',{type:'checkbox'});
 const count=el('p',{className:'sound-result-count',role:'status'});
 const messages=el('p',{className:'sound-result-count',role:'status'},'Chargement du catalogue CC0…');
 const list=el('div',{className:'ucs-list',role:'list',ariaLabel:'Résultats sonores'});
 const details=el('div',{className:'ucs-details'},'Sélectionnez un son pour consulter son origine et son coût.');
 const prev=button('← Précédent',()=>{page--;render();});
 const next=button('Suivant →',()=>{page++;render();});
 const pages=el('span',{className:'sound-result-count'});
 const stop=button('Arrêter',()=>{generation++;preview.stop();messages.textContent='Préécoute arrêtée.';});
 const add=button('Ajouter au niveau',()=>{if(selected)void use(selected,'add');});
 const listen=button('Écouter',()=>{if(selected)void use(selected,'listen');});
 const actions=el('div',{className:'sound-recipe-actions'},listen,stop,add);
 function updateDetails() {
  const entry=selected,room=host.room();
  listen.disabled=busy||!entry;
  add.disabled=busy||!entry||!room||!!(entry&&room?.settings?.soundLibrary?.[variantId(entry)]);
  if(!entry) {details.replaceChildren('Sélectionnez un son pour consulter son origine et son coût.'); return;}
  details.replaceChildren(el('strong',{},entry.label),el('p',{},`${CATEGORIES[entry.category]} · ${entry.subcategory} · ${number(entry.seconds)} s · ${cost(entry.bytes)}`),
   el('p',{},entry.kind==='sample'?`Opus mono · ${entry.rate/1000} kHz PCM · ${cost(Math.ceil(entry.bytes/3)*4)} Base64 dans le niveau`:'Recette ZzFX · générée à la demande'),
   el('p',{},entry.kind==='sample'?`CC0 · ${entry.author}${entry.loopCandidate?' · boucle candidate':''}`:'Création AGI-R · à qualifier à l’écoute'),
   ...(entry.kind==='sample'?[el('a',{href:entry.source,target:'_blank',rel:'noopener noreferrer'},'Source et licence')]:[]),
   el('p',{className:'sound-result-count'},entry.tags.join(' · ')),
   ...(room?.settings?.soundLibrary?.[variantId(entry)]?[el('p',{},'Déjà dans le niveau. Vos réglages sont conservés.')]:[]));
 }
 function render(){
  const match=searchPredicate(search.value);
  const filtered=entries.filter(entry=>(!category.value||entry.category===category.value)&&(!sub.value||entry.subcategory===sub.value)
   &&(!kind.value||entry.kind===kind.value)&&(!onlyFavourites.checked||favourites.has(entry.id))
   &&(!loopOnly.checked||(entry.kind==='sample'&&entry.loopCandidate))&&match(entry));
  filtered.sort((a,b)=>sort.value==='weight'?a.bytes-b.bytes:sort.value==='duration'?a.seconds-b.seconds:a.label.localeCompare(b.label,'fr'));
  const total=Math.max(1,Math.ceil(filtered.length/PAGE_SIZE));
  page=Math.min(total-1,Math.max(0,page));
  count.textContent=`${filtered.length} / ${entries.length} sons · ${Object.keys(host.room()?.settings?.soundLibrary??{}).length} / 24 variantes dans le niveau`;
  pages.textContent=`${page+1} / ${total}`;prev.disabled=page===0;next.disabled=page>=total-1;
  list.replaceChildren(...filtered.slice(page*PAGE_SIZE,(page+1)*PAGE_SIZE).map(entry=>{
    const choose=button(entry.label,()=>{selected=entry;render();});
    choose.setAttribute('aria-pressed',String(selected?.id===entry.id));
    choose.title=`${entry.label} · ${entry.subcategory}`;
    const fav=button(favourites.has(entry.id)?'★':'☆',()=>{
      if(favourites.has(entry.id))favourites.delete(entry.id);else favourites.add(entry.id);
      try{localStorage.setItem(FAVOURITES,JSON.stringify([...favourites]));}catch{/* private mode */}
      render();
    });
    fav.setAttribute('aria-label','Favori : '+entry.label);fav.setAttribute('aria-pressed',String(favourites.has(entry.id)));
    const already=!!host.room()?.settings?.soundLibrary?.[variantId(entry)];
    const row=el('div',{className:'ucs-row',role:'listitem'},choose,el('span',{className:'ucs-kind'},entry.kind==='zzfx'?'ZzFX':'Opus'),
     el('span',{},number(entry.seconds)+' s'),el('span',{},cost(entry.bytes)),fav,el('span',{className:'ucs-in-level',title:already?'Dans le niveau':''},already?'✓':''));
    row.dataset.ucsId=entry.id;return row;
  }));
  if(!filtered.length)list.append(el('p',{},'Aucun son ne correspond.'));
  updateDetails();
 }
 async function use(entry:Entry,action:'listen'|'add') {
  if(busy||closed)return;
  if(action==='listen'&&!host.enabled()){messages.textContent='Le son est coupé dans les réglages.';return;}
  if(action==='listen'){const context=audioContext();if(context)wake(context);}
  busy=true;const token=++generation;preview.stop();updateDetails();
  messages.textContent=action==='listen'?'Préparation de la préécoute…':'Ajout au niveau…';
  try {
   const room=host.room();
   if(action==='add'&&!room)throw new Error('Aucun niveau ouvert.');
   const current=entry.kind==='sample'?room?.settings?.soundFiles?.[entry.soundId]:undefined;
   const data=entry.kind==='sample'?(current?.data??(cached?.id===entry.id?cached.data:await fetchSample(entry))):undefined;
   if(entry.kind==='sample'&&data&&!closed)cached={id:entry.id,data};
   if(closed||token!==generation)return;
   if(action==='listen'){
    const id=variantId(entry);
    preview.useBank({[id]:variant(entry)},entry.kind==='sample'&&data?{[entry.soundId]:soundFile(entry,data)}:{});
    await preview.prepare();
    if(closed||token!==generation)return;
    if(!preview.play(id,performance.now(),host.gain()))throw new Error('Préécoute indisponible.');
    messages.textContent='Préécoute : '+entry.label;
   } else {
    const latest=host.room();if(!latest)throw new Error('Aucun niveau ouvert.');
    const updated=addEntry(latest,entry,data);
    if(updated!==latest&&!host.commit(updated))throw new Error('Le niveau refuse cet ajout.');
    messages.textContent=updated===latest?'Son déjà présent.':entry.label+' ajouté à la bibliothèque du niveau.';
   }
  } catch(error) {if(!closed)messages.textContent=error instanceof Error?error.message:'Erreur audio.';}
  finally {busy=false;if(!closed)render();}
 }
 function filter(){page=0;render();}
 category.onchange=()=>{sub.replaceChildren(el('option',{value:''},'Toutes les sous-catégories'),
  ...(category.value?SUBCATEGORIES[category.value as Category]:[]).map(value=>el('option',{value},value)));filter();};
 search.oninput=filter;sub.onchange=filter;kind.onchange=filter;sort.onchange=filter;onlyFavourites.onchange=filter;loopOnly.onchange=filter;
 const form=el('div',{className:'ucs-catalogue'},el('div',{className:'ucs-header'},el('h2',{},'Catalogue UCS-AGIR'),button('Fermer',()=>dialog.close())),
  el('div',{className:'ucs-filters'},search,category,sub,kind,sort,el('label',{},onlyFavourites,' Favoris'),el('label',{},loopOnly,' Boucles candidates')),
  count,list,el('div',{className:'ucs-pagination'},prev,pages,next),details,actions,messages);
 dialog.replaceChildren(form);
 dialog.onclose=()=>{closed=true;generation++;preview.dispose();};
 dialog.showModal();render();
 void fetch(import.meta.env.BASE_URL+'sound-catalog/samples.json').then(response=>{
  if(!response.ok)throw new Error('Catalogue CC0 indisponible');return response.json();
 }).then(data=>{
  if(closed)return;entries=[...recipes,...readManifest(data)];messages.textContent='Sons CC0 et recettes disponibles. Sélection à qualifier à l’écoute.';render();
 }).catch(()=>{if(!closed)messages.textContent='Catalogue CC0 non chargé. Les recettes ZzFX restent disponibles.';});
}
