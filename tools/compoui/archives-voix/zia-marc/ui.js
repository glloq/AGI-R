'use strict';
const $=id=>document.getElementById(id);
const text=$('text'),phones=$('phones'),audio=$('audio'),speed=$('speed'),status=$('status');
const dictionary=Object.assign(Object.create(null),{
 as:'a',a:'a',ai:'e',ont:'on',avons:'a v on',allez:'a l e',allons:'a l on',ils:'i l',en:'an',y:'i',alarme:'a l a r m',amis:'a m i',ami:'a m i',arrivent:'a r i v',entendu:'an t an d u',entendez:'an t an d e',
 attendez:'a t an d e',allumée:'a l u m e',arrive:'a r i v',doucement:'d ou s schwa m an',derrière:'d ai r j ai r',appuie:'a p hui i',rien:'r j in',encore:'an k or r',avez:'a v e',compris:'k on p r i',maintenant:'m in t n an',attends:'a t an',fou:'f ou',prêt:'p r ai',prête:'p r ai t',
 le:'l schwa',la:'l a',les:'l e',un:'un',une:'u n',des:'d e',du:'d u',de:'d schwa',ce:'s schwa',cette:'s ai t',ces:'s e',mes:'m e',tes:'t e',ses:'s e',nos:'n o',vos:'v o',leurs:'l oeu r',
 et:'e',moteurs:'m or t oeu r',est:'ai',sont:'s on',il:'i l',elle:'ai l',ils:'i l',elles:'ai l',je:'zh schwa',tu:'t u',on:'on',nous:'n ou',vous:'v ou',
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
function guessed(w,asStem=false){
 if(!asStem&&w.length>3&&w.endsWith('er'))w=w.slice(0,-2)+'é';
 if(!asStem&&w.length>3&&w.endsWith('ez'))w=w.slice(0,-2)+'é';
 if(!asStem&&w.length>3)w=w.replace(/[sxzd]$/,'');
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
   else if(!asStem&&last&&c==='e'&&out.length)v='';
   else if(!asStem&&last&&c==='t'&&w.length>3)v='';
   else v=letters[c]||'';
   i++;if(next===c&&!vowels.test(c))i++;
  }
  if(v)out.push(...v.split(' '));
 }
 return out;
}
const punctuation={'|':24,',':70,';':110,':':120,'.':175,'?':165,'!':185,'…':220};
const gap=t=>Object.hasOwn(punctuation,t);
function transcribe(value,legacy=false,contextual=true,technical=true,naturalLinks=false){
 const out=[], uncertain=new Set(), dropped=new Set();
 const parsed=value.normalize('NFC').toLocaleLowerCase('fr-FR').match(/\p{L}+|[0-9]+|[.!?,;:\n…]|[^\s'’\-–—]/gu)||[];
 const links=naturalLinks&&contextual&&!legacy;
 const words=technical&&contextual?gameLexemes(value):parsed.flatMap(w=>/^\d+$/.test(w)?expandFrenchNumber(w,!contextual):[w]);
 for(let wi=0;wi<words.length;wi++){
  let w=words[wi];
  if(/^[.!?,;:\n…]$/.test(w)){
   const stop=w==='\n'?'.':w;
   if(out.length&&gap(out.at(-1))&&punctuation[stop]>=punctuation[out.at(-1)])out[out.length-1]=stop;
   continue;
  }
  if(/^[0-9]$/.test(w))w=nums[Number(w)];
  const readout=technical&&contextual?readPhoneToken(w):null;
  if(!/^\p{L}+$/u.test(w)&&!readout){dropped.add(w);continue;}
  let p;
  const special=readout?[readout,false]:contextual?(pronounceTion(w,words[wi-1])??contextualFrench(w,words,wi)):null;
  if(special){p=special[0].split(' ');if(special[1])uncertain.add(w);}
  else if(Object.hasOwn(dictionary,w))p=dictionary[w].split(' ');
  else{uncertain.add(w);p=guessed(w);}
  if(p.length){
   const liaison=special&&/^(six|dix|plus|est)$/.test(w)?'':legacy?(/^(les|des|ces|mes|tes|ses|nos|vos|leurs)$/.test(w)&&vowels.test(words[wi+1]??'')?'z':''):links?naturalJoin(w,words[wi+1]):joinFrench(w,words[wi+1]);
   out.push(...p,...(liaison?[liaison]:[]),'|');
  }
 }
 while(out.at(-1)==='|')out.pop();
 return {tokens:out,uncertain:[...uncertain],dropped:[...dropped],preview:readoutPreview(words)};
}
let info,manual=false,previousUrl='';
function regenerate(){
 info=transcribe(text.value,!['spoken2','spoken3','spoken4','spokenFr','spokenFit','spokenMarc','ziaVoices'].includes($('version').value),$('frRules').checked,$('gameRules').checked,$('naturalLinks').checked);
 phones.value=info.tokens.join(' ');
 $('count').textContent=text.value.length;
 $('readout').textContent=info.preview;
 $('frUncertain').textContent=info.uncertain.length?'À vérifier : '+info.uncertain.join(', ')+'.':'';
 manual=false;
}
const ms=n=>Math.round(ZZFX_RATE*n/1000);
const cache=new Map();
const voices={
 zia:{rate:380,pitch:27,tone:1.24,pause:.66,accent:1.20,noise:.72,melody:.34,note:'Informatique : aiguë, rapide, précise, peu de variation de hauteur.'},
 ronds:{rate:235,pitch:-27,tone:.70,pause:1.47,accent:1.04,noise:1.08,melody:.27,note:'Solennelle : grave et sombre, pauses longues, intonation contenue.'},
 points1:{rate:255,pitch:-1,tone:.88,pause:1.20,accent:.88,noise:.60,melody:.70,note:'Douce : tranquille, timbre rond, peu de souffle et attaques souples.'},
 points2:{rate:310,pitch:-8,tone:.96,pause:.98,accent:1.07,noise:1.00,melody:.71,note:'Normale mate : débit moyen, voix un peu plus basse et directe.'},
 smiley:{rate:335,pitch:10,tone:1.10,pause:.95,accent:1.01,noise:.90,melody:.96,note:'Normale claire : débit moyen, timbre plus ouvert et intonation plus vive.'},
};
const pitchControl=$('pitch'), voice=$('voice'), tempoMode=$('tempoMode');
const electro=$('electronic'),electroMix=$('electronicMix');
const digitalSettings=()=>({enabled:electro.checked&&$('version').value==='ziaVoices',mix:Number(electroMix.value)/100});
function pitchRange(){
 const available=$('version').value==='ziaVoices',on=digitalSettings().enabled;
 electro.disabled=!available;electroMix.disabled=!on;pitchControl.max=on?'112':'100';
}
const factor=()=>5**(Number(pitchControl.value)/100);
const format=n=>new Intl.NumberFormat('fr',{maximumFractionDigits:2}).format(n);
const expertKeys=['tone','artic','grain','pauses','melody'];
const controls=()=>Object.fromEntries(expertKeys.map(key=>[key,Number($(key).value)/100]));
const sharedRate=$('sharedRate');
const lockRate=()=>sharedRate.getAttribute('aria-pressed')==='true';
let activeVoice=voice.value;let activeMode=$('version').value;
const drafts=new Map();
const settingIds=['speed','pitch','tempoMode','electronicMix',...expertKeys];
function readSettings(){
 return {voice:voice.value,profiles:voices[voice.value],rate:lockRate()?1:Number(speed.value)/100,f:factor(),strict:!lockRate()&&tempoMode.value==='strict',...controls()};
}
const features=readSettings;
function uiDraft(){return {...Object.fromEntries(settingIds.map(key=>[key,$(key).value])),electronic:electro.checked};}
function applyDraft(d){electro.checked=d.electronic;pitchRange();for(const key of settingIds)$(key).value=d[key];playSpeed();}
function labels(){
 for(const b of document.querySelectorAll('[data-voice]'))b.setAttribute('aria-pressed',String(b.dataset.voice===voice.value));
 for(const b of document.querySelectorAll('[data-speed]'))b.setAttribute('aria-pressed',String(!lockRate()&&b.dataset.speed===speed.value));
}
function invalidateTimes(){$('duration').textContent='';}

const revised=new Set(['v','zh','z','r','f','s','ch']);
const fricative=new Set(['s','ch','f','v','z','zh']);
function timeScale(name,rate,strict,clear){
 if(strict)return 1/rate;
 if(rate<=1)return 1/rate;
 if(stops.has(name))return clear?Math.max(.32,rate**-.58):Math.max(.29,rate**-.62);
 if(fricative.has(name))return clear&&revised.has(name)?Math.max(.29,rate**-.67):Math.max(.24,rate**-.77);
 if(clear&&name==='r')return Math.max(.29,rate**-.81);
 return 1/rate;
}
function voiceLayers(recipe,name,settings){
 const {profiles,rate,f}=settings, t=timeScale(name,rate,settings.strict,settings.clear);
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
function clip(name,contour=0,clear=false,prev=null,next=null){
 const settings={...features(),contour,clear};
 const has=Object.hasOwn(retouch,name), useNew=has;
 const key=[name,useNew,clear,clear?(transposeHint(prev)??0):0,clear&&(name==='k'||name==='g')?next:null,settings.voice,settings.rate,settings.f,contour,settings.tone,settings.artic,settings.grain,settings.strict].join(':');
 if(cache.has(key))return cache.get(key);
 const recipe=useNew?retouch[name]:recipes[name];
 const parts=voiceLayers(recipe,name,settings).map(([t,q])=>[t,zzfxSamples(q,recipe.seed)]);
 const slot=(r)=>Math.max(...voiceLayers(r,name,settings).map(([t,q])=>t+zzfxLength(q)));
 const length=has?Math.max(slot(recipes[name]),slot(retouch[name]),...parts.map(([t,x])=>t+x.length)):Math.max(...parts.map(([t,x])=>t+x.length));
 const buf=new Float32Array(length);
 for(const [t,x] of parts)for(let i=0;i<x.length;i++)buf[t+i]+=x[i];
 const sound=clear?blendClarity(buf,name,settings,prev,next,recipe.seed):buf;
 const level=vowelCodes.has(name)?.105:(stops.has(name)?.058:.079)*settings.profiles.accent*settings.artic;
 const g=level/Math.max(1e-8,power(sound)),edge=Math.max(1,Math.min(ms(stops.has(name)?1:2.5),Math.floor((buf.length-1)/5)));
 const out=sound.map((v,i)=>v*g*Math.min(1,i/edge,(buf.length-1-i)/edge));
 if(cache.size>=150)cache.delete(cache.keys().next().value);
 cache.set(key,out);return out;
}
const experimentalSpeechBank=registerSpeechVariants(Object.keys(recipes),firstContextCandidates);
function render(tokens,mode=$('version').value,match=false,contextOverride=undefined){
 const contextBank=contextOverride===undefined?($('useContextVariants').checked?experimentalSpeechBank:null):contextOverride;
 const natural=['natural','spoken2','spoken3','spoken4','spokenFr','spokenFit','spokenMarc','ziaVoices'].includes(mode),clear=mode==='clear';
 const parts=[];let cursor=0,last=null;
 const {rate,profiles,pauses,melody}=features();
 let beat=0;
 if(!natural)for(const [index,t] of tokens.entries()){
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
  const next=tokens[index+1], buf=clip(t,contour,clear,last,next);
  const overlap=last?(stops.has(t)?(clear?0:Math.min(1,2/rate)):
   (clear&&(stops.has(last)||fricative.has(last))?0:Math.min(4,4/rate))):0;
  cursor-=ms(overlap);parts.push([cursor,buf]);cursor+=buf.length;last=t;
 }
 if(!tokens.some(t=>!gap(t)))throw Error('Écris du texte ou saisis au moins un phonème.');
 const pcm=natural?naturalPCM(tokens,features(),mode!=='natural',['spoken3','spoken4','spokenFr','spokenFit','spokenMarc','ziaVoices'].includes(mode),['spoken4','spokenFr','spokenFit','spokenMarc','ziaVoices'].includes(mode),['spokenFr','spokenFit','spokenMarc','ziaVoices'].includes(mode),['spokenFit','spokenMarc','ziaVoices'].includes(mode),(mode==='spokenMarc'||mode==='ziaVoices'),mode==='ziaVoices'?ziaVariant[voice.value]:null,mode==='ziaVoices'&&$('cleanR').checked,mode==='ziaVoices'&&$('lessRadio').checked,mode==='ziaVoices'&&$('softSibilants').checked,mode==='ziaVoices'&&$('softAir').checked,mode==='ziaVoices'&&$('flowLink').checked,mode==='ziaVoices'&&$('softBed').checked?1:0,mode==='ziaVoices'&&$('balancedLevels').checked?levelBalance[voice.value]:null,digitalSettings(),mode==='ziaVoices'?contextBank:null):new Float32Array(cursor+ms(30/rate));
 for(const [at,x] of parts)for(let i=0;i<x.length;i++)pcm[at+i]+=x[i];
 const data=new ArrayBuffer(44+pcm.length*2), dv=new DataView(data);
 function ascii(k,s){for(let i=0;i<s.length;i++)dv.setUint8(k+i,s.charCodeAt(i));}
 const u16=(k,v)=>dv.setUint16(k,v,true),u32=(k,v)=>dv.setUint32(k,v,true);
 ascii(0,'RIFF');u32(4,data.byteLength-8);ascii(8,'WAVEfmt ');u32(16,16);u16(20,1);u16(22,1);
 u32(24,ZZFX_RATE);u32(28,ZZFX_RATE*2);u16(32,2);u16(34,16);ascii(36,'data');u32(40,pcm.length*2);
 let peak=0;for(const x of pcm)peak=Math.max(peak,Math.abs(x));
 const trim=match||natural?Math.min(.85/peak,.085/Math.max(1e-8,power(pcm))):Math.min(1,.85/peak);
 if(!Number.isFinite(peak)||peak===0)throw Error('Rendu audio invalide.');
 pcm.forEach((v,i)=>dv.setInt16(44+2*i,Math.round(v*trim*32767),true));
 return {blob:new Blob([data],{type:'audio/wav'}),seconds:pcm.length/ZZFX_RATE};
}
function playSpeed(){
 audio.playbackRate=1;
 $('rate').textContent='×'+new Intl.NumberFormat('fr',{maximumFractionDigits:2}).format(lockRate()?1:Number(speed.value)/100);
 const label='×'+format(factor());
 const hint=$('version').value==='ziaVoices'?' · ≈'+Math.round(naturalBasePitch(factor(),ziaVariant[voice.value],digitalSettings()))+' Hz':'';
 $('pitchValue').textContent=label+hint;
 pitchControl.setAttribute('aria-valuetext',label+hint);
 $('amplitudeNote').textContent=Number(speed.value)>=500 || factor()>=2.5 || factor()<=.4 ? 'Réglage extrême : à tester sur des phrases courtes.' : ''; 
 for(const key of expertKeys)$(key+'Value').textContent=$(key).value+' %';
 labels();
}
function preset(){
 electro.checked=false;electroMix.value=35;pitchRange();
 const spoken={zia:[115,9],ronds:[95,-21],points1:[95,5],points2:[105,-7],smiley:[110,14]}[voice.value];
 const variant=$('version').value==='ziaVoices'?ziaVariant[voice.value]:null;
 if(variant){spoken[0]=variant.rate;spoken[1]=variant.pitch;}
 speed.value=spoken[0];pitchControl.value=Math.round(100*Math.log(1+spoken[1]/100)/Math.log(5));tempoMode.value='protected';for(const key of expertKeys)$(key).value=100;$('voice-note').textContent='Réglage '+$('version').options[$('version').selectedIndex].text+($('version').value==='ziaVoices'?(variant?' · variante à source ZzFX':' · témoin MARC‑Fr inchangé'):' · débit de parole.');
 playSpeed();
}
function setStatus(message,error=false){status.textContent=message;status.className=error?'error':'';}
async function speak(example=null,variantDemo=null){
 try{
  const tokens=variantDemo?variantDemo.phones.split(' '):example?example[1].split(' '):phones.value.toLocaleLowerCase('fr').trim().split(/\s+/).filter(Boolean);
  const invalid=tokens.filter(t=>!(Object.hasOwn(recipes,t)||gap(t)));
  if(invalid.length){phones.closest('details').open=true;throw Error('Code inconnu : '+[...new Set(invalid)].slice(0,8).join(', ')+'.');}
  const n=tokens.filter(t=>!gap(t)).length;
  if(n>110||tokens.length>165)throw Error('Phrase trop longue pour un essai : vise 110 phonèmes maximum.');
  const result=variantDemo?render(tokens,'ziaVoices',true,variantDemo.bank):render(tokens);
  audio.pause();
  if(previousUrl)URL.revokeObjectURL(previousUrl);
  previousUrl=URL.createObjectURL(result.blob);
  audio.src=previousUrl;audio.hidden=false;playSpeed();
  $('duration').textContent=format(result.seconds)+' s';
  setStatus(variantDemo?variantDemo.label:example?'Phrase test '+String(selectedExample+1).padStart(2,'0')+'.':manual?'Prononciation corrigée.':[
   n+' phonèmes.',
   info.uncertain.length?'À vérifier : '+info.uncertain.slice(0,5).join(', ')+(info.uncertain.length>5?'…':'.'):'',
   info.dropped.length?'Caractères ignorés : '+info.dropped.slice(0,5).join(' ')+'.':'',
  ].filter(Boolean).join(' '));
  try{await audio.play();}catch(e){if(e.name!=='AbortError')setStatus('Le rendu est prêt. Lance-le avec le lecteur audio.');}
 }catch(e){setStatus(e.message,true);}
}
$('speak').onclick=()=>speak();
$('stop').onclick=()=>{audio.pause();audio.currentTime=0;};
audio.onplay=()=>{$('stop').disabled=false;};
audio.onpause=audio.onended=()=>{$('stop').disabled=true;};
audio.onloadedmetadata=playSpeed;
function stale(){pitchRange();$('balancedLevels').disabled=$('softBed').disabled=$('flowLink').disabled=$('softAir').disabled=$('softSibilants').disabled=$('lessRadio').disabled=$('cleanR').disabled=$('version').value!=='ziaVoices';audio.pause();audio.hidden=true;labels();invalidateTimes();setStatus('Réglage prêt. Clique sur Écouter.');}
$('version').onchange=()=>{
 drafts.set(activeMode+':'+activeVoice,uiDraft());activeMode=$('version').value;
 preset();if(drafts.has(activeMode+':'+activeVoice))applyDraft(drafts.get(activeMode+':'+activeVoice));
 if(!manual)regenerate();stale();
};
electro.onchange=electroMix.oninput=()=>{pitchRange();playSpeed();stale();};
tempoMode.onchange=speed.oninput=pitchControl.oninput=()=>{playSpeed();stale();};
 $('naturalLinks').onchange=$('gameRules').onchange=$('frRules').onchange=()=>{if(!manual)regenerate();stale();if(manual)setStatus('Tes phonèmes manuels sont conservés. « Repartir du texte » réapplique les règles.');};
voice.onchange=()=>{
 drafts.set(activeMode+':'+activeVoice,uiDraft());activeVoice=voice.value;
 if(drafts.has(activeMode+':'+activeVoice)){preset();applyDraft(drafts.get(activeMode+':'+activeVoice));}
 else preset();
 stale();
};
$('voiceReset').onclick=()=>{preset();stale();};
for(const b of document.querySelectorAll('[data-voice]'))b.onclick=()=>{if(voice.value!==b.dataset.voice){voice.value=b.dataset.voice;voice.onchange();}};
$('balancedLevels').onchange=$('softBed').onchange=$('flowLink').onchange=$('softAir').onchange=$('softSibilants').onchange=$('lessRadio').onchange=$('cleanR').onchange=stale;
sharedRate.onclick=()=>{
 const locked=!lockRate();
 sharedRate.setAttribute('aria-pressed',String(locked));
 speed.disabled=tempoMode.disabled=locked;
 for(const b of document.querySelectorAll('[data-speed]'))b.disabled=locked;
 playSpeed();stale();
 setStatus(locked?'Débit ×1 et consonnes protégées pour tout le monde. Clique à nouveau pour retrouver les débits propres à chaque voix.':'Débits propres à chaque voix rétablis.');
};
for(const b of document.querySelectorAll('[data-speed]'))b.onclick=()=>{speed.value=b.dataset.speed;playSpeed();stale();};
for(const key of expertKeys)$(key).oninput=()=>{playSpeed();stale();};
text.oninput=()=>{regenerate();stale();};
phones.oninput=()=>{manual=true;stale();};
$('regen').onclick=()=>{regenerate();setStatus('Prononciation recalculée depuis le texte.');};
let selectedExample=-1;
const phraseBox=$('phraseExamples'),reveal=$('revealExample'),exampleText=$('exampleText');
function showExample(open){
 exampleText.hidden=!open;
 exampleText.textContent=open?phraseExamples[selectedExample][0]:'';
 reveal.setAttribute('aria-expanded',String(open));
 reveal.textContent=open?'Masquer le texte':'Voir le texte';
}
reveal.onclick=()=>showExample(exampleText.hidden);
for(const [i,example] of phraseExamples.entries()){
 const number=String(i+1).padStart(2,'0');
 const button=document.createElement('button');
 button.type='button';button.className='example';button.textContent=number;
 button.setAttribute('aria-label','Écouter la phrase '+number);button.setAttribute('aria-pressed','false');
 button.onclick=()=>{
  if(selectedExample!==i)showExample(false);
  selectedExample=i;reveal.disabled=false;
  for(const [j,b] of [...phraseBox.children].entries())b.setAttribute('aria-pressed',String(i===j));
  window.speechSynthesis?.cancel();
  for(const id of ['testAudio','referenceAudio','marcAudio'])$(id).pause();
  void speak(example);
 };
 phraseBox.append(button);
}
text.addEventListener('keydown',e=>{if(e.key==='Enter'&&(e.ctrlKey||e.metaKey)){e.preventDefault();speak();}});
$('guide').textContent=Object.keys(recipes).join(' · ');
regenerate();preset();labels();

$('speechSlots').textContent=experimentalSpeechBank.size+' / '+SPEECH_SLOT_LIMIT;
$('useContextVariants').onchange=stale;
for(const item of firstContextCandidates){
 const row=document.createElement('div');row.className='row small-row';
 const label=document.createElement('strong');label.textContent=item.label;
 row.append(label);
 const candidate=registerSpeechVariants(Object.keys(recipes),[item]);
 const short=item.samplePhones??item.base, shortLabel=item.samplePhones?'Syllabe':'Son seul';
 const plays=[['Témoin',null,item.phones,item.phrase],['Variante',candidate,item.phones,item.phrase],
  [shortLabel,null,short,item.label],[shortLabel+' · variante',candidate,short,item.label]];
 if(item.contrastPhones)plays.push([item.contrastLabel,null,item.contrastPhones,item.contrastLabel]);
 for(const [text,bank,phones,spokenLabel] of plays){
  const button=document.createElement('button');button.type='button';button.textContent=text;
  button.setAttribute('aria-label',text+' : '+item.label);
  button.onclick=()=>void speak(null,{phones,bank,label:text+' · '+spokenLabel});
  row.append(button);
 }
 $('variantRows').append(row);
}

const comparisonBank=registerSpeechVariants(Object.keys(recipes),firstContextCandidates.filter(x=>shortlist.includes(x.id)));
const listeningSession=listeningLines.map(()=>({variant:Math.random()<.5?'A':'B',heard:new Set(),vote:null}));
let listeningIndex=0,listenRevealed=false;
const listenVoteButtons=[['A','preferA'],['B','preferB'],['Pareil','preferSame']];
function updateListening(){
 const state=listeningSession[listeningIndex],ready=state.heard.size===2,answer=$('listenAnswer');
 $('listenReveal').disabled=!ready;
 $('listenReveal').setAttribute('aria-expanded',String(listenRevealed));
 $('listenReveal').textContent=listenRevealed?'Masquer':'Révéler';
 answer.hidden=!listenRevealed;
 answer.textContent=listenRevealed?listeningLines[listeningIndex][0]+' Variante : '+state.variant+'.'+(state.vote?' Ton choix : '+state.vote+'.':''):'';
 for(const [vote,id] of listenVoteButtons){
  $(id).disabled=!ready||listenRevealed;$(id).setAttribute('aria-pressed',String(state.vote===vote));
 }
 for(const [index,button] of [...$('listeningPhrases').children].entries())button.setAttribute('aria-pressed',String(index===listeningIndex));
 $('listenProgress').textContent=listeningSession.filter(x=>x.vote!==null).length+' / '+listeningLines.length+' comparaisons notées sur cette page.';
}
for(const [i] of listeningLines.entries()){
 const button=document.createElement('button');button.type='button';button.textContent=String(i+1).padStart(2,'0');
 button.setAttribute('aria-label','Réplique '+(i+1));
 button.onclick=()=>{listeningIndex=i;listenRevealed=false;audio.pause();updateListening();};
 $('listeningPhrases').append(button);
}
for(const side of ['A','B'])$('listen'+side).onclick=async()=>{
 const state=listeningSession[listeningIndex],id=listeningIndex,src=audio.src;
 await speak(null,{phones:listeningLines[id][1],bank:side===state.variant?comparisonBank:null,label:'Réplique '+(id+1)+' · '+side});
 if(audio.src!==src)state.heard.add(side);
 updateListening();
};
for(const [vote,id] of listenVoteButtons)$(id).onclick=()=>{listeningSession[listeningIndex].vote=vote;updateListening();};
$('listenReveal').onclick=()=>{listenRevealed=!listenRevealed;updateListening();};
updateListening();

const contrast=[
 [['chou','ch ou'],['joue','zh ou']],
 [['fou','f ou'],['vous','v ou']],
 [['pas','p a'],['tas','t a'],['cas','k a']],
 [['pile','p i l'],['pull','p u l'],['poule','p ou l']],
 [['cœur','k oeu r'],['corps','k or r'],['court','k ou r']],
 [['raie','r ai'],['lait','l ai']],
 [['bain','b in'],['bon','b on'],['banc','b an']]
];
let blind=[],cursorBlind=0,chosen=false,scores=[],testUrl='';
const scramble=arr=>{
 const a=[...arr];
 for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]];}
 return a;
};
const trialAudio=$('testAudio');
function playTrial(){
 audio.pause();
 const t=blind[cursorBlind];if(!t)return;
 const [,p]=t.group[t.target];
 const result=render(p.split(' '),t.clear?'spokenMarc':'spokenFit',true);
 trialAudio.pause();
 if(testUrl)URL.revokeObjectURL(testUrl);
 testUrl=URL.createObjectURL(result.blob);
 trialAudio.src=testUrl;trialAudio.play().catch(()=>{});
}
function drawTrial(){
 const area=$('answers'), current=blind[cursorBlind];
 area.replaceChildren();
 $('replayTrial').disabled=!current;
 $('nextTrial').hidden=true;
 if(!current){
  const tally=clear=>scores.filter(x=>x.clear===clear).filter(x=>x.correct).length;
  $('trialStatus').textContent='Avant : '+tally(false)+'/7 · MARC‑Fr : '+tally(true)+'/7. Résultat indicatif pour ce débit et cette voix.';
  for(const [i,group] of contrast.entries()){
   const p=scores.filter(t=>t.i===i);
   if(p.some(t=>!t.correct)){
    const row=document.createElement('small');row.textContent=group.map(x=>x[0]).join(' / ')+' : '+p.map(t=>(t.clear?'MARC‑Fr':'Avant')+' '+(t.correct?'✓':'×')).join(' · ');
    area.append(row);
   }
  }
  return;
 }
 $('trialStatus').textContent='Essai '+(cursorBlind+1)+' / '+blind.length+' · Quel mot entends-tu ?';
 for(const [i,[word]] of current.group.entries()){
  const b=document.createElement('button');b.type='button';b.textContent=word;
  b.onclick=()=>{if(chosen)return;chosen=true;scores.push({...current,correct:current.target===i});
   for(const btn of area.querySelectorAll('button'))btn.disabled=true;
   $('trialStatus').textContent='Réponse notée.';$('nextTrial').hidden=false;$('nextTrial').focus();
  };
  area.append(b);
 }
}
$('startTrial').onclick=()=>{
 const order=scramble(contrast.map((group,i)=>{
  const choices=scramble(group.map((_,j)=>j));
  return {group,i,choices};
 }));
 blind=scramble(order.flatMap(({group,i,choices})=>[false,true].map(clear=>({group,i,target:choices[0],clear}))));
 scores=[];cursorBlind=0;chosen=false;drawTrial();playTrial();
};
$('replayTrial').onclick=playTrial;
$('nextTrial').onclick=()=>{if(!chosen)return;chosen=false;cursorBlind++;drawTrial();if(cursorBlind<blind.length)playTrial();};
for(const el of [voice,speed,pitchControl,tempoMode,...expertKeys.map($)])for(const type of ['change','input'])el.addEventListener(type,()=>{
 if(!blind[cursorBlind])return;
 blind=[];trialAudio.pause();$('answers').replaceChildren();$('nextTrial').hidden=true;$('replayTrial').disabled=true;
 $('trialStatus').textContent='Réglage modifié. Relance le test pour comparer dans les mêmes conditions.';
});

