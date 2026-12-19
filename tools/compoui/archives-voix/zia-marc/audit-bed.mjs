import {createRequire} from 'node:module';
import assert from 'node:assert/strict';
import {writeFileSync} from 'node:fs';
const root=new URL(process.env.AGI_R_ROOT??'../../../../',import.meta.url);
const {chromium}=createRequire(new URL('package.json',root))('playwright');
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined,args:['--no-sandbox','--mute-audio','--disable-gpu']});
try {
 const page=await browser.newPage({offline:true});
 await page.goto(new URL('./AGI-R-voix-ZIA.html',import.meta.url).href);
 const cutoff=Number(process.env.ZIA_BED_CUTOFF)||3600;
 const result=await page.evaluate(cutoff=>{
  // Fixed phrases kept outside tuning examples. Two questions, three statements.
  const held=[
   ['La vanne ouvre et le flux repart.','l a | v a n | ou v r | e | l schwa | f l u | r schwa p a r .'],
   ['Tu as vu la lumière ?','t u | a | v u | l a | l u m j ai r ?'],
   ['Une autre panne, encore ?','u n | o t r | p a n , an k or r ?'],
   ['Le niveau du réservoir baisse.','l schwa | n i v o | d u | r e z ai r v w a r | b ai s .'],
   ['Deux boutons, une seule porte.','d eu | b ou t on , u n | s oeu l | p or r t .'],
  ];
  const stats=[],demos=[];
  const vowelOrder=['i','u','ou','an','in','on'];
  const biquad=(x,hz,high)=>{
   const w=2*Math.PI*hz/ZZFX_RATE,c=Math.cos(w),alpha=Math.sin(w)/Math.SQRT2,k=1/(1+alpha);
   const b0=(high?1+c:1-c)/2*k,b1=(high?-2:2)*b0,a1=-2*c*k,a2=(1-alpha)*k;
   let x1=0,x2=0,y1=0,y2=0;
   return x.map(v=>{const y=b0*(v+x2)+b1*x1-a1*y1-a2*y2;x2=x1;x1=v;y2=y1;y1=y;return y;});
  };
  const filters=(x,a,b)=>biquad(biquad(biquad(biquad(x,a,true),a,true),b,false),b,false);
  const power=(x,indices)=>indices.reduce((s,i)=>s+x[i]**2,0)/Math.max(1,indices.length);
  const db=(x,y)=>10*Math.log10(x/Math.max(1e-14,y));
  const wav=arr=>{
   const limit=arr.reduce((s,x)=>Math.max(s,Math.abs(x)),0);
   const vol=Math.min(.85/limit,.085/Math.sqrt(arr.reduce((s,x)=>s+x*x,0)/arr.length));
   const bytes=new Uint8Array(44+2*arr.length),v=new DataView(bytes.buffer);
   const s=(at,str)=>str.split('').forEach((ch,i)=>bytes[at+i]=ch.charCodeAt(0));
   const u=(at,x)=>v.setUint32(at,x,true), h=(at,x)=>v.setUint16(at,x,true);
   s(0,'RIFF');u(4,bytes.length-8);s(8,'WAVEfmt ');u(16,16);h(20,1);h(22,1);u(24,ZZFX_RATE);u(28,2*ZZFX_RATE);h(32,2);h(34,16);s(36,'data');u(40,2*arr.length);
   arr.forEach((x,i)=>v.setInt16(44+2*i,Math.round(32767*x*vol),true));
   let data='';for(let i=0;i<bytes.length;i+=16000)data+=String.fromCharCode(...bytes.slice(i,i+16000));
   return btoa(data);
  };
  for(const id of Object.keys(voices)){
   voice.value=id; preset();speed.value=100;
   const o=features(),v=ziaVariant[id]??null;
   const synth=(t,g,bed=0)=>naturalPCM(t,{...o,grain:g},true,true,true,true,true,true,v,true,true,true,true,true,bed);
   for(const [idx,[phrase,codes]] of held.entries()){
    const t=metropolitanTokens(codes.split(' ')), whole=synth(t,1), voice=synth(t,0), plan=spokenPlan(t,o,true,true);
    const noise=whole.map((v,i)=>v-voice[i]), cand=synth(t,1,cutoff), candVoice=synth(t,0,cutoff),candNoise=cand.map((v,i)=>v-candVoice[i]);
    let at=0;const mids=[],edge=[],fric=[],zeros=[];
    for(const segment of plan){
     const isV=vowelCodes.has(segment.p),isF=stops.has(segment.p)||fricative.has(segment.p);
     for(let i=0;i<segment.count;i++){
      if(isV&&Math.round(.016*ZZFX_RATE)<i&&i<segment.count-Math.round(.016*ZZFX_RATE))mids.push(at+i);
      if(isV&&i<Math.round(.012*ZZFX_RATE))edge.push(at+i);
      if(isF&&i>Math.round(.010*ZZFX_RATE))fric.push(at+i);
      if(segment.silence)zeros.push(at+i);
     }
     at+=segment.count;
    }
    const a=2800,b=6800;
    const noiseHigh=filters(noise,a,b), voiceHigh=filters(voice,a,b), candidateVoiceHigh=filters(candVoice,a,b);
    const voiceBody=filters(voice,350,2100), candidateBody=filters(candVoice,350,2100);
    stats.push({id,phrase,sourceDb:db(power(noiseHigh,mids),power(voiceHigh,mids)),
     noiseDb:db(power(candNoise,mids),power(noise,mids)), 
     edgeDb:db(power(candidateVoiceHigh,edge),power(voiceHigh,edge)),
     bodyDb:db(power(candidateBody,mids),power(voiceBody,mids)),
     fricDb:db(power(candNoise,fric),power(noise,fric)),
     exactPauses:zeros.every(i=>whole[i]===0&&cand[i]===0),samples:cand.length});
    if((idx===0&&id==='zia')||(idx===2&&id==='points2')||(idx===4&&id==='smiley'))demos.push(wav(whole),wav(cand));
   }
   for(const p of vowelOrder){
    const t=['a',p,'a'];const a=synth(t,0),b=synth(t,0,cutoff);
    const parts=spokenPlan(t,o,true,true);
    const i=parts[0].count+Math.round(.017*ZZFX_RATE),j=i+parts[1].count-Math.round(.034*ZZFX_RATE);
    const sel=Array.from({length:Math.max(1,j-i)},(_,k)=>i+k);
    const gains=[[320,950],[950,1650],[1650,2750]].map(([lo,hi])=>db(power(filters(b,lo,hi),sel),power(filters(a,lo,hi),sel)));
    stats.push({id,vowel:p,maxShift:Math.max(...gains)-Math.min(...gains)});
   }
  }
  return {stats,demos};
 },cutoff);
 const p=result.stats.filter(r=>r.phrase);
 const med=key=>{const x=p.map(r=>r[key]).sort((a,b)=>a-b);return x[Math.floor(x.length/2)];};
 const summary={cutoff,sentences:p.length,sourceDb:med('sourceDb'),noiseDb:med('noiseDb'),edgeDb:med('edgeDb'),bodyDb:med('bodyDb'),fricDb:med('fricDb'),
  maxVowelBalanceShift:Math.max(...result.stats.filter(r=>r.vowel).map(r=>r.maxShift)),pausesSilent:p.every(r=>r.exactPauses)};
 if(cutoff===3600){
  assert.ok(summary.edgeDb < -1,'High harmonics at joins insufficiently reduced');
  assert.ok(Math.abs(summary.bodyDb) < .20,'Voiced body changed excessively');
  assert.ok(Math.abs(summary.fricDb) < .10,'Consonant noise changed');
  assert.ok(summary.maxVowelBalanceShift < 1.5,'Vowel/formant balance changed excessively');
  assert.ok(summary.pausesSilent,'Noise appeared during an explicit pause');
 }
 console.log(JSON.stringify(summary,null,2));
 if(process.env.ZIA_BED_PREFIX){
  writeFileSync(process.env.ZIA_BED_PREFIX+'.json',JSON.stringify({summary,stats:result.stats},null,2));
  result.demos.forEach((s,i)=>writeFileSync(process.env.ZIA_BED_PREFIX+i+'.wav',Buffer.from(s,'base64')));
 }
}finally{await browser.close()}
