'use strict';
const $=id=>document.getElementById(id);
const text=$('text'),phones=$('phones'),audio=$('audio'),speed=$('speed'),status=$('status');
const dictionary=Object.assign(Object.create(null),{
 le:'l schwa',la:'l a',les:'l e',un:'un',une:'u n',des:'d e',du:'d u',de:'d schwa',ce:'s schwa',cette:'s ai t',ces:'s e',
 et:'e',est:'ai',sont:'s on',il:'i l',elle:'ai l',ils:'i l',elles:'ai l',je:'zh schwa',tu:'t u',on:'on',nous:'n ou',vous:'v ou',
 me:'m schwa',te:'t schwa',se:'s schwa',pas:'p a',ne:'n schwa',non:'n on',oui:'w i',ça:'s a',va:'v a',fait:'f ai',fais:'f ai',
 vers:'v ai r',dans:'d an',sur:'s u r',sous:'s ou',par:'p a r',pour:'p ou r',avec:'a v ai k',sans:'s an',au:'o',aux:'o',
 tout:'t ou',tous:'t ou',plus:'p l u',bien:'b j in',très:'t r ai',ici:'i s i',là:'l a',vite:'v i t',
 robot:'r o b o',robots:'r o b o',sas:'s a s',porte:'p or r t',portes:'p or r t',cube:'k u b',brun:'b r un',
 ouvre:'ou v r',ouvrir:'ou v r i r',ferme:'f ai r m',fermer:'f ai r m e',prends:'p r an',prendre:'p r an d r',
 active:'a k t i v',désactive:'d e z a k t i v',lumière:'l u m j ai r',lampe:'l an p',allume:'a l u m',éteins:'e t in',
 bouton:'b ou t on',pousse:'p ou s',tire:'t i r',lève:'l ai v',pose:'p o z',coupe:'k ou p',chou:'ch ou',joue:'zh ou',cœur:'k oeu r',coeur:'k oeu r',queue:'k eu',cas:'k a',ca:'k a',moteur:'m or t oeu r',
 gauche:'g o ch',droite:'d r w a t',avance:'a v an s',recule:'r schwa k u l',arrête:'a r ai t',tourne:'t ou r n',bouge:'b ou zh',
 sortie:'s or r t i',sortir:'s or r t i r',ouvert:'ou v ai r',ouverte:'ou v ai r t',fermé:'f ai r m e',
 vert:'v ai r',verte:'v ai r t',rouge:'r ou zh',bleu:'b l eu',bleue:'b l eu',jaune:'zh o n',code:'k or d',clé:'k l e',
 essai:'ai s ai',test:'t ai s t',bonjour:'b on zh ou r',salut:'s a l u',merci:'m ai r s i',batterie:'b a t r i',
 zero:'z e r o',zéro:'z e r o',deux:'d eu',trois:'t r w a',quatre:'k a t r',cinq:'s in k',six:'s i s',sept:'s ai t',huit:'hui i',neuf:'n oeu f',
 c:'s',d:'d',j:'zh',l:'l',m:'m',n:'n',qu:'k',s:'s',t:'t',
});
const nums=['zéro','un','deux','trois','quatre','cinq','six','sept','huit','neuf'];
const vowels=/^[aeiouyàâäéèêëîïôöùûüœ]/;
const graph=[
 ['eaux','o'],['eau','o'],['oeu','oeu'],['œu','oeu'],['ain','in',1],['ein','in',1],['oin','w in',1],['ien','j in',1],
 ['aim','in',1],['in','in',1],['im','in',1],['un','un',1],['um','un',1],['an','an',1],['am','an',1],['en','an',1],['em','an',1],['on','on',1],['om','on',1],
 ['ch','ch'],['gn','gn'],['ph','f'],['th','t'],['sh','ch'],['qu','k'],['ou','ou'],['oi','w a'],['au','o'],['eu','eu'],['ai','ai'],['ei','ai'],
];
const letters={a:'a',à:'a',â:'aa',ä:'a',b:'b',ç:'s',d:'d',e:'schwa',é:'e',è:'ai',ê:'ai',ë:'ai',f:'f',h:'',i:'i',î:'i',ï:'i',j:'zh',k:'k',l:'l',m:'m',n:'n',o:'or',ô:'o',ö:'eu',p:'p',q:'k',r:'r',t:'t',u:'u',ù:'u',û:'u',ü:'u',v:'v',w:'w',x:'k s',y:'i',ÿ:'i',z:'z',œ:'oeu'};
function guessed(w){
 if(w.length>3&&w.endsWith('er'))w=w.slice(0,-2)+'é';
 if(w.length>3&&w.endsWith('ez'))w=w.slice(0,-2)+'é';
 if(w.length>3)w=w.replace(/[sxzd]$/,'');
 let out=[];
 for(let i=0;i<w.length;){
  const tail=w.slice(i), c=w[i], next=w[i+1]||'', last=i+1===w.length;
  const item=graph.find(([a,,nasal])=>tail.startsWith(a)&&(!nasal||!(vowels.test(tail.slice(a.length))||tail[a.length]===a.at(-1))));
  let v;
  if(item){v=item[1];i+=item[0].length;}
  else{
   if(c==='g'&&next==='u'&&/^[eiéèêy]/.test(w[i+2]||'')){v='g';i++;}
   else if(c==='g')v=/^[eiéèêy]/.test(next)?'zh':'g';
   else if(c==='c')v=/^[eiéèêy]/.test(next)?'s':'k';
   else if(c==='s')v=vowels.test(w[i-1]||'')&&vowels.test(next)?'z':'s';
   else if(last&&c==='e'&&out.length)v='';
   else if(last&&c==='t'&&w.length>3)v='';
   else v=letters[c]||'';
   i++;if(next===c&&!vowels.test(c))i++;
  }
  if(v)out.push(...v.split(' '));
 }
 return out;
}
const punctuation={'|':24,',':70,';':110,':':120,'.':175,'?':165,'!':185,'…':220};
const gap=t=>Object.hasOwn(punctuation,t);
function transcribe(value){
 const out=[], uncertain=new Set(), dropped=new Set();
 const words=value.normalize('NFC').toLocaleLowerCase('fr-FR').match(/\p{L}+|[0-9]|[.!?,;:\n…]|[^\s'’\-–—]/gu)||[];
 for(let w of words){
  if(/^[.!?,;:\n…]$/.test(w)){
   const stop=w==='\n'?'.':w;
   if(out.length&&gap(out.at(-1))&&punctuation[stop]>=punctuation[out.at(-1)])out[out.length-1]=stop;
   continue;
  }
  if(/^[0-9]$/.test(w))w=nums[Number(w)];
  if(!/^\p{L}+$/u.test(w)){dropped.add(w);continue;}
  let p;
  if(Object.hasOwn(dictionary,w))p=dictionary[w].split(' ');
  else{uncertain.add(w);p=guessed(w);}
  if(p.length)out.push(...p,'|');
 }
 while(out.at(-1)==='|')out.pop();
 return {tokens:out,uncertain:[...uncertain],dropped:[...dropped]};
}
let info,manual=false,previousUrl='';
function regenerate(){
 info=transcribe(text.value);
 phones.value=info.tokens.join(' ');
 $('count').textContent=text.value.length;
 manual=false;
}
const ms=n=>Math.round(ZZFX_RATE*n/1000);
const cache=new Map();
const voices={
 zia:{rate:150,pitch:4,tone:1.04,pause:.89,accent:1.0,noise:.92,melody:.48,note:'Nette, peu de souffle, pauses courtes.'},
 ronds:{rate:150,pitch:-15,tone:.84,pause:1.20,accent:.96,noise:1.03,melody:.35,note:'Plus grave et posée, timbre plus rond.'},
 points1:{rate:170,pitch:-6,tone:.94,pause:1.04,accent:1.12,noise:1.10,melody:.65,note:'Attaques plus sèches, débit régulier.'},
 points2:{rate:190,pitch:11,tone:1.08,pause:.82,accent:1.16,noise:1.00,melody:.94,note:'Plus vif, timbre plus clair et consonnes marquées.'},
 smiley:{rate:180,pitch:18,tone:1.12,pause:1.04,accent:1.07,noise:.84,melody:1.15,note:'Plus aigu et lumineux, avec moins de souffle.'},
};
const pitchControl=$('pitch'), voice=$('voice'), tempoMode=$('tempoMode');
const factor=()=>5**(Number(pitchControl.value)/100);
const format=n=>new Intl.NumberFormat('fr',{maximumFractionDigits:2}).format(n);
const expertKeys=['tone','artic','grain','pauses','melody'];
const controls=()=>Object.fromEntries(expertKeys.map(key=>[key,Number($(key).value)/100]));
let synthesis=null, pinned=null, activeVoice=voice.value;
const drafts=new Map();
const settingIds=['speed','pitch','tempoMode','profile',...expertKeys];
function readSettings(){
 return {voice:voice.value,profile:$('profile').value,profiles:voices[voice.value],rate:Number(speed.value)/100,f:factor(),strict:tempoMode.value==='strict',...controls()};
}
const features=()=>synthesis??readSettings();
function uiDraft(){return Object.fromEntries(settingIds.map(key=>[key,$(key).value]));}
function applyDraft(d){for(const key of settingIds)$(key).value=d[key];playSpeed();}
function description(s){return voice.querySelector('option[value="'+s.voice+'"]').textContent.split(' · ')[0]+' · ×'+format(s.rate)+' · hauteur ×'+format(s.f);}
function labels(){
 $('labelA').textContent=pinned?description(pinned):'Référence';
 $('labelB').textContent=description(readSettings());
 for(const b of document.querySelectorAll('[data-voice]'))b.setAttribute('aria-pressed',String(b.dataset.voice===voice.value));
 for(const b of document.querySelectorAll('[data-speed]'))b.setAttribute('aria-pressed',String(b.dataset.speed===speed.value));
}
const durations={};
function invalidateTimes(){ delete durations.A;delete durations.B;$('abDur').textContent=''; }
function pin(){pinned=readSettings();labels();invalidateTimes();setStatus('B a été copié en A. Tu peux modifier B sans toucher à A.');}

const fricative=new Set(['s','ch','f','v','z','zh']);
function timeScale(name,rate,strict){
 if(strict)return 1/rate;
 if(stops.has(name))return Math.min(1,Math.max(.69,1/rate));
 if(fricative.has(name))return Math.min(1,Math.max(.58,1/rate));
 return 1/rate;
}
function voiceLayers(recipe,name,settings){
 const {profiles,rate,f}=settings, t=timeScale(name,rate,settings.strict);
 return recipe.layers.map(([offset,raw])=>{
  const p=[...raw];const noise=p[6]===4;
  if(!noise){
   p[2]*=f*(1+(settings.contour??0));
   const maxFrequency=ZZFX_RATE*.43;
   if(p[2]>maxFrequency){p[0]*=Math.max(0,1-(p[2]-maxFrequency)/(ZZFX_RATE*.068));p[2]=maxFrequency;}
   p[8]*=f;
   p[13]=Math.min(1.7,p[13]*settings.grain);
   if(p[6]===0&&p[2]>500)p[0]*=Math.pow(settings.tone,Math.min(1.7,p[2]/1500));
  }
  if(p[20]&&!noise)p[20]*=profiles.tone*settings.tone;
  for(const slot of [3,4,5,16,18])p[slot]*=t;
  if(noise)p[0]*=profiles.noise*settings.grain;
  return [ms(offset*t),p];
 });
}
const vowelCodes=new Set('a aa ai an e eu i in o oeu on or ou schwa u un'.split(' '));
const stops=new Set('p t k b d g'.split(' '));
const power=x=>Math.sqrt(x.reduce((s,v)=>s+v*v,0)/x.length);
function clip(name,contour=0){
 const settings={...features(),contour};
 const has=Object.hasOwn(retouch,name), useNew=has&&settings.profile==='new';
 const key=[name,useNew,settings.voice,settings.rate,settings.f,contour,settings.tone,settings.artic,settings.grain,settings.strict].join(':');
 if(cache.has(key))return cache.get(key);
 const recipe=useNew?retouch[name]:recipes[name];
 const parts=voiceLayers(recipe,name,settings).map(([t,q])=>[t,zzfxSamples(q,recipe.seed)]);
 const slot=(r)=>Math.max(...voiceLayers(r,name,settings).map(([t,q])=>t+zzfxLength(q)));
 const length=has?Math.max(slot(recipes[name]),slot(retouch[name]),...parts.map(([t,x])=>t+x.length)):Math.max(...parts.map(([t,x])=>t+x.length));
 const buf=new Float32Array(length);
 for(const [t,x] of parts)for(let i=0;i<x.length;i++)buf[t+i]+=x[i];
 const level=vowelCodes.has(name)?.105:(stops.has(name)?.058:.079)*settings.profiles.accent*settings.artic;
 const g=level/Math.max(1e-8,power(buf)),edge=Math.max(1,Math.min(ms(stops.has(name)?1:2.5),Math.floor((buf.length-1)/5)));
 const out=buf.map((v,i)=>v*g*Math.min(1,i/edge,(buf.length-1-i)/edge));
 if(cache.size>=150)cache.delete(cache.keys().next().value);
 cache.set(key,out);return out;
}
function render(tokens){
 const parts=[];let cursor=0,last=null;
 const {rate,profiles,pauses,melody}=features();
 let beat=0;
 for(const [index,t] of tokens.entries()){
  if(gap(t)){cursor+=ms(punctuation[t]*profiles.pause*pauses/rate);last=null;if(t!=='|')beat=0;continue;}
  const vowel=vowelCodes.has(t);
  let terminal=null;
  for(let j=index+1;j<tokens.length;j++){
    if(gap(tokens[j])&&tokens[j]!=='|'){terminal=tokens[j];break;}
    if(vowelCodes.has(tokens[j]))break;
  }
  const base=vowel?(terminal==='?'?.135:terminal==='!'?-.10:terminal?-.064:[.05,.023,.005,-.025][beat%4]):0;
  if(vowel)beat++;
  const contour=Math.round(base*melody*profiles.melody*1000)/1000;
  const buf=clip(t,contour),overlap=last?(stops.has(t)?1:Math.min(4,4/rate)):0;
  cursor-=ms(overlap);parts.push([cursor,buf]);cursor+=buf.length;last=t;
 }
 if(!parts.length)throw Error('Écris du texte ou saisis au moins un phonème.');
 const pcm=new Float32Array(cursor+ms(30/rate));
 for(const [at,x] of parts)for(let i=0;i<x.length;i++)pcm[at+i]+=x[i];
 const data=new ArrayBuffer(44+pcm.length*2), dv=new DataView(data);
 function ascii(k,s){for(let i=0;i<s.length;i++)dv.setUint8(k+i,s.charCodeAt(i));}
 const u16=(k,v)=>dv.setUint16(k,v,true),u32=(k,v)=>dv.setUint32(k,v,true);
 ascii(0,'RIFF');u32(4,data.byteLength-8);ascii(8,'WAVEfmt ');u32(16,16);u16(20,1);u16(22,1);
 u32(24,ZZFX_RATE);u32(28,ZZFX_RATE*2);u16(32,2);u16(34,16);ascii(36,'data');u32(40,pcm.length*2);
 let peak=0;for(const x of pcm)peak=Math.max(peak,Math.abs(x));
 const trim=peak>.85?.85/peak:1;
 if(!Number.isFinite(peak)||peak===0)throw Error('Rendu audio invalide.');
 pcm.forEach((v,i)=>dv.setInt16(44+2*i,Math.round(v*trim*32767),true));
 return {blob:new Blob([data],{type:'audio/wav'}),seconds:pcm.length/ZZFX_RATE};
}
function playSpeed(){
 audio.playbackRate=1;
 $('rate').textContent='×'+new Intl.NumberFormat('fr',{maximumFractionDigits:2}).format(Number(speed.value)/100);
 $('pitchValue').textContent='×'+format(factor());
 pitchControl.setAttribute('aria-valuetext','×'+format(factor()));
 $('amplitudeNote').textContent=Number(speed.value)>=300 || factor()>=2.5 || factor()<=.4 ? 'Réglage extrême : à tester sur des phrases courtes.' : ''; 
 for(const key of expertKeys)$(key+'Value').textContent=$(key).value+' %';
 labels();
}
function preset(){
 const p=voices[voice.value];
 speed.value=p.rate;pitchControl.value=Math.round(100*Math.log(1+p.pitch/100)/Math.log(5));tempoMode.value='protected';for(const key of expertKeys)$(key).value=100;$('voice-note').textContent=p.note;
 playSpeed();
}
function setStatus(message,error=false){status.textContent=message;status.className=error?'error':'';}
async function speak(side='B'){
 try{
  const tokens=phones.value.toLocaleLowerCase('fr').trim().split(/\s+/).filter(Boolean);
  const invalid=tokens.filter(t=>!(Object.hasOwn(recipes,t)||gap(t)));
  if(invalid.length){phones.closest('details').open=true;throw Error('Code inconnu : '+[...new Set(invalid)].slice(0,8).join(', ')+'.');}
  const n=tokens.filter(t=>!gap(t)).length;
  if(n>110||tokens.length>165)throw Error('Phrase trop longue pour un essai : vise 110 phonèmes maximum.');
  let result;
  try{synthesis=side==='A'?pinned:null;result=render(tokens);}finally{synthesis=null;}
  for(const [id,tag] of [['playA','A'],['speak','B']])$(id).classList.toggle('current',tag===side);
  audio.pause();
  if(previousUrl)URL.revokeObjectURL(previousUrl);
  previousUrl=URL.createObjectURL(result.blob);
  audio.src=previousUrl;audio.hidden=false;playSpeed();
  durations[side]=format(result.seconds);$('abDur').textContent=['A','B'].filter(k=>durations[k]).map(k=>k+' '+durations[k]+' s').join(' · ');
  setStatus(manual?side+' · Prononciation corrigée.':[
   side+' · '+n+' phonèmes.',
   info.uncertain.length?'À vérifier : '+info.uncertain.slice(0,5).join(', ')+(info.uncertain.length>5?'…':'.'):'',
   info.dropped.length?'Caractères ignorés : '+info.dropped.slice(0,5).join(' ')+'.':'',
  ].filter(Boolean).join(' '));
  try{await audio.play();}catch(e){if(e.name!=='AbortError')setStatus('Le rendu est prêt. Lance-le avec le lecteur audio.');}
 }catch(e){setStatus(e.message,true);}
}
$('speak').onclick=()=>speak('B');
$('playA').onclick=()=>speak('A');
$('pinA').onclick=pin;
$('stop').onclick=()=>{audio.pause();audio.currentTime=0;};
audio.onplay=()=>{$('stop').disabled=false;};
audio.onpause=audio.onended=()=>{$('stop').disabled=true;};
audio.onloadedmetadata=playSpeed;
function stale(){audio.pause();audio.hidden=true;for(const id of ['speak','playA'])$(id).classList.remove('current');labels();invalidateTimes();setStatus('Prêt à comparer le même texte en A et en B.');}
tempoMode.onchange=speed.oninput=pitchControl.oninput=()=>{playSpeed();stale();};
voice.onchange=()=>{
 drafts.set(activeVoice,uiDraft());activeVoice=voice.value;
 if(drafts.has(activeVoice)){applyDraft(drafts.get(activeVoice));$('voice-note').textContent=voices[activeVoice].note;}
 else preset();
 stale();
};
$('voiceReset').onclick=()=>{preset();stale();};
for(const b of document.querySelectorAll('[data-voice]'))b.onclick=()=>{if(voice.value!==b.dataset.voice){voice.value=b.dataset.voice;voice.onchange();}};
for(const b of document.querySelectorAll('[data-speed]'))b.onclick=()=>{speed.value=b.dataset.speed;playSpeed();stale();};
for(const key of expertKeys)$(key).oninput=()=>{playSpeed();stale();};
$('profile').onchange=stale;
text.oninput=()=>{regenerate();stale();};
phones.oninput=()=>{manual=true;stale();};
$('regen').onclick=()=>{regenerate();setStatus('Prononciation recalculée depuis le texte.');};
for(const button of document.querySelectorAll('.example'))button.onclick=()=>{text.value=button.textContent;regenerate();stale();text.focus();};
text.addEventListener('keydown',e=>{if(e.key==='Enter'&&(e.ctrlKey||e.metaKey)){e.preventDefault();speak(e.shiftKey?'A':'B');}});
$('guide').textContent=Object.keys(recipes).join(' · ');
regenerate();preset();pinned=readSettings();labels();
