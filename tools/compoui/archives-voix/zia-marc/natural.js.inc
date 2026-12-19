// Formants are starting targets, not a fit to a speaker. Stable one-pass offline renderer.
const natSon={
 j:[280,2310,3040],w:[290,760,2280],hui:[310,1650,2220],
 l:[420,1350,2680],m:[275,1190,2270],n:[295,1570,2520],
 gn:[305,2070,2730],r:[410,1200,2590]
};
const natDur={i:94,u:97,ou:101,e:100,eu:105,o:109,ai:113,oeu:108,or:111,a:112,aa:116,schwa:64,in:124,an:122,on:127,un:124,j:48,w:49,hui:49,l:60,m:68,n:65,gn:72,r:64,p:65,t:67,k:73,b:62,d:59,g:66,s:97,z:82,ch:101,zh:87,f:84,v:76};
const natNasal=new Set(['m','n','gn','an','in','on','un']);
const natGlide=new Set(['j','w','hui']);
const natWeak=new Set(['l','m','n','gn']);
const natVoicedStops=new Set(['b','d','g']);
const natVoicedFric=new Set(['v','z','zh']);
const natMix=(a,b,u)=>a+(b-a)*u;
const natSmooth=x=>{x=Math.max(0,Math.min(1,x));return x*x*(3-2*x);};
function natPlan(tokens,settings){
 // Separate written words without inserting a silence between each pair.
 const marks={'|':0,',':107,';':175,':':160,'.':225,'?':220,'!':225,'…':280};
 const items=[];
 for(let i=0;i<tokens.length;i++){
  const p=tokens[i],rate=settings.rate;
  if(gap(p)){
   if(marks[p])items.push({silence:true,count:ms(marks[p]*settings.pauses/Math.sqrt(rate))});
   continue;
  }
  let lastVowel=true,terminal=null,group=0;
  for(let j=i+1;j<tokens.length;j++){
   const k=tokens[j];
   if(gap(k)&&k!=='|'){terminal=k;break;}
   if(vowelCodes.has(k)){lastVowel=false;group++;}
  }
  const vowel=vowelCodes.has(p);
  const accented=vowel&&lastVowel;
  const wordEnd=tokens.slice(i+1).findIndex(k=>gap(k))<=1;
  let time=natDur[p]??80;
  if(vowel)time*=accented?1.32:(wordEnd?1.05:.95);
  if(p==='schwa'&&!accented)time*=.82;
  const scaled=time/rate;
  const minimum=stops.has(p)?29:fricative.has(p)?33:28;
  items.push({p,vowel,accented,terminal,group,count:ms(settings.strict?scaled:Math.max(scaled,minimum)),pre:null,post:null});
 }
 for(const [i,it] of items.entries()){
  it.pre=items[i-1]?.p??null;it.post=items[i+1]?.p??null;
 }
 return items;
}
// Rounded design targets, guided by the IPA Parisian illustration (not speaker cloning).
const metropolitanTargets=Object.freeze({
 u:[303,1920,2450],eu:[392,1570,2440],oeu:[548,1560,2520],
 o:[402,875,2440],or:[548,1110,2470],ai:[552,1900,2670],
 schwa:[458,1490,2490],a:[745,1450,2530],
 an:[570,1000,2440],in:[488,1580,2630],on:[376,945,2355],
});
const attackProfile=Object.freeze({ch:[3290,4420,.20],zh:[2650,3470,.15],f:[2490,4280,.28],v:[1640,2790,.20],p:[670,2460,.28],t:[2860,4220,.19],k:[1320,2450,.23]});
const metropolitanPhone=p=>p==='un'?'in':p==='aa'?'a':p;
function metropolitanTokens(tokens){return tokens.map(metropolitanPhone);}
function frenchTarget(p){
 return (metropolitanTargets[p]??resonances[p]??natSon[p]??[380,1340,2460]);
}
function naturalBasePitch(f,variant,electronic){
 return Math.max(64,Math.min(electronic?.enabled?900:305,153*(electronic?.enabled?f:Math.pow(f,.68))*(variant?.period??1)));
}
function naturalPCM(tokens,settings,v2=false,v3=false,v4=false,fr=false,phoneFit=false,marc=false,zia=null,cleanR=false,lessRadio=false,softSibilants=false,softAir=false,flow=false,bed=0,levels=null,electronic=null,contextBank=null){
 if(fr)tokens=metropolitanTokens(tokens);
 const items=v2?spokenPlan(tokens,settings,v4,flow):natPlan(tokens,settings);
 const total=items.reduce((n,x)=>n+x.count,0);
 const pcm=new Float32Array(total+ms(40));
 const rng=seededRandom(3219);
 // Pitch is never reset at a phoneme boundary; only the articulation changes.
 let phase=0,dc=0,noisePrev=0,voiced=0,noiseGain=0,pitch=0,off=0,elapsed=0;
 // The tilt only touches the voiced carrier; consonant bursts bypass both poles.
 const radioLoCoeff=1-Math.exp(-2*Math.PI*650/ZZFX_RATE);
 const radioMidCoeff=1-Math.exp(-2*Math.PI*2750/ZZFX_RATE);
 const sourceDamp=bed?1-Math.exp(-2*Math.PI*(bed===1?3600:bed)/ZZFX_RATE):0;
 let sourceTone=0;
 let radioLo=0,radioMid=0;
 let noiseLow=0,voicePrev=0,colouring=0,lip=0,marcLo=0,marcMid=0;
 const banks=[105,145,220,105,1250,180,1580].map(bw=>({r:Math.exp(-Math.PI*bw/ZZFX_RATE),y1:0,y2:0,a:0,x1:0,x2:0}));
 function tick(k,x){
  const b=banks[k];
  const drive=v3?x-b.x2:x; b.x2=b.x1;b.x1=x;
  const y=drive*(1-b.r)+b.a*b.y1-b.r*b.r*b.y2;
  b.y2=b.y1;b.y1=y;return y;
 }
 function tune(k,hz){const b=banks[k];b.a=2*b.r*Math.cos(hz*2*Math.PI/ZZFX_RATE);}
 const baseF=naturalBasePitch(settings.f,zia,electronic);
 const digital=electronic?.enabled?Math.max(0,Math.min(1,electronic.mix??0)):0;
 const colour=Math.max(.82,Math.min(1.16,Math.pow(settings.profiles.tone*settings.tone,.36)));
 for(const it of items){
  if(it.silence){off+=it.count;elapsed=0;voiced=0;noiseGain=0;dc=0;noiseLow=0;voicePrev=0;
   for(const b of banks)b.y1=b.y2=b.x1=b.x2=0;lip=0;marcLo=marcMid=radioLo=radioMid=sourceTone=0;
   continue;
  }
  const {p,pre,post,count}=it;
  const contextual=contextBank?.pick(it);
  const fit=phoneFit?vowelFit[p]:null, marcTrim=marc?marcFit[p]:null;
  const target=fit?.slice(0,3)??(fr?frenchTarget(p):(resonances[p]??natSon[p]??[380,1340,2460]));
  const lead=(fr?metropolitanTargets[pre]:null)??resonances[pre]??natSon[pre],
   trail=(fr?metropolitanTargets[post]:null)??resonances[post]??natSon[post];
  const attack=phoneFit?attackProfile[p]:null;
  const voicedLink=k=>vowelCodes.has(k)||natWeak.has(k)||natGlide.has(k);
  const onLink=flow&&voicedLink(p)&&voicedLink(pre), offLink=flow&&voicedLink(p)&&voicedLink(post);
  const frR=fr&&p==='r', frSilentNeighbour=frR&&((post&&['p','t','k','f','s','ch'].includes(post))||(pre&&['p','t','k','f','s','ch'].includes(pre)));
  // Soften the turbulent part of the French uvular R, not the voiced carrier.
  // Keep more airflow next to an unvoiced consonant, where voicing alone will not mark the R.
  const softenR=cleanR&&frR;
  const centreBreath=contextual?.rBreath??contextual?.fricAir;
  const centreWidth=contextual?.fricAir===undefined?.33:.38;
  const closureBoost=(contextual?.stopVoice??1)-1;
  const rAir=softenR?(frSilentNeighbour?.55:.32):1;
  const stop=stops.has(p), fric=frication[p], glide=natGlide.has(p), nasal=natNasal.has(p);
  const quiet=natWeak.has(p);
  const levelDelta=it.vowel?(levels?.[p]??1)-1:0;
  // S has the strongest high-frequency noise; CH follows. Preserve their different
  // resonance targets and keep the stop burst and all other consonants unchanged.
  const sibilant=softSibilants&&(p==='s'||p==='ch');
  const airTint=softAir?(p==='f'?.80:p==='z'?.88:1):1;
  const hissGain=sibilant?(p==='ch'?.80:!post||stops.has(post)?.61:.69):1;
  const radioMix=lessRadio?(it.vowel?1:quiet||glide?.62:frR?.83:0):0;
  if(!radioMix)radioLo=radioMid=0;
  const pitchAmp=Math.min(1.65,Math.max(0,settings.melody*(zia?.melody??1)));
  let f1=0,f2=0,f3=0;
  for(let i=0;i<count;i++){
   const u=i/Math.max(1,count-1);
   const phraseT=elapsed/ZZFX_RATE+i/ZZFX_RATE;
   const groupT=v2?(it.groupStart+i)/Math.max(1,it.groupLength):0;
   if(i%12===0){
    const tr=Math.min(.48,ms(glide?36:fr?19:24)/count);
    const enter=pre?(1-natSmooth(u/tr))*(glide?.82:.61):0;
    const leave=post?(1-natSmooth((1-u)/tr))*(glide?.82:.61):0;
    const contour=(.048*Math.sin(Math.min(1,phraseT/.72)*Math.PI)-Math.min(.10,.024*phraseT)
      +(it.accented?(it.terminal==='?'?.34*u:it.terminal==='!'?.23*u-.18*u*u:-.16*u):0));
    const final=v2?natSmooth((groupT-.52)/.48):0;
    let speakingContour=.045*Math.sin(Math.PI*groupT)-Math.min(.10,.024*phraseT)
     +final*(it.continuing?.115:it.terminal==='?'?.237:it.terminal==='!'?-.12:-.15);
    if(fr){
     const peak=natSmooth((groupT-.48)/.38),end=natSmooth((groupT-.81)/.19);
     // Keep the rise near the group edge; do not accent individual written words.
     speakingContour=.026*Math.sin(groupT*Math.PI)-Math.min(.075,.019*phraseT)
      +(it.continuing?.076*peak-.039*end:it.terminal==='?'?.093*peak+.142*end:it.terminal==='!'?.032*peak-.152*end:-.096*peak-.049*end);
    }
    const onset=.015*Math.sin(2*Math.PI*5.7*phraseT)+.005*Math.sin(2*Math.PI*13.4*phraseT);
    pitch=baseF*(1+(v2?speakingContour:contour)*pitchAmp+onset*(v2?.48:1));
    if(electronic?.enabled)pitch=Math.min(900,pitch);
    f1=target[0]+enter*((lead?.[0]??target[0]*.78)-target[0])+leave*((trail?.[0]??target[0]*.85)-target[0]);
    f2=target[1]+enter*((lead?.[1]??transposeHint(pre)??target[1])-target[1])+leave*((trail?.[1]??transposeHint(post)??target[1])-target[1]);
    f3=target[2]+enter*((lead?.[2]??target[2])-target[2])+leave*((trail?.[2]??target[2])-target[2]);
    if(contextual){
     if(contextual.f1!==undefined)f1*=1+(contextual.f1-1)*natSmooth((u-.12)/.5);
     f2*=1+(contextual.f2-1)*natSmooth((u-.38)/.47);
    }
    tune(0,f1*colour*(zia?.throat[0]??1));tune(1,f2*colour*(zia?.throat[1]??1));tune(2,f3*colour*(zia?.throat[2]??1));tune(3,nasal&&it.vowel?(fr?252:280):255);
    const stopCentre=places[p]?.[0]??2400;
    const centre=stop?stopCentre+((p==='k'||p==='g')?((trail?.[1]??1500)-1500)*.35:0):(fric?.[0]??(frR?1330:1050));
    tune(4,(attack?(p==='k'?attack[0]+((trail?.[1]??1500)-1500)*.39:attack[0]):centre)*colour);
    if(attack)tune(6,attack[1]*colour);
    if(v2)tune(5,p==='m'?1070:p==='n'?1460:820);
   }
   phase+=pitch/ZZFX_RATE;phase-=Math.floor(phase);
   let g=zia?ziaPulse(phase,zia):phase<.43?.5*(1-Math.cos(Math.PI*phase/.43)):phase<.68?Math.cos((phase-.43)/.25*Math.PI/2):0;
   if(digital){
    // Phase-locked harmonics add a clean electronic colour, with no noise layer,
    // quantization or formant shift. The lowest harmonic remains the fundamental.
    const theta=phase*2*Math.PI;
    const edge=.5+.32*Math.sin(theta)+.12*Math.sin(2*theta+.2)+.055*Math.sin(3*theta);
    g=natMix(g,edge,.43*digital);
   }
   dc+=.018*(g-dc);
   // Closure first, then a short burst. Fricatives cross into the following vowel.
   const closure=v4?(p==='p'||p==='b'?.61:p==='k'||p==='g'?.55:.59):v2?(p==='p'||p==='b'?.65:p==='k'||p==='g'?.57:.62):.61;
   // Keep the existing closure/release timing; reinforce only mid-closure voicing.
   const closureVoicing=closureBoost&&u<closure?closureBoost*natSmooth(Math.min(u,closure-u)/.15):0;
   const ag=stop?(natVoicedStops.has(p)?(u<closure?.19*(1+closureVoicing):.06):0):fric?(natVoicedFric.has(p)?(attack?.56:.42):0):quiet?.57:glide?.72:p==='r'?(frSilentNeighbour?.18:frR?.52:.43):1;
   const burst=u<closure?0:Math.exp(-(u-closure)*(p==='p'||p==='b'?20:15))*Math.min(1,(u-closure)*34);
   const ng=(stop?burst*.85:fric?(.66+.34*Math.sin(Math.PI*u))*(natVoicedFric.has(p)?(attack?.56:.70):1):p==='r'?(frSilentNeighbour?.48:frR?.24:.32):.024)*settings.grain*(zia?(stop||fric?1:p==='r'?zia.roughR:zia.breath):1)*rAir;
   // The resonators may still carry energy after excitation drops; mute the
   // rendered edge before the silence resets their state.
   const endRamp=zia&&!post?natSmooth((count-i-1)/ms(7)):1;
   const ramp=Math.min(1,onLink?1:i/ms(5),(total-(off+i))/ms(8))*endRamp;
   const tail=!post?Math.min(1,(count-i)/ms(v4?17:13)):1;
   const consonantLead=v4&&fric?natSmooth(i/ms(sibilant?7:5)):1;
   const hissTail=sibilant?natSmooth((count-i-1)/ms(6)):1;
   // Soften the middle of a selected consonant, not the onset/exit cues.
   const consonantAir=centreBreath===undefined?1:1+(centreBreath-1)*natSmooth(Math.min(u,1-u)/centreWidth);
   voiced+=.065*(ag*tail-voiced);noiseGain+=.14*(ng*tail*consonantLead*hissGain*hissTail*airTint*consonantAir-noiseGain);
   const g0=g-dc;
   let signal=(v3?(.84*g0+.22*(g0-voicePrev)):v2?(.80*g0+.30*(g0-voicePrev)):g0)*voiced;voicePrev=g0;
   // Soften the high harmonics in voiced excitation, not the consonant noise mix.
   if(sourceDamp){sourceTone+=sourceDamp*(signal-sourceTone);signal=sourceTone;}
   const noise=rng()*2-1;
   noiseLow+=.29*(noise-noiseLow);
   const rTexture=v2&&p==='r'&&!softenR?(fr?.93+.07*Math.sin(2*Math.PI*24*i/ZZFX_RATE):.70+.30*Math.sin(2*Math.PI*31*i/ZZFX_RATE)):1;
   const noiseInput=(noise-(fric||stop?.70:.24)*noisePrev)*noiseGain*rTexture;
   const breath=tick(4,noiseInput)*(attack?1-attack[2]:1)+(attack?attack[2]*tick(6,noiseInput):0);
   noisePrev=noise;
   const a=tick(0,signal),b=tick(1,signal),c=tick(2,signal),n=tick(3,signal);
   const consonantStrength=settings.artic;
   const bass=quiet?.09:nasal?.16:.033;
   if(v3){
    const anti=tick(5,signal);
    colouring+=.075*((nasal?1:0)-colouring);
    const oral=a*(fit?.[3]??(nasal?.35:1.04))+b*(fit?.[4]??(nasal?.56:1.23))+c*(fit?.[5]??.92);
    const edgeVoice=natVoicedFric.has(p)?.73:1;
    const nasalTail=contextual&&nasal&&it.vowel?1+(contextual.tailNas-1)*natSmooth((u-.50)/.45):1;
    const balanced=edgeVoice*(oral+n*bass*.65*nasalTail+signal*.002-anti*.12*colouring);
    lip+=.099*(balanced-lip);
    let oralOut=balanced-.95*lip;
    if(radioMix){
     radioLo+=radioLoCoeff*(oralOut-radioLo);radioMid+=radioMidCoeff*(oralOut-radioMid);
     const edge=natSmooth(Math.min(onLink?ms(4):i,offLink?ms(4):count-i-1)/ms(4));
     oralOut+=edge*radioMix*(.38*radioLo-.49*(radioMid-radioLo));
    }
    const fricLevel=p==='ch'||p==='s'?.42:p==='f'?.29:natVoicedFric.has(p)?.205:.24;
    let colored=oralOut+(breath*(stop?.48:fricLevel)+noiseLow*noiseGain*(stop||fric?0:.027))*consonantStrength;
    if(marc){
     marcLo+=.17*(colored-marcLo);marcMid+=.46*(colored-marcMid);
     if(marcTrim){
      const blend=Math.min(1,(i+1)/ms(3),(count-i)/ms(3));
      colored+=blend*(marcTrim[0]*marcLo+marcTrim[1]*(marcMid-marcLo));
     }
    }
    // Keep this outside the resonator histories and the noise path so that the next
    // consonant is byte-for-byte identical. The soft edges avoid gain discontinuities.
    const lev=levelDelta?levelDelta*natSmooth(Math.min(i,count-i-1)/ms(7)):0;
    pcm[off+i]=ramp*(colored+lev*oralOut);
   }else if(v2){
    const anti=tick(5,signal);
    colouring+=.075*((nasal?1:0)-colouring);
    pcm[off+i]=ramp*(a*(nasal?.105:.29)+b*(nasal?.14:.43)+c*.20+n*bass
      +signal*(quiet?.024:.036)-anti*.033*colouring
      + (breath*(stop?.61:fric?.51:.23)+((fric||stop)?0:noiseLow*noiseGain*.037))*consonantStrength);
   }else pcm[off+i]=ramp*((a*(nasal?.105:.29)+b*(nasal?.14:.43)+c*.22+n*bass+signal*(quiet?.024:.036))
     +breath*(stop?.59:fric?.48:.24)*consonantStrength);
  }
  off+=count;elapsed+=count;
 }
 return pcm;
}
