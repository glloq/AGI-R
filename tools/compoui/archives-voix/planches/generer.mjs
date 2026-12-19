import assert from 'node:assert/strict';
import {writeFileSync} from 'node:fs';
import {speech} from '../../../../src/apps/sound-editor/catalogue/speech.ts';
import {zzfxSamples, ZZFX_RATE as rate} from '../../../../src/audio/zzfx.ts';

const words = [
 ['pile',['p','i','l']],['pull',['p','u','l']],['poule',['p','ou','l']],
 ['pain',['p','in']],['pan',['p','an']],['pont',['p','on']],
 ['pas',['p','a']],['tas',['t','a']],['cas',['k','a']],['ça',['s','a']],['chat',['ch','a']],
];
const id = new Map(speech.map(v=>[v.id.slice(3),v]));
const rms = pcm => Math.sqrt(pcm.reduce((s,x)=>s+x*x,0)/pcm.length);
const ms = x => Math.round(x*rate/1000);
const filters = {i:-1450,u:-700,ou:-320,s:3500,ch:1200,t:3300,k:1700};
function word(parts, method) {
 const buffers = parts.map((name,i)=>{
  const {zzfx,seed}=id.get(name);
  const p=[...zzfx];
  if(method===2 && filters[name]!==undefined)p[20]=filters[name];
  if(method>=1){
   if(i===1){p[3]=.004;p[4]*=.83;p[5]=.02;}
   if(i===parts.length-1 && name==='l'){p[4]=.044;p[5]=.015;}
  }
  const b=zzfxSamples(p,seed);
  if(name==='l')return b.map(x=>x*.72);
  return b;
 });
 const join = method ? ms(4) : 0;
 const pcm=new Float32Array(buffers.reduce((s,b)=>s+b.length,0)-join*(buffers.length-1));
 let start=0;
 for(let j=0;j<buffers.length;j++){
  const b=buffers[j];
  for(let i=0;i<b.length;i++){
   const rampIn=j&&i<join?i/join:1;
   const rampOut=j<buffers.length-1&&i>=b.length-join?(b.length-i)/join:1;
   pcm[start+i]+=b[i]*rampIn*rampOut;
  }
  start+=b.length-join;
 }
 const scale=.11/rms(pcm);
 const out=pcm.map(x=>x*scale);
 assert(out.every(x=>Number.isFinite(x)&&Math.abs(x)<.95));
 assert(Math.abs(rms(out)-.11)<1e-6);
 return out;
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
const rows=words.map(([label,phones])=>({label,clips:[0,1,2].map(method=>wave(word(phones,method)))}));
for(const r of rows) if(r.clips[1]===r.clips[2])r.clips.pop();
assert.equal(new Set(rows.flatMap(r=>r.clips)).size,rows.flatMap(r=>r.clips).length);
const doc=`<!doctype html><html lang="fr"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Tests de mots · AGI-R ZzFX</title>
<style>body{background:#12171c;color:#f2f4f6;font:16px/1.45 system-ui;margin:0}main{max-width:760px;margin:auto;padding:20px}h1{font-size:1.75rem}p{color:#ccd6dc}section{display:flex;align-items:center;gap:8px;flex-wrap:wrap;background:#20282f;border:1px solid #404c55;border-radius:8px;padding:12px;margin:9px 0}strong{min-width:5rem}button,input{font:inherit;color:inherit;background:#182127;border:1px solid #738592;border-radius:5px;padding:6px 10px}button:hover,button:focus-visible{outline:2px solid #ffc364}button[aria-pressed=true]{background:#263f3e;border-color:#94e1cc}input{flex:1;min-width:7rem}#active{min-height:1.4em}small{color:#afe2d9}.answer{color:#ffc364}summary{cursor:pointer;font-weight:650}summary:focus-visible{outline:2px solid #ffc364}</style>
<main><h1>Tests de mots · ZzFX</h1><p>Onze mots, deux ou trois versions chacun. Écoute d’abord une seule version par mot et note ce que tu entends, ou « ? ». Compare ensuite les autres sans ouvrir la correction. Recharge pour mélanger les mots et les versions.</p><div id="trials"></div><p id="active" aria-live="polite"></p><details id="key"><summary>Révéler les mots et les versions</summary><p><b>Référence :</b> recettes du Lab mises bout à bout. <b>Raccord :</b> mêmes timbres, voyelle raccourcie et raccord de 4 ms. <b>Raccord + filtre :</b> même montage, réglages ZzFX modifiés pour certains sons. Les trois versions sont alignées en niveau RMS par mot, pas en sonie perçue.</p><ol id="answers"></ol></details><p><small>100 % ZzFX, hors jeu. Aucun enregistrement vocal, aucun accès réseau. Les extraits WAV sont intégrés dans cette planche de test uniquement.</small></p></main>
<script>
const rows=${JSON.stringify(rows)};
const shuffle=list=>{for(let i=list.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[list[i],list[j]]=[list[j],list[i]];}return list};
const methods=['Référence','Raccord','Raccord + filtre'];
const audio=new Audio(); let current;
const active=document.getElementById('active');
for(const [n,row] of shuffle(rows).entries()){
 const section=document.createElement('section');
 const label=document.createElement('strong');label.textContent='Mot '+(n+1);section.append(label);
 const order=shuffle(row.clips.map((_,i)=>i));
 for(const [i,index] of order.entries()){
  const b=document.createElement('button');const letter='ABC'[i];b.textContent='▶ '+letter;b.type='button';
  b.setAttribute('aria-label','Mot '+(n+1)+', version '+letter);b.setAttribute('aria-pressed','false');
  b.onclick=async()=>{if(current)current.setAttribute('aria-pressed','false');audio.pause();audio.src='data:audio/wav;base64,'+row.clips[index];current=b;
    b.setAttribute('aria-pressed','true');active.textContent='Mot '+(n+1)+', version '+letter;
    try{await audio.play()}catch(e){if(e.name!=='AbortError'&&current===b){active.textContent='Lecture bloquée : reclique sur le bouton.';b.setAttribute('aria-pressed','false');}}};
  section.append(b);
 }
 const input=document.createElement('input');input.placeholder='Ce que tu entends';input.autocomplete='off';input.spellcheck=false;input.setAttribute('aria-label','Réponse au mot '+(n+1));section.append(input);
 document.getElementById('trials').append(section);
 const li=document.createElement('li');li.textContent=row.label+' : '+order.map((idx,i)=>'ABC'[i]+' = '+methods[idx]).join(' · ');
 document.getElementById('answers').append(li);
}
audio.onended=()=>{if(current)current.setAttribute('aria-pressed','false');};
</script></html>`;
writeFileSync(process.argv[2] ?? new URL('./AGI-R-tests-mots-ZzFX.html',import.meta.url),doc);
console.log(rows.length+' mots, '+rows.flatMap(r=>r.clips).length+' WAV valides, '+Buffer.byteLength(doc)+' octets, '+rate+' Hz.');