const refButton=$('localReference');
const sys=window.speechSynthesis;
function localFrench(){
 return sys?.getVoices().filter(v=>v.localService&&/^fr(?:[-_]|$)/i.test(v.lang))??[];
}
function refreshLocal(){
 const ready=localFrench().length>0;
 if(!ready)refButton.textContent='Référence système indisponible';else refButton.textContent='Référence système';
 refButton.disabled=!ready;
 refButton.title=ready?'Voix française locale du système':'Pas de voix française locale détectée par ce navigateur';
}
if(sys)sys.addEventListener('voiceschanged',refreshLocal);
refreshLocal();
refButton.onclick=()=>{
 const chosen=localFrench().find(v=>/^fr[-_]FR$/i.test(v.lang))??localFrench()[0];
 if(!chosen||!text.value.trim())return;
 audio.pause();trialAudio.pause();sys.cancel();
 const line=new SpeechSynthesisUtterance(text.value.trim());line.voice=chosen;line.lang=chosen.lang;line.rate=1;
 line.onerror=e=>{if(e.error!=='interrupted'&&e.error!=='canceled')setStatus('La voix locale du système n’a pas pu lire ce texte.',true);};
 line.onstart=()=>{ $('stop').disabled=false; };line.onend=()=>{ if(audio.paused) $('stop').disabled=true; };
 sys.speak(line);
};
$('speak').addEventListener('click',()=>sys?.cancel(),true);
$('stop').addEventListener('click',()=>sys?.cancel(),true);

