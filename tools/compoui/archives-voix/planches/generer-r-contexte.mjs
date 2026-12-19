import assert from 'node:assert/strict';
import {writeFileSync} from 'node:fs';
import {speech} from '../../../../src/apps/sound-editor/catalogue/speech.ts';
import {zzfxSamples, ZZFX_RATE as rate} from '../../../../src/audio/zzfx.ts';
import {v3} from '../../candidats-v3.mjs';
import {mix} from '../../signal.mjs';

const words=[
 ['Il arrive.',[['i','l'],['a','r','i','v']]],
 ['Roue.',[['r','ou']]],
 ['Miroir.',[['m','i','r','w','a','r']]],
 ['Prêt.',[['p','r','ai']]],
 ['Porte.',[['p','or','r','t']]],
 ['Le robot sort.',[['l','schwa'],['r','o','b','o'],['s','or','r']]],
];
const id = new Map(speech.map(v=>[v.id.slice(3),v]));
const rms = pcm => Math.sqrt(pcm.reduce((s,x)=>s+x*x,0)/pcm.length);
const ms = x => Math.round(x*rate/1000);
const vowel = new Set(['i','u','ou','e','eu','o','ai','oeu','or','a','aa','schwa','in','an','on','un']);
const stops=new Set(['p','t','k','b','d','g']);
const spokenIds=new Set(words.flatMap(([,group])=>group.flat()).map(n=>'fr-'+n));
// Same 100 ms slot as the existing bank. Both candidates use native ZzFX only.
const layer=(f,volume,attack,sustain,release,shape,filter,noise=0,slide=0,offset=0)=>
 [offset,[volume,0,f,attack/1000,sustain/1000,release/1000,shape,1,slide,0,0,0,0,noise,0,0,0,1,0,0,filter]];
