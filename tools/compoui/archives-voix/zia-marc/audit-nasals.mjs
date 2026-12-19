import {createRequire} from 'node:module';
import assert from 'node:assert/strict';
const root=new URL(process.env.AGI_R_ROOT??'../../../../',import.meta.url);
const {chromium}=createRequire(new URL('package.json',root))('playwright');
const b=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined,args:['--no-sandbox','--mute-audio','--disable-gpu']});
try {
 const page=await b.newPage({offline:true});
 await page.goto(new URL('./AGI-R-voix-ZIA.html',import.meta.url).href);
 const cases=[
  ['banc / bas','b','an','a'],['dent / da','d','an','a'],['sang / ça','s','an','a'],['vent / va','v','an','a'],
  ['bain / baie','b','in','ai'],['pain / paix','p','in','ai'],['vin / vais','v','in','ai'],['sain / sait','s','in','ai'],
  ['bon / beau','b','on','o'],['pont / pot','p','on','o'],['ton / tôt','t','on','o'],['son / seau','s','on','o'],
 ];
 const mode=process.env.AGI_R_NASAL_MODE??'initial';
 assert.ok(['initial','pole','miroir'].includes(mode));
 const heldOut=process.env.AGI_R_NASAL_HELD_OUT==='1';
 const out=await page.evaluate(({cases,mode,heldOut})=>{
  const results=[];
  const bands=[210,270,350,460,600,780,1010,1310,1700,2200,2850,3700];
  const signature=(pcm,start,count)=>{
   // Equal time relative to the phone, unit-area energy; no gain credit.
   const n=Math.floor(.32*count), mid=start+Math.floor(.79*count);
   const from=mid-Math.floor(n/2);
   const power=bands.map((center)=>{
    let sum=0;
    for(const scale of [.9,1,1.1]){
     const w=2*Math.PI*center*scale/ZZFX_RATE,k=2*Math.cos(w);
     let a=0,b=0;
     for(let i=0;i<n;i++){
      const x=pcm[from+i]*(.5-.5*Math.cos(2*Math.PI*i/(n-1)))+k*a-b;b=a;a=x;
     }
     sum+=Math.max(0,a*a+b*b-k*a*b);
    }
    return sum;
   });
   const total=power.reduce((a,b)=>a+b,0);
   return power.map(x=>Math.log10(Math.max(.0005,x/total)));
  };
  const distance=(a,b)=>Math.sqrt(a.reduce((s,x,i)=>s+(x-b[i])**2,0)/a.length);
  const seeds=[
    {id:'an-fin',base:'an',context:'fin-groupe',tailNas:.86,f2:.98},
    {id:'in-fin',base:'in',context:'fin-groupe',tailNas:.90,f2:1.04},
    {id:'on-fin',base:'on',context:'fin-groupe',tailNas:.84,f2:.96},
  ];
  const alternative=seeds.map(c=>mode==='initial'?c:{
   ...c,tailNas:2-c.tailNas,f2:mode==='pole'?1:2-c.f2,
  });
  const bank=registerSpeechVariants(Object.keys(recipes),alternative);
  for(const id of Object.keys(voices))for(const rate of [100,250]){
   voice.value=id; preset();speed.value=rate;
   const o=features(),v=ziaVariant[id]??null;
   const through=(code,p,bank)=>{
    const seq=metropolitanTokens(code.split(' ')), parts=spokenPlan(seq,o,true,true);
    const i=parts.findLastIndex(x=>x.p===p);
    if(i<0)throw Error('Missing phone: '+p+' '+code);
    const y=naturalPCM(seq,o,true,true,true,true,true,true,v,true,true,true,true,true,1,levelBalance[id],null,bank);
    return {y,feature:signature(y,parts.slice(0,i).reduce((a,b)=>a+b.count,0),parts[i].count)};
   };
   for(const [idx,[label,c,nasal,oral]] of cases.entries()){
    const prefix=heldOut?['r e p ai t','e s ai','zh e | n o t e'][idx%3]:'zh e | d i';
    for(const [context,pattern] of [['seul',p=>p+' .'],['mot',p=>c+' '+p+' .'],['phrase',p=>prefix+' | '+c+' '+p+' .'],['interne',p=>'zh e | d i | '+c+' '+p+' | t u .']]){
     const x=through(pattern(nasal),nasal,null), y=through(pattern(nasal),nasal,bank);
     const z=through(pattern(oral),oral,null), control=through(pattern(oral),oral,bank);
     if(x.y.length!==y.y.length||z.y.some((s,i)=>s!==control.y[i]))throw Error('Duration or oral control changed');
     if(context==='interne'&&x.y.some((s,i)=>s!==y.y[i]))throw Error('Internal control changed');
     const base=distance(x.feature,z.feature),after=distance(y.feature,z.feature);
     if(!(base>0&&Number.isFinite(after)))throw Error('Invalid distance');
     results.push({label,nasal,id,rate,context,base,after,change:100*(after/base-1)});
    }
   }
  }
  return results;
 },{cases,mode,heldOut});
 assert.equal(out.length,480);
 const med=a=>[...a].sort((a,b)=>a-b)[Math.floor(a.length/2)];
 const summary=[];
 for(const phone of ['an','in','on'])for(const context of ['seul','mot','phrase','interne']){
  const rows=out.filter(x=>x.nasal===phone&&x.context===context);
  summary.push({phone,context,n:rows.length,medianPercent:+med(rows.map(x=>x.change)).toFixed(2),better:rows.filter(x=>x.change>.2).length,worse:rows.filter(x=>x.change<-.2).length});
 }
 console.log(JSON.stringify({mode,heldOut,summary,rows:process.env.AGI_R_AUDIT_FULL?out:undefined},null,2));
}finally{await b.close()}
