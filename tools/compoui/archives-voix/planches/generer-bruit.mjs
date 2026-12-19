import assert from 'node:assert/strict';
import {writeFileSync} from 'node:fs';
import {speech} from '../../../../src/apps/sound-editor/catalogue/speech.ts';
import {zzfxSamples, ZZFX_RATE as rate} from '../../../../src/audio/zzfx.ts';

const words=[
 ['Ouvre le sas.', [['ou','v','r'],['l','schwa'],['s','a','s']],2],
 ['Pousse le bouton.', [['p','ou','s'],['l','schwa'],['b','ou','t','on']],2],
 ['Prends la clé.', [['p','r','an'],['l','a'],['k','l','e']],2],
 ['Suis le câble.', [['s','hui','i'],['l','schwa'],['k','a','b','l']],2],
 ['Ferme la grille.', [['f','ai','r','m'],['l','a'],['g','r','i','j']],2],
 ['Le moteur tourne.', [['l','schwa'],['m','or','t','oeu','r'],['t','ou','r','n']],1],
];
const id = new Map(speech.map(v=>[v.id.slice(3),v]));
const rms = pcm => Math.sqrt(pcm.reduce((s,x)=>s+x*x,0)/pcm.length);
const ms = x => Math.round(x*rate/1000);
const vowel = new Set(['i','u','ou','e','eu','o','ai','oeu','or','a','aa','schwa','in','an','on','un']);
// Rounded synthesis targets, not quoted measurements. See Georgeton et al., F12-1019.
const oral={i:[300,2340,3050],u:[315,1780,2250],ou:[325,790,2240], a:[745,1450,2550],
 or:[550,900,2450],o:[430,810,2550],ai:[560,1940,2630],e:[430,2140,2890],
 eu:[420,1620,2390],schwa:[480,1510,2500],an:[620,1100,2440],in:[520,1760,2530],on:[450,830,2240]};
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
// Deliberately spaced synthesis targets, not replacement presets or empirical means.
const oralAB = {
 i:{tone:[300,2430,3300], mix:[.43,.54,.27]},
 u:{tone:[300,1820,2090], mix:[.55,.47,.12]},
 ou:{tone:[310,725,2210], mix:[.58,.42,.09]},
};
function shapeVowel(params,seed,name,before,after,reference,variant=false) {
 const target=variant?oralAB[name]:undefined;
 const tones=target?.tone??oral[name];if(!tones)return reference;
 const weights=target?.mix??[.56,.40,.17];
 const raw=[...params];raw[20]=0;raw[7]=1;
 raw[6]=2;raw[13]=0;
 const excitation=zzfxSamples(raw,seed);
 const first=band(excitation,tones[0],110,tones[0]*.78,tones[0]*.85);
 const loc=tones[1];
 const next=phone=>place[phone] ? loc+(place[phone]-loc)*.65 : loc;
 const second=band(excitation,loc,155,next(before),next(after));
 const third=band(excitation,tones[2],240);
 const nose=(name==='an'||name==='in'||name==='on') ? band(excitation,275,115) : null;
 const ratio=Math.max(1e-6,rms(reference));
 const gains=[first,second,third].map(v=>1/Math.max(1e-6,rms(v)));
 const shaped=excitation.map((_,i)=>{
  const v=(nose?.[i]??0)*.20 + first[i]*gains[0]*(nose?.[i]===undefined?weights[0]:.41)
    + second[i]*gains[1]*weights[1] + third[i]*gains[2]*weights[2];
  const fadeIn=Math.min(1,i/ms(5)),fadeOut=Math.min(1,(excitation.length-1-i)/ms(9));
  return v*fadeIn*fadeOut;
 });
 const gain=ratio/Math.max(1e-6,rms(shaped));
 return shaped.map((x,i)=>.88*x*gain+.12*reference[i]);
}
// Candidate: two short native ZzFX voices only when a consonant needs them.
const burstHz={p:680,t:4300,k:2350,b:760,d:3600,g:2000};
const fricHz={s:4300,ch:2100,f:2500,z:4100,zh:2050,v:2200};
function shapedConsonant(base,name,seed,isCoda) {
 if(!stops.has(name)&&!hiss.has(name)) return base;
 const voiced=['b','d','g','v','z','zh'].includes(name);
 const stop=stops.has(name);
 const n=base.length, span=n/rate;
 const cutoff=(stop?burstHz:fricHz)[name];
 // ZzFX internally doubles its filter setting, so use half the desired cutoff.
 const color=['p','b','k','g','ch','zh'].includes(name)?-cutoff/2:cutoff/2;
 const params=[.48,0,stop?122:102,.001,Math.max(0,span-.005),.006,4,1,0,0,0,0,0,.2,0,0,0,1,0,0,color];
 const breath=zzfxSamples(params,seed+43);
 const hum=voiced?zzfxSamples([.4,0,127,.002,Math.max(0,span-.004),.004,2,1,0,0,0,0,0,0,0,0,0,1,0,0,-230],seed):null;
 const clip=new Float32Array(n);
 const start=(isCoda?.53:.30)*n;
 const width=ms(name==='p'||name==='b'?5:name==='t'||name==='d'?7:9);
 for(let i=0;i<n;i++){
  const t=i/(n-1), edge=Math.min(1,i/ms(2),(n-1-i)/ms(3));
  const tail=Math.max(0,(i-start)/width);
  const release=i<start?0:(1-Math.exp(-tail*5))*Math.exp(-tail*1.1);
  const envelope=stop?release:(.55+.45*t)*Math.sin(Math.PI*t)**.48;
  const tone=hum?.[i]??0;
  clip[i]=edge*((breath[i]??0)*envelope+tone*(stop?.14:.24)*(1-.55*t));
 }
 const ref=rms(base), gain=bound(ref/Math.max(1e-8,rms(clip)),.3,4);
 return clip.map((x,i)=>bound(.88*x*gain+.12*base[i],-.69,.69));
}
// Voiced ZzFX excitation with a low nasal resonance and a mild spectral zero.
const nasalTargets={an:[650,1140,2400,875,.24],in:[515,1790,2580,1120,.17],on:[420,820,2330,660,.29]};
function notch(source,hz,width){
 const w=2*Math.PI*hz/rate,a=Math.sin(w)*width/(2*hz);
 const inv=1/(1+a), b1=-2*Math.cos(w)*inv, a2=(1-a)*inv;
 let x1=0,x2=0,y1=0,y2=0;
 return source.map(x=>{
  const y=inv*(x+x2)+b1*(x1-y1)-a2*y2;
  x2=x1;x1=x;y2=y1;y1=y;return y;
 });
}
function nasalColor(params,seed,name,before,after,ref){
 const [f1,f2,f3,zero,depth]=nasalTargets[name];
 const p=[...params];p[20]=0;p[13]=0;p[6]=2;p[7]=1;
 const x=zzfxSamples(p,seed);
 const low=band(x,270,145);
 const anchor=phone=>place[phone]?f2+.48*(place[phone]-f2):f2;
 const bands=[band(x,f1,160,f1*.85,f1*.88),band(x,f2,208,anchor(before),anchor(after)),band(x,f3,260)];
 const weights=[.51,.39,.13];
 const coefficients=bands.map((v,i)=>weights[i]/Math.max(1e-6,rms(v)));
 const core=x.map((_,i)=>bands.reduce((s,v,j)=>s+v[i]*coefficients[j],0));
 const cut=notch(core,zero,210);
 const noseNorm=1/Math.max(1e-6,rms(low));
 const mixed=x.map((_,i)=>{
  const t=i/(x.length-1);
  const nasality=depth*(.55+.45*t);
  const envelope=Math.min(1,i/ms(5),(x.length-1-i)/ms(9));
  return envelope*((.46*core[i]+.54*cut[i])*(1-nasality)+nasality*low[i]*noseNorm);
 });
 const normal=rms(ref)/Math.max(1e-6,rms(mixed));
 return mixed.map((v,i)=>.9*v*normal+.1*ref[i]);
}
// One continuous ZzFX excitation through a glide and its following vowel.
const glideTones={w:[275,680,2170],hui:[288,1510,2130],j:[270,2480,3090]};
function motionBand(source,start,end,width,from,to) {
 const radius=Math.exp(-Math.PI*width/rate);
 let y1=0,y2=0;
 return source.map((x,i)=>{
  const t=bound((i-from)/(to-from),0,1);
  const a=t*t*(3-2*t);
  const hz=start+(end-start)*a;
  const y=(1-radius)*x+2*radius*Math.cos(2*Math.PI*hz/rate)*y1-radius*radius*y2;
  y2=y1;y1=y;return y;
 });
}
function glueGlide(a,b) {
 const join=ms(4), at=a.audio.length-join, n=at+b.audio.length;
 const full=zzfxSamples([.5,0,b.pitch,.005,(n+1)/rate-.025,.02,2,1,-.027],a.seed);
 assert(full.length>=n);
 const src=full.subarray(0,n);
 const enter=glideTones[a.name], end=oral[b.name];
 const layers=enter.map((f,i)=>motionBand(src,f,end[i],[110,160,230][i],at*.20,at+ms(21)));
 const mix=[.54,.40,.15].map((x,i)=>x/Math.max(1e-6,rms(layers[i])));
 const donor=src.map((_,i)=>layers.reduce((v,p,j)=>v+p[i]*mix[j],0)*Math.min(1,i/ms(5),(n-1-i)/ms(9))*(.60+.40*bound(i/at,0,1)));
 const target=Math.sqrt((rms(a.audio)**2*a.audio.length+rms(b.audio)**2*b.audio.length)/(a.audio.length+b.audio.length));
 const scale=target/Math.max(1e-6,rms(donor));
 let fused=donor.map((x,i)=>{
  if(!nasalTargets[b.name] || i<at) return x*scale;
  // Preserve the established nasal target after a short hand-off.
  const blend=bound((i-at)/ms(38),0,1);
  return x*scale*(1-blend)+b.audio[i-at]*blend;
 });
 assert(fused.length===n);
 a.audio=fused.slice(0,a.audio.length);
 b.audio=fused.slice(at);
}
// One ZzFX oscillator; an extra short ZzFX noise component only for the R.
const sonorants={
 l:{bands:[390,1380,2540],mix:[.60,.31,.16],width:[120,200,290]},
 r:{bands:[410,1250,2240],mix:[.53,.22,.11],width:[185,270,330]},
 m:{bands:[255,870,2010],mix:[.78,.24,.08],width:[120,150,240],zero:1050},
 n:{bands:[275,1710,2570],mix:[.72,.34,.12],width:[127,182,275],zero:1360},
};
function sculptSonorant(base,params,seed,name,next) {
 const spec=sonorants[name];if(!spec)return base;
 const recipe=[...params];recipe[6]=2;recipe[7]=1;recipe[13]=0;recipe[20]=0;
 const source=zzfxSamples(recipe,seed);
 const nextVowel=oral[next];
 const layers=spec.bands.map((hz,i)=>{
  const arrive=nextVowel?hz+.34*(nextVowel[i]-hz):hz;
  const x=band(source,hz,spec.width[i],hz,arrive);
  return x;
 });
 const mix=spec.mix.map((g,i)=>g/Math.max(1e-6,rms(layers[i])));
 const sum=source.map((_,i)=>layers.reduce((v,s,j)=>v+s[i]*mix[j],0));
 const core=spec.zero?notch(sum,spec.zero,200):sum;
 const n=base.length;
 const rNoise=name==='r'?zzfxSamples([.45,0,105,.004,Math.max(0,n/rate-.013),.01,4,1,0,0,0,0,0,.2,0,0,0,1,0,0,-1400],seed+55):null;
 const colored=core.map((x,i)=>{
  const t=i/(n-1);
  const fade=Math.min(1,i/ms(5),(n-1-i)/ms(7));
  const roughness=rNoise?.[i]??0;
  return fade*(x*(name==='l'?.75+.25*t:1)+roughness*(1.9+.45*Math.sin(t*5*Math.PI)));
 });
 const g=rms(base)/Math.max(1e-6,rms(colored));
 const blend=.85;
 return colored.map((x,i)=>blend*x*g+(1-blend)*base[i]);
}
function word(words, method, focus) {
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
    if((method>=10 || method===2)){
     const key=w===focus;
     if(vowel.has(name)){
      const head=i===lastNucleus && key;
      p[4]*=head?1.27:key?1.06:.93;
      p[2]*=head?1.15:key?1.025:.97;
      if(head)p[8]=-.14;
      gain*=head?1.15:key?1.05:.94;
     }else if(key)gain*=1.08;
    }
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
   if(method>=3 && vowel.has(name)){
    const ref=shapeVowel(p,seed,name,group[i-1],group[i+1],audio);
    if(method>=7 && oralAB[name]){
     const candidate=shapeVowel(p,seed,name,group[i-1],group[i+1],audio,true);
     assert.equal(ref.length,candidate.length);
     const scale=rms(ref)/rms(candidate);
     audio=candidate.map(x=>x*scale);
    }else audio=ref;
   }
   if(method>=4||method===2)audio=shapedConsonant(audio,name,seed,i===group.length-1);
   if(method>=5 && nasalTargets[name])audio=nasalColor(p,seed,name,group[i-1],group[i+1],audio);
   if(method>=9)audio=sculptSonorant(audio,p,seed,name,group[i+1]);
   audio=audio.map(x=>x*gain);
   buffers.push({audio, boundary: i===0, w,name,pitch:p[2],seed});
  }
 }
 if(method>=6)for(let i=0;i+1<buffers.length;i++){const a=buffers[i],b=buffers[i+1];if(a.w===b.w && glideTones[a.name] && oral[b.name])glueGlide(a,b);}
 const starts=[];let end=0;
 for(const [i,b] of buffers.entries()){
  const offset=i===0?0:b.boundary?((method>=10 || method===2)?ms(b.w===focus?42:b.w===focus+1?32:12):method?ms(18):ms(36)):(method?-ms(4):0);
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
   const voiceName=buffers[j].name;
   const boost=method===11?(stops.has(voiceName)?1.60:hiss.has(voiceName)?1.28:sonorants[voiceName]?1.12:1):1;
   pcm[starts[j]+i]+=b[i]*gIn*gOut*boost;
  }
 }
 return pcm;
}
function calibrate(pcm,gain){const out=pcm.map(x=>x*gain);
 assert(out.every(x=>Number.isFinite(x)&&Math.abs(x)<.97));
 assert(rms(out)>.075&&rms(out)<.125);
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
// Fixed machine ambiance: same synthetic bed, same target speech RMS.
function machine(length,seed) {
 const sec=length/rate;
 const buzz=zzfxSamples([.4,0,66,.055,sec,.02,2,1,-.005,0,0,0,0,0,0,0,0,1,0,0,-380],seed);
 const whirr=zzfxSamples([.4,0,84,.05,sec,.025,4,1,0,0,0,0,0,.4,0,0,0,1,0,0,-800],seed+33);
 const bed=Float32Array.from({length},(_,i)=>(buzz[i]*.66+whirr[i]*.34)*(.86+.14*Math.sin(i/rate*2*Math.PI*3)));
 const gain=(.10/10**(7/20))/rms(bed);
 return bed.map(x=>x*gain);
}
const rows=words.map(([label,phones,focus],i)=>{
 const rendered=[10,11].map(mode=>word(phones,mode,focus));
 assert.equal(rendered[0].length,rendered[1].length);
 const pad=ms(130), total=rendered[0].length+2*pad;
 const bed=machine(total,402+i);
 const fades=bed.map((x,j)=>x*Math.min(1,j/ms(30),(total-1-j)/ms(45)));
 const clips=rendered.map(raw=>{
  const voice=calibrate(raw,.10/rms(raw));
  const dry=new Float32Array(total);dry.set(voice,pad);
  const wet=dry.map((x,j)=>x+fades[j]);
  assert(wet.every(x=>Number.isFinite(x)&&Math.abs(x)<.95));
  assert(Math.abs(20*Math.log10(rms(voice)/rms(fades.subarray(pad,pad+voice.length)))-7)<.8);
  return [wave(dry),wave(wet)];
 });
 return {label,clips};
});
assert.equal(new Set(rows.flatMap(r=>r.clips.flat())).size,24);
const doc=`<!doctype html><html lang="fr"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Voix et bruit de machine · AGI-R ZzFX</title>
<style>body{background:#12171c;color:#f2f4f6;font:16px/1.45 system-ui;margin:0}main{max-width:760px;margin:auto;padding:20px}h1{font-size:1.75rem}p{color:#ccd6dc}section{display:flex;align-items:center;gap:8px;flex-wrap:wrap;background:#20282f;border:1px solid #404c55;border-radius:8px;padding:12px;margin:9px 0}strong{min-width:5rem}button,input{font:inherit;color:inherit;background:#182127;border:1px solid #738592;border-radius:5px;padding:6px 10px}button:hover,button:focus-visible{outline:2px solid #ffc364}button[aria-pressed=true]{background:#263f3e;border-color:#94e1cc}input{flex:1;min-width:7rem}#active{min-height:1.4em}small{color:#afe2d9}.answer{color:#ffc364}summary{cursor:pointer;font-weight:650}summary:focus-visible{outline:2px solid #ffc364}</style>
<main><h1>Voix et bruit de machine · ZzFX</h1><p>Six phrases, deux versions par phrase. Écoute une version et note les mots entendus, même si tu n’en reconnais qu’un. Essaie ensuite les autres avant d’ouvrir la correction. Le bruit est activé au départ. Coche ou décoche pour comparer le même extrait.</p><p><label><input id="noise" type="checkbox" checked> Bruit de machine</label></p><div id="trials"></div><p id="active" aria-live="polite"></p><details id="key"><summary>Révéler les phrases et les versions</summary><p><b>Témoin :</b> la voix combinée du dernier test. <b>Consonnes présentes :</b> attaques renforcées, même durée et même niveau global de voix. Les deux versions reçoivent exactement le même fond sonore synthétique ; la voix le dépasse d’environ 7 dB RMS.</p><ol id="answers"></ol></details><p><small>Source ZzFX, essai hors jeu. Aucun enregistrement vocal. Écoute utilisable hors ligne. Les extraits WAV sont intégrés dans cette planche de test uniquement.</small></p></main>
<script>
const rows=${JSON.stringify(rows)};
const shuffle=list=>{for(let i=list.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[list[i],list[j]]=[list[j],list[i]];}return list};
const methods=['Témoin','Consonnes présentes'];
const audio=new Audio(); let current;
const noise=document.getElementById("noise");
noise.onchange=()=>{audio.pause();if(current)current.setAttribute("aria-pressed","false");active.textContent=noise.checked?"Bruit activé":"Bruit coupé";};
const active=document.getElementById('active');
for(const [n,row] of shuffle(rows).entries()){
 const section=document.createElement('section');
 const label=document.createElement('strong');label.textContent='Phrase '+(n+1);section.append(label);
 const order=shuffle(row.clips.map((_,i)=>i));
 for(const [i,index] of order.entries()){
  const b=document.createElement('button');const letter='ABC'[i];b.textContent='▶ '+letter;b.type='button';
  b.setAttribute('aria-label','Phrase '+(n+1)+', version '+letter);b.setAttribute('aria-pressed','false');
  b.onclick=async()=>{if(current)current.setAttribute('aria-pressed','false');audio.pause();audio.src='data:audio/wav;base64,'+row.clips[index][Number(noise.checked)];current=b;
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
writeFileSync(process.argv[2] ?? new URL('./AGI-R-voix-bruit-machine-ZzFX.html',import.meta.url),doc);
console.log(rows.length+' phrases, '+rows.flatMap(r=>r.clips.flat()).length+' WAV valides, '+Buffer.byteLength(doc)+' octets, '+rate+' Hz.');
