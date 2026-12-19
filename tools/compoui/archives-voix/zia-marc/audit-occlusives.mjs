import {createRequire} from 'node:module';
import assert from 'node:assert/strict';
const root=new URL(process.env.AGI_R_ROOT??'../../../../',import.meta.url);
const {chromium}=createRequire(new URL('package.json',root))('playwright');
const b=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined,args:['--no-sandbox','--mute-audio','--disable-gpu']});
try {
 const page=await b.newPage({offline:true});
 await page.goto(new URL('./AGI-R-voix-ZIA.html',import.meta.url).href);
 const sample=await page.evaluate(()=>{
  const variants=[1.15,1.30,1.45],pairs=[['p','b'],['t','d'],['k','g']];
  const banks=variants.map(stopVoice=>registerSpeechVariants(Object.keys(recipes),pairs.map(([,base])=>(
   {id:base+'-avant-voyelle',base,context:'avant-voyelle',tailNas:1,f2:1,stopVoice}))));
  const initial=[p=>p+' a .',p=>p+' i .',p=>p+' ou .'];
  const phrase=[p=>'e k ou t | '+p+' ai .',p=>'zh e | n o t e | '+p+' o .',p=>'a | '+p+' i .'];
  const natural=[p=>'l schwa | '+p+' a | s a .',p=>'r e p ai t | '+p+' ai s .'];
  const rms=(a,l,h)=>Math.sqrt(a.subarray(l,h).reduce((s,x)=>s+x*x,0)/Math.max(1,h-l));
  const delta=(a,b,l,h)=>Math.sqrt(a.subarray(l,h).reduce((s,x,i)=>s+(x-b[l+i])**2,0)/Math.max(1,h-l));
  const result=[];let controls=0;
  for(const id of Object.keys(voices))for(const rate of [100,250,450]){
   voice.value=id; preset();speed.value=rate;
   const o=features(),v=ziaVariant[id]??null;
   const synth=(seq,grain,bank)=>naturalPCM(seq,{...o,grain},true,true,true,true,true,true,v,true,true,true,true,true,1,levelBalance[id],null,bank);
   for(const [unvoiced,target] of pairs){
    for(const frame of [p=>p+' r a .',p=>'a '+p+' .']){
     const seq=frame(target).split(' '),x=synth(seq,1,null);
     for(const bank of banks){
      const synthOnce=synth(seq,1,bank);
      if(x.some((s,i)=>s!==synthOnce[i]))throw Error('Control changed: '+seq);
      controls++;
     }
    }
    for(const [scope,patterns] of [['CV',initial],['phrase',phrase],['contrôle inédit',natural]])for(const pattern of patterns){
     const seq=pattern(target).split(' '),other=pattern(unvoiced).split(' ');
     const plan=spokenPlan(seq,o,true,true),index=plan.findIndex((it,i)=>it.p===target&&i>plan.length-7);
     if(index<0)throw Error('Missing target');
     // The patterns do not contain another token equal to the target in the same frame.
     const start=plan.slice(0,index).reduce((n,it)=>n+it.count,0),n=plan[index].count;
     const l=start+Math.floor(n*.23),h=start+Math.floor(n*.51);
     const dry=synth(seq,0,null),wet=synth(seq,1,null),sourde=synth(other,1,null);
     const through=rms(dry,l,h);
     for(const [k,bank] of banks.entries()){
      const y=synth(seq,0,bank),full=synth(seq,1,bank);
      const same=synth(other,1,bank);
      if(y.length!==dry.length||!sourde.every((s,i)=>s===same[i]))throw Error('Length/voiceless control changed');
      let maxNoise=0;for(let i=start;i<start+n;i++)maxNoise=Math.max(maxNoise,Math.abs((wet[i]-dry[i])-(full[i]-y[i])));
      if(maxNoise>1e-6)throw Error('Noise path changed');
      const lo=start+n+Math.floor(.008*ZZFX_RATE),hi=lo+Math.floor(.012*ZZFX_RATE);
      result.push({target,rate,scope,ratio:rms(y,l,h)/through,settling:delta(dry,y,lo,hi)/rms(dry,lo,hi),value:variants[k]});
     }
    }
   }
  }
  return {result,controls};
 });
 assert.equal(sample.result.length,1080);
 assert.equal(sample.controls,270);
 const med=a=>[...a].sort((a,b)=>a-b)[Math.floor(a.length/2)];
 const summary=[];
 for(const target of ['b','d','g'])for(const value of [1.15,1.30,1.45])for(const scope of ['CV','phrase','contrôle inédit']){
  const rows=sample.result.filter(x=>x.target===target&&x.value===value&&x.scope===scope);
  summary.push({target,value,scope,count:rows.length,closDb:+(20*Math.log10(med(rows.map(x=>x.ratio)))).toFixed(2),wins:rows.filter(x=>x.ratio>=1.12).length,maxLeak:+Math.max(...rows.map(x=>x.settling)).toFixed(5)});
 }
 console.log(JSON.stringify({summary,controls:sample.controls},null,2));
}finally{await b.close()}
