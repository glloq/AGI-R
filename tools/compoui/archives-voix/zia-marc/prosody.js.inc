// Conservative liaison: vowels written with h excluded unless in this small mute-h set.
const liaisonDet={les:'z',des:'z',ces:'z',mes:'z',tes:'z',ses:'z',nos:'z',vos:'z',leurs:'z',aux:'z',deux:'z',trois:'z',un:'n',mon:'n',ton:'n',son:'n'};
const liaisonPro={nous:'z',vous:'z',ils:'z',elles:'z',on:'n',en:'n'};
const muteH=new Set(['heure','heures','homme','hommes','histoire','histoires','habitude','habitudes','hôpital','hôpitaux']);
const vowelVerb=new Set(['a','as','ai','avait','avons','avez','avaient','ont','est','es','étais','était','étions','étiez','étaient','allons','allez','arrive','arrivent','arrivez','arrivons','attend','attendons','attendent','attendez','entend','entendez','entendons','entendent','entendu','écoute','écoutez','écoutons','écoutent','ouvre','ouvrent','ouvrez','ouvrons','allume','allumez','allument','activons','activez','activent','en','y']);
function joinFrench(word,next){
 if(!next||['onze','oui','huit','huitième'].includes(next)||!vowels.test(next)&&!muteH.has(next))return '';
 if(Object.hasOwn(liaisonDet,word))return liaisonDet[word];
 return vowelVerb.has(next)&&Object.hasOwn(liaisonPro,word)?liaisonPro[word]:'';
}
const nonLinkGlide=new Set(['yaourt','yaourts','yacht','yachts','yéti','yétis','yoga','oui','onze','onzième','huit','huitième','et']);
const prosodyMuteH=new Set(['hélicoptère','hélicoptères','hélice','hélices']);
function naturalJoin(word,next){
 if(nonLinkGlide.has(next)||word==='et')return '';
 if(prosodyMuteH.has(next)&&Object.hasOwn(liaisonDet,word))return liaisonDet[word];
 return joinFrench(word,next);
}
const rhythmVowels={a:82,aa:87,ai:79,e:72,eu:74,i:76,in:91,an:94,on:93,un:91,o:82,oeu:75,or:82,ou:84,schwa:44,u:78};
const rhythmConsonants={j:36,w:39,hui:39,l:47,m:49,n:48,gn:58,r:55,p:46,t:49,k:53,b:44,d:43,g:49,s:74,z:65,ch:81,zh:70,f:69,v:61};
function spokenPlan(tokens,settings,v4=false,flow=false){
 const marks=v4?{'|':0,',':91,';':151,':':138,'.':178,'?':188,'!':180,'…':248}:{'|':0,',':125,';':175,':':155,'.':205,'?':205,'!':205,'…':280};
 const raw=[];let clause=[],word=[];
 const addWord=()=>{if(word.length)clause.push(word);word=[];};
 const flush=mark=>{
  addWord();if(!clause.length){if(mark&&raw.length&&!raw.at(-1).silence)raw.push({silence:true,count:ms(marks[mark]*settings.pauses/Math.sqrt(settings.rate))});return;}
  const heavy=[];let segment=[],syllables=0;
  const context=[];
  for(const [i,w] of clause.entries()){
   const n=w.filter(t=>vowelCodes.has(t)).length;
   const light=w.length<=2&&n===1&&(w.includes('schwa')||w[0]==='l');
   if(v4)context.push(...w.map(()=>light));
   segment.push(...w);syllables+=n;
   const left=clause.slice(i+1).flat().filter(t=>vowelCodes.has(t)).length;
   if(syllables>=4&&left>=2&&n>0){heavy.push(segment);segment=[];syllables=0;}
  }
  if(segment.length)heavy.push(segment);
  let contextOffset=0;
  for(const [g,phones] of heavy.entries()){
   const edge=g===heavy.length-1, contourMark=edge?mark:null;
   const lastV=phones.findLastIndex(t=>vowelCodes.has(t));
   const parts=[];
   const syllableCount=phones.filter(t=>vowelCodes.has(t)).length;
   for(const [i,p] of phones.entries()){
    const v=vowelCodes.has(p),accented=i===lastV&&v;
    let base=natDur[p]??80;
    if(v)base*=accented?(edge?1.33:1.16):.91;
    if(p==='schwa'&&!accented)base*=.74;
    if(stops.has(p)&&i===0)base*=.85;
    if(v&&fricative.has(phones[i+1])&&i+1===phones.length-1)base*=1.08;
    if(v4){
     const former=base;
     base=rhythmVowels[p]??rhythmConsonants[p]??base;
     if(v){
      if(accented)base*=p==='schwa'?1.06:edge?(syllableCount===1?1.90:1.55):1.23;
      else base*=(context[contextOffset+i]?.79:.97);
      if(p==='schwa'&&!accented&&phones[i-1]&&!vowelCodes.has(phones[i-1])&&phones[i+1]&&!vowelCodes.has(phones[i+1]))base*=.79;
      if(accented&&fricative.has(phones[i+1]))base*=1.08;
     }else{
      const coda=edge&&i>lastV;
      if(coda&&p==='r')base*=1.37;
      if(coda&&fricative.has(p))base*=1.13;
      if(stops.has(p)&&i===0)base*=.83;
      if(stops.has(p)&&phones[i+1]&&!vowelCodes.has(phones[i+1]))base*=.82;
      if(p==='r'&&i<lastV&&stops.has(phones[i-1]))base*=.77;
     }
     if(syllableCount===2)base=.75*former+.25*base;
     else if(syllableCount===1&&accented&&edge)base*=1.14;
     if(flow&&v){
      if(p==='schwa'&&!accented&&context[contextOffset+i])base*=.86;
      else if(accented&&edge&&p!=='schwa')base*=syllableCount===1?.88:.94;
     }
    }
    const min=stops.has(p)?29:fricative.has(p)?33:v4&&p==='schwa'?20:28;
    const scaled=base/settings.rate;
    parts.push({p,vowel:v,accented,terminal:contourMark,clauseEnd:v4&&edge&&i===phones.length-1,count:ms(settings.strict?scaled:Math.max(scaled,min))});
   }
   contextOffset+=phones.length;
   const size=parts.reduce((a,t)=>a+t.count,0);
   let pos=0;
   for(const it of parts){
    it.groupStart=pos;it.groupLength=size;it.continuing=!edge;
    raw.push(it);pos+=it.count;
   }
  }
  if(mark)raw.push({silence:true,count:ms(marks[mark]*settings.pauses/Math.sqrt(settings.rate))});
  clause=[];
 };
 for(const p of tokens){
  if(p==='|')addWord();else if(gap(p))flush(p);else word.push(p);
 }
 flush(null);
 for(const [i,it] of raw.entries()){it.pre=raw[i-1]?.p??null;it.post=raw[i+1]?.p??null;}
 return raw;
}
