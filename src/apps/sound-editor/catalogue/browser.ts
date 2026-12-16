import { button, el } from '../../dom';
import { searchPredicate, type Entry } from './model';
import { buildRecipes } from './recipes';
import { CATEGORIES, SUBCATEGORIES, type Category } from './taxonomy';
import './panel.css';

const FAVOURITES='agi-r.sons.ucs-favoris';
const number=(n:number)=>n.toLocaleString('fr-FR',{maximumFractionDigits:2});
export const recipeCost=(bytes:number)=>bytes<1024?bytes+' o':number(bytes/1024)+' Kio';
function readFavourites():Set<string>{
 try {const value=JSON.parse(localStorage.getItem(FAVOURITES)??'[]') as unknown;return new Set(Array.isArray(value)?value.filter((item):item is string=>typeof item==='string'):[]);}
 catch{return new Set();}
}
interface Options {
 readonly onSelection:(entry:Entry|undefined)=>void;
 readonly inLevel?:(entry:Entry)=>boolean;
 readonly suffix?:()=>string;
 readonly compact?:boolean;
}
/** Shared browsing UI, loaded only when a catalogue is opened. No PCM until Listen. */
export function catalogueBrowser(options:Options) {
 const favourites=readFavourites();
 const entries=buildRecipes();
 const pageSize=options.compact?10:25;
 let page=0, selected:Entry|undefined;
 const search=el('input',{type:'search',placeholder:'Relais, servo, door, ZOIS…',ariaLabel:'Rechercher dans UCS-AGIR'});
 const category=el('select',{ariaLabel:'Catégorie sonore'},el('option',{value:''},'Toutes les catégories'),
  ...Object.entries(CATEGORIES).map(([id,label])=>el('option',{value:id},label)));
 const sub=el('select',{ariaLabel:'Sous-catégorie'},el('option',{value:''},'Toutes les sous-catégories'));
 const sort=el('select',{ariaLabel:'Tri des sons'},el('option',{value:'name'},'Nom'),el('option',{value:'weight'},'Poids'),el('option',{value:'duration'},'Durée'));
 const onlyFavourites=el('input',{type:'checkbox'});
 const count=el('p',{className:'sound-result-count',role:'status'});
 const list=el('div',{className:'ucs-list',role:'list',ariaLabel:'Résultats sonores'});
 const prev=button('← Précédent',()=>{page--;render();});
 const next=button('Suivant →',()=>{page++;render();});
 const pages=el('span',{className:'sound-result-count'});
 function render(){
  const match=searchPredicate(search.value);
  const filtered=entries.filter(entry=>(!category.value||entry.category===category.value)&&(!sub.value||entry.subcategory===sub.value)
   &&(!onlyFavourites.checked||favourites.has(entry.id))&&match(entry));
  filtered.sort((a,b)=>sort.value==='weight'?a.bytes-b.bytes:sort.value==='duration'?a.seconds-b.seconds:a.label.localeCompare(b.label,'fr'));
  if(selected&&!filtered.includes(selected))selected=undefined;
  const total=Math.max(1,Math.ceil(filtered.length/pageSize));
  page=Math.min(total-1,Math.max(0,page));
  count.textContent=`${filtered.length} / ${entries.length} sons${options.suffix?.()??''}`;
  pages.textContent=`${page+1} / ${total}`;prev.disabled=page===0;next.disabled=page>=total-1;
  list.replaceChildren(...filtered.slice(page*pageSize,(page+1)*pageSize).map(entry=>{
   const choose=button(entry.label,()=>{selected=entry;render();});
   choose.setAttribute('aria-pressed',String(selected?.id===entry.id));
   choose.title=`${entry.label} · ${CATEGORIES[entry.category]} · ${entry.subcategory}`;
   const fav=button(favourites.has(entry.id)?'★':'☆',()=>{
    if(favourites.has(entry.id))favourites.delete(entry.id);else favourites.add(entry.id);
    try{localStorage.setItem(FAVOURITES,JSON.stringify([...favourites]));}catch{/* private mode */}
    render();
   });
   fav.setAttribute('aria-label','Favori : '+entry.label);fav.setAttribute('aria-pressed',String(favourites.has(entry.id)));
   const already=options.inLevel?.(entry)??false;
   const row=el('div',{className:'ucs-row',role:'listitem'},choose,el('span',{},number(entry.seconds)+' s'),el('span',{},recipeCost(entry.bytes)),fav,
    el('span',{className:'ucs-in-level',title:already?'Dans le niveau':''},already?'✓':''));
   row.dataset.ucsId=entry.id;return row;
  }));
  if(!filtered.length)list.append(el('p',{},'Aucun son ne correspond.'));
  options.onSelection(selected);
 }
 function filter(){page=0;render();}
 category.onchange=()=>{sub.replaceChildren(el('option',{value:''},'Toutes les sous-catégories'),
  ...(category.value?SUBCATEGORIES[category.value as Category]:[]).map(value=>el('option',{value},value)));filter();};
 search.oninput=filter;sub.onchange=filter;sort.onchange=filter;onlyFavourites.onchange=filter;
 const element=el('div',{className:options.compact?'ucs-browser ucs-browser-compact':'ucs-browser'},
  el('div',{className:'ucs-filters'},search,category,sub,sort,el('label',{},onlyFavourites,' Favoris')),count,list,
  el('div',{className:'ucs-pagination'},prev,pages,next));
 // The caller refers to the result only after construction; refresh is explicitly invoked by it.
 return {element,refresh:render,selection:()=>selected};
}
