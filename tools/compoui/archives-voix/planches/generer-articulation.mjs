import assert from 'node:assert/strict';
import {writeFileSync} from 'node:fs';
import {speech} from '../../../../src/apps/sound-editor/catalogue/speech.ts';
import {zzfxSamples, ZZFX_RATE as rate} from '../../../../src/audio/zzfx.ts';

const words = [
 ['Va là.',[['v','a'],['l','a']]],
 ['Ouvre la porte.',[['ou','v','r'],['l','a'],['p','or','r','t']]],
 ['La lampe est rouge.',[['l','a'],['l','an','p'],['ai'],['r','ou','zh']]],
 ['Tu peux sortir.',[['t','u'],['p','eu'],['s','or','r','t','i','r']]],
 ['Pose le cube.',[['p','o','z'],['l','schwa'],['k','u','b']]],
 ['Tout va bien.',[['t','ou'],['v','a'],['b','j','in']]],
];
const id = new Map(speech.map(v=>[v.id.slice(3),v]));
const rms = pcm => Math.sqrt(pcm.reduce((s,x)=>s+x*x,0)/pcm.length);
const ms = x => Math.round(x*rate/1000);
const vowel = new Set(['i','u','ou','e','eu','o','ai','oeu','or','a','aa','schwa','in','an','on','un']);
// Rounded synthesis targets, not quoted measurements. See Georgeton et al., F12-1019.
const oral={i:[300,2340,3050],u:[315,1780,2250],ou:[325,790,2240], a:[745,1450,2550],
 or:[550,900,2450],o:[430,810,2550],ai:[560,1940,2630],e:[430,2140,2890],
 eu:[420,1620,2390],schwa:[480,1510,2500],an:[620,1100,2440],in:[520,1760,2530]};
const brightness={i:-1550,u:-720,ou:-350,ai:-1450,eu:-850,or:-570,o:-430,an:-600,in:-1050,
 s:3300,ch:1300,t:3300,k:1700,p:-530,f:1700,v:1420,zh:1250,j:-1700};