const rVoise={...v3['fr-r'],layers:[
 layer(133,.54,9,65,26,2,-490,.05,-.015),
 layer(112,.125,12,51,25,4,-780,.26,0,5),
]};
const contextual = {
 attaque:[
  layer(135,.51,7,67,26,2,-475,.06,-.034),
  layer(117,.16,7,42,19,4,-925,.20,0,9),
 ],
 liaison:[
  layer(138,.56,6,69,25,2,-435,.04,-.014),
  layer(105,.081,14,39,24,4,-710,.22,0,9),
 ],
 groupe:[
  layer(134,.50,9,65,21,2,-450,.07,-.018,5),
  layer(116,.19,4,36,19,4,-935,.24,0,3),
 ],
 fin:[
  layer(136,.53,5,61,34,2,-460,.06,-.09),
  layer(110,.118,5,34,30,4,-815,.21,0,25),
 ],
};
const renderR=layers=>mix(layers.map(([delay,params])=>[ms(delay),zzfxSamples(params,id.get('r').seed)]));
const contextBank=Object.fromEntries(Object.entries(contextual).map(([key,layers])=>[key,renderR(layers)]));
const contextFor=(word,i)=>{
 const previous=word[i-1],next=word[i+1];
 if(previous&&vowel.has(previous)&&next&&vowel.has(next))return 'liaison';
 if(previous&&!vowel.has(previous))return 'groupe';
 if(previous&&vowel.has(previous)&&(!next||!vowel.has(next)))return 'fin';
 return 'attaque';
};
const bank=[{...v3,"fr-r":rVoise},{...v3,"fr-r":rVoise}].map(presets=>new Map([...spokenIds].map(key=>{
 const recipe=presets[key], seed=id.get(key.slice(3)).seed;
 const rendered=mix(recipe.layers.map(([delay,params])=>[ms(delay),zzfxSamples(params,seed)]));
 assert(rms(rendered)>0);
 return [key,rendered];
})));
function word(groups, version){
 const parts=[];let cursor=0;
 for(const [w,word] of groups.entries()){
  if(w)cursor+=ms(17);
  for(const [i,name] of word.entries()){
   const key='fr-'+name;
   const changed=name==='r'?contextBank[contextFor(word,i)]:null;
   const raw=version===1&&changed?changed:bank[version].get(key);
   const length=Math.max(changed?.length??0,...bank.map(b=>b.get(key).length));
   const last=i===word.length-1, accented=w===groups.length-1&&vowel.has(name);
   const target=vowel.has(name)?(accented?.108:.094):stops.has(name)?.050:.065;
   const level=target/rms(raw);
   const tailAlign=stops.has(name)?length-raw.length:0;
   const fade=ms(stops.has(name)?1.2:3);
   const pcm=raw.map((v,j)=>v*level*Math.min(1,j/fade,(raw.length-1-j)/fade));
   parts.push([cursor+tailAlign,pcm]);
   cursor+=length-(last?0:ms(stops.has(name)?1:4));
  }
 }
 parts.push([cursor-1,new Float32Array(1)]);
 return mix(parts);
}
function wave(input) {
 const data=Buffer.alloc(44+input.length*2);
 data.write('RIFF',0);data.writeUInt32LE(data.length-8,4);data.write('WAVEfmt ',8);
 data.writeUInt32LE(16,16);data.writeUInt16LE(1,20);data.writeUInt16LE(1,22);
 data.writeUInt32LE(rate,24);data.writeUInt32LE(rate*2,28);data.writeUInt16LE(2,32);data.writeUInt16LE(16,34);
 data.write('data',36);data.writeUInt32LE(input.length*2,40);
 input.forEach((v,i)=>data.writeInt16LE(Math.round(v*32767),44+2*i));
 return data.toString('base64');
}
for(const key of spokenIds){
 if(key==='fr-r')continue;
 for(const next of bank.slice(1))assert.deepEqual(next.get(key),bank[0].get(key));
}
const rows=words.map(([label,phones])=>{
 const rendered=[0,1].map(n=>word(phones,n));
 assert(rendered.every(x=>x.length===rendered[0].length));
 const clips=rendered.map(x=>{
  const gain=.09/rms(x);
  const out=x.map(y=>y*gain);
  assert(out.every(v=>Number.isFinite(v)&&Math.abs(v)<.98));
  return wave(out);
 });
 return {label,clips};
});
assert.equal(new Set(rows.flatMap(r=>r.clips)).size,12);
const doc=`<!doctype html><html lang="fr"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Le R voisé en contexte · AGI-R ZzFX</title>
<style>body{background:#12171c;color:#f2f4f6;font:16px/1.45 system-ui;margin:0}main{max-width:760px;margin:auto;padding:20px}h1{font-size:1.75rem}p{color:#ccd6dc}section{display:flex;align-items:center;gap:8px;flex-wrap:wrap;background:#20282f;border:1px solid #404c55;border-radius:8px;padding:12px;margin:9px 0}strong{min-width:5rem}button,input{font:inherit;color:inherit;background:#182127;border:1px solid #738592;border-radius:5px;padding:6px 10px}button:hover,button:focus-visible{outline:2px solid #ffc364}button[aria-pressed=true]{background:#263f3e;border-color:#94e1cc}input{flex:1;min-width:7rem}#active{min-height:1.4em}small{color:#afe2d9}.answer{color:#ffc364}summary{cursor:pointer;font-weight:650}summary:focus-visible{outline:2px solid #ffc364}</style>
<main><h1>Le R voisé en contexte · ZzFX</h1><p>Six exemples, deux versions chacun. Écoute une version et note les mots entendus, même si tu n’en reconnais qu’un. Essaie ensuite les autres avant d’ouvrir la correction. Recharge pour mélanger les phrases et les versions.</p><div id="trials"></div><p id="active" aria-live="polite"></p><details id="key"><summary>Révéler les phrases et les versions</summary><p><b>R voisé fixe :</b> le R préféré au test précédent. <b>R voisé adapté :</b> plus doux entre les voyelles, friction brève après une consonne et retombée plus sombre en fin de syllabe. Même durée, niveau comparable, deux couches ZzFX uniquement et tous les autres phonèmes inchangés.</p><ol id="answers"></ol></details><p><small>100 % ZzFX, hors jeu. Aucun enregistrement vocal, aucun accès réseau. Les extraits WAV sont intégrés dans cette planche de test uniquement.</small></p></main>
<script>
const rows=${JSON.stringify(rows)};
const shuffle=list=>{for(let i=list.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[list[i],list[j]]=[list[j],list[i]];}return list};
const methods=['R voisé fixe','R voisé adapté'];
const audio=new Audio(); let current;
const active=document.getElementById('active');
for(const [n,row] of shuffle(rows).entries()){
 const section=document.createElement('section');
 const label=document.createElement('strong');label.textContent='Phrase '+(n+1);section.append(label);
 const order=shuffle(row.clips.map((_,i)=>i));
 for(const [i,index] of order.entries()){
  const b=document.createElement('button');const letter='ABC'[i];b.textContent='▶ '+letter;b.type='button';
  b.setAttribute('aria-label','Phrase '+(n+1)+', version '+letter);b.setAttribute('aria-pressed','false');
  b.onclick=async()=>{if(current)current.setAttribute('aria-pressed','false');audio.pause();audio.src='data:audio/wav;base64,'+row.clips[index];current=b;
    b.setAttribute('aria-pressed','true');active.textContent='Phrase '+(n+1)+', version '+letter;
    try{await audio.play()}catch(e){if(e.name!=='AbortError'&&current===b){active.textContent='Lecture bloquée : reclique sur le bouton.';b.setAttribute('aria-pressed','false');}}};
  section.append(b);
 }
 const input=document.createElement('input');input.placeholder='Ce que tu entends';input.autocomplete='off';input.spellcheck=false;input.setAttribute('aria-label','Réponse à la phrase '+(n+1));section.append(input);
 document.getElementById('trials').append(section);
 const li=document.createElement('li');li.textContent=row.label+' : '+order.map((idx,i)=>'ABC'[i]+' = '+methods[idx]).join(' · ');
 document.getElementById('answers').append(li);
}
audio.onended=()=>{if(current)current.setAttribute('aria-pressed','false');};
</script></html>`;
writeFileSync(process.argv[2] ?? new URL('./AGI-R-R-voise-en-contexte.html',import.meta.url),doc);
console.log(rows.length+' phrases, '+rows.flatMap(r=>r.clips).length+' WAV valides, '+Buffer.byteLength(doc)+' octets, '+rate+' Hz.');