const sampleRefAudio=$('referenceAudio');
$('speak').addEventListener('click',()=>sampleRefAudio.pause(),true);
$('startTrial').addEventListener('click',()=>{sampleRefAudio.pause();sys?.cancel();},true);

const marcNames={a:'a',aa:'â (variante)',ai:'è',an:'an',e:'é',eu:'eu fermé',i:'i',in:'in',o:'o fermé',
 oeu:'œ ouvert',on:'on',or:'o ouvert',ou:'ou',schwa:'e discret',u:'u',un:'un (variante)',
 j:'y de « yeux »',hui:'ui de « huit »',w:'ou de « oui »',p:'P',b:'B',t:'T',d:'D',k:'K',g:'G',
 f:'F',v:'V',s:'S',z:'Z',ch:'CH',zh:'J',m:'M',n:'N',gn:'GN',l:'L',r:'R'};
const reportSample=$('marcAudio');let reportUrl='';
function playMarcRow(key,mode){
 const token=vowelCodes.has(key)?['s',key]:['a',key,'a'];
 audio.pause();trialAudio.pause();sampleRefAudio.pause();sys?.cancel();reportSample.pause();
 if(reportUrl)URL.revokeObjectURL(reportUrl);
 reportUrl=URL.createObjectURL(render(token,mode,true).blob);
 reportSample.src=reportUrl;reportSample.play().catch(()=>{});
}
function marcRows(){
 const changed=$('marcFilter').checked;
 const table=$('marcRows');table.replaceChildren();
 for(const r of marcReport){
  if(changed&&r.status!=='réglage retenu')continue;
  const row=table.insertRow();
  const score=r.baseline==null||r.status==='confondu par le profil France'?'—':r.baseline.toFixed(3)+' → '+r.after.toFixed(3);
  for(const s of [marcNames[r.key],r.status, r.counts.AixOx+' / '+r.counts.CID+' / '+r.counts.Grenelle,score])row.insertCell().textContent=s;
  const compare=row.insertCell();
  for(const [mode,le] of [['spokenFit','Avant'],['spokenMarc','MARC']]){
   const b=document.createElement('button');b.type='button';b.textContent=le;b.onclick=()=>playMarcRow(r.key,mode);compare.append(b);
  }
  if(r.example){
   const a=document.createElement('a');
   a.href='https://repository.ortolang.fr/api/content/sldr000786/1/Audio/'+encodeURIComponent(r.example.clip)+'.wav#t='+Math.max(0,r.example.start-.09).toFixed(3)+','+(r.example.end+.09).toFixed(3);
   a.target='_blank';a.rel='noopener';a.textContent='Extrait humain';
   a.title=r.example.group+' · '+(r.example.word||'phonème')+' · '+r.example.start+' s';compare.append(a);
  }
 }
}
$('marcFilter').onchange=marcRows;marcRows();