const stops=new Set(['p','t','k','b','d','g']);
const hiss=new Set(['f','s','ch','v','z','zh']);
const place={p:900,b:900,m:960,t:1880,d:1880,n:1760,k:1490,g:1490,j:2180,l:1530,r:1320};
const bound=(n,min,max)=>Math.min(max,Math.max(min,n));
function band(source,hz,width,enter=hz,exit=hz) {
 const radius=Math.exp(-Math.PI*width/rate);
 const feed=1-radius;
 let prev=0,older=0;
 const transition=Math.min(ms(22),Math.floor(source.length/3));
 return source.map((x,i)=>{
  const left=Math.max(0,1-i/transition),right=Math.max(0,1-(source.length-1-i)/transition);
  const mid=hz+(enter-hz)*left**2+(exit-hz)*right**2;
  const y=feed*(x-older*.17)+2*radius*Math.cos(2*Math.PI*mid/rate)*prev-radius*radius*older;
  older=prev;prev=y;return y;
 });
}
function shapeVowel(params,seed,name,before,after,reference) {
 const tones=oral[name];if(!tones)return reference;
 const raw=[...params];raw[20]=0;raw[7]=1;
 raw[6]=2;raw[13]=0;
 const excitation=zzfxSamples(raw,seed);
 const first=band(excitation,tones[0],110,tones[0]*.78,tones[0]*.85);
 const loc=tones[1];
 const next=phone=>place[phone] ? loc+(place[phone]-loc)*.65 : loc;
 const second=band(excitation,loc,155,next(before),next(after));
 const third=band(excitation,tones[2],240);
 const nose=(name==='an'||name==='in') ? band(excitation,275,115) : null;
 const ratio=Math.max(1e-6,rms(reference));
 const gains=[first,second,third].map(v=>1/Math.max(1e-6,rms(v)));
 const shaped=excitation.map((_,i)=>{
  const v=(nose?.[i]??0)*.20 + first[i]*gains[0]*(nose?.[i]===undefined?.56:.41)
    + second[i]*gains[1]*.40 + third[i]*gains[2]*.17;
  const fadeIn=Math.min(1,i/ms(5)),fadeOut=Math.min(1,(excitation.length-1-i)/ms(9));
  return v*fadeIn*fadeOut;
 });
 const gain=ratio/Math.max(1e-6,rms(shaped));
 return shaped.map((x,i)=>.88*x*gain+.12*reference[i]);
}
function word(words, method) {
 const buffers=[];
 for(let w=0;w<words.length;w++){
  const group=words[w];
  const lastNucleus=group.findLastIndex(p=>vowel.has(p));
  for(let i=0;i<group.length;i++){
   const name=group[i], {zzfx,seed}=id.get(name);
   const p=[...zzfx]; let gain=1;
   if(method){
    if(w<words.length-1 && ['l','w','j','r','v','z','zh','m','n'].includes(name)){p[4]*=.75;p[5]*=.7;}
    if(vowel.has(name)){
     const accented=w===words.length-1 && i===lastNucleus;
     const weak=group.length<=2 && w<words.length-1;
     p[3]=.004;p[5]=.02;
     p[4]*=accented?1.07:weak?.57:.8;
     p[2]*=accented?.96:weak?.98:1.04;
     p[8]=accented?-.055:-.01;
     gain=accented?1:weak?.8:.93;
    }
    if(['p','t','k'].includes(name))gain=.93;
   }
   if(method>=2){
    if(brightness[name]!==undefined)p[20]=brightness[name];
    if(stops.has(name)){p[3]=.001;p[4]*=.75;p[5]*=.73;}
    if(hiss.has(name)){p[3]=.002;p[4]*=.85;p[5]*=.85;}
   }
   let audio=zzfxSamples(p,seed);
   if(method>=2 && (stops.has(name)||hiss.has(name))){
    const target=stops.has(name)?.086:.076;
    const gain=bound(target/Math.max(1e-6,rms(audio)),.6,2.4);
    audio=audio.map(x=>bound(x*gain,-.86,.86));
   }
   if(method===3 && vowel.has(name))audio=shapeVowel(p,seed,name,group[i-1],group[i+1],audio);
   audio=audio.map(x=>x*gain);
   buffers.push({audio, boundary: i===0, w});
  }
 }
 const starts=[];let end=0;
 for(const [i,b] of buffers.entries()){
  const offset=i===0?0:b.boundary?(method?ms(18):ms(36)):(method?-ms(4):0);
  starts.push(end+offset);end+=offset+b.audio.length;
 }
 const pcm=new Float32Array(end);
 const join=ms(4);
 for(const [j,{audio:b,boundary}] of buffers.entries()){
  const inRamp=method&&j>0&&!boundary;
  const outRamp=method&&j+1<buffers.length&&!buffers[j+1].boundary;
  for(let i=0;i<b.length;i++){
   const gIn=inRamp&&i<join?i/join:1;
   const gOut=outRamp&&i>=b.length-join?(b.length-i)/join:1;
   pcm[starts[j]+i]+=b[i]*gIn*gOut;
  }
 }
 const gain=.10/rms(pcm); const out=pcm.map(x=>x*gain);
 assert(out.every(x=>Number.isFinite(x)&&Math.abs(x)<.97));
 assert(Math.abs(rms(out)-.10)<1e-6);
 assert(out.length>=ms(240)&&out.length<ms(3000));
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
const rows=words.map(([label,phones])=>({label,clips:[1,2,3].map(method=>wave(word(phones,method)))}));
assert.equal(new Set(rows.flatMap(r=>r.clips)).size,rows.flatMap(r=>r.clips).length);
const doc=`<!doctype html><html lang="fr"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Articulation · AGI-R ZzFX</title>
<style>body{background:#12171c;color:#f2f4f6;font:16px/1.45 system-ui;margin:0}main{max-width:760px;margin:auto;padding:20px}h1{font-size:1.75rem}p{color:#ccd6dc}section{display:flex;align-items:center;gap:8px;flex-wrap:wrap;background:#20282f;border:1px solid #404c55;border-radius:8px;padding:12px;margin:9px 0}strong{min-width:5rem}button,input{font:inherit;color:inherit;background:#182127;border:1px solid #738592;border-radius:5px;padding:6px 10px}button:hover,button:focus-visible{outline:2px solid #ffc364}button[aria-pressed=true]{background:#263f3e;border-color:#94e1cc}input{flex:1;min-width:7rem}#active{min-height:1.4em}small{color:#afe2d9}.answer{color:#ffc364}summary{cursor:pointer;font-weight:650}summary:focus-visible{outline:2px solid #ffc364}</style>
<main><h1>Articulation · ZzFX</h1><p>Six phrases, trois versions par phrase. Écoute une version et note les mots entendus, même si tu n’en reconnais qu’un. Essaie ensuite les autres avant d’ouvrir la correction. Recharge pour mélanger les phrases et les versions.</p><div id="trials"></div><p id="active" aria-live="polite"></p><details id="key"><summary>Révéler les phrases et les versions</summary><p><b>Témoin :</b> version rythmée du premier test. <b>ZzFX natif :</b> filtres, attaques et niveaux retouchés. <b>ZzFX + résonances :</b> même source avec un timbre de voyelle modelé et des transitions vers les consonnes, calculés hors jeu. Niveau RMS comparable, pas mesure de sonie. Repères du timbre : <a style="color:#afe2d9" href="https://aclanthology.org/F12-1019/">Georgeton et al.</a> (réglages expérimentaux, pas valeurs du corpus).</p><ol id="answers"></ol></details><p><small>100 % ZzFX, hors jeu. Aucun enregistrement vocal. Écoute utilisable hors ligne. Les extraits WAV sont intégrés dans cette planche de test uniquement.</small></p></main>
<script>
const rows=${JSON.stringify(rows)};
const shuffle=list=>{for(let i=list.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[list[i],list[j]]=[list[j],list[i]];}return list};
const methods=['Témoin','ZzFX natif','ZzFX + résonances'];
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
writeFileSync(process.argv[2] ?? new URL('./AGI-R-articulation-ZzFX.html',import.meta.url),doc);
console.log(rows.length+' phrases, '+rows.flatMap(r=>r.clips).length+' WAV valides, '+Buffer.byteLength(doc)+' octets, '+rate+' Hz.');
