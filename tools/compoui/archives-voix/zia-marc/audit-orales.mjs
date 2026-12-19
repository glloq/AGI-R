import {createRequire} from 'node:module';
import assert from 'node:assert/strict';
const root=new URL(process.env.AGI_R_ROOT??'../../../../',import.meta.url);
const {chromium}=createRequire(new URL('package.json',root))('playwright');
const b=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined,args:['--no-sandbox','--mute-audio','--disable-gpu']});
try {
 const page=await b.newPage({offline:true});
 await page.goto(new URL('./AGI-R-voix-ZIA.html',import.meta.url).href);
 const cases=[
  ['tu / ti','t','u','i'],['lu / lit','l','u','i'],['su / si','s','u','i'],
  ['tu / tout','t','u','ou'],['lu / loup','l','u','ou'],['su / sou','s','u','ou'],
  ['jeûne / jeune','zh','eu','oeu'],['veule / veulent','v','eu','oeu'],['meu / meu ouvert','m','eu','oeu'],
  ['jeûne / je','zh','eu','schwa'],['veut / ve','v','eu','schwa'],['meut / me','m','eu','schwa'],
 ];
 const holdout=process.env.AGI_R_ORAL_HOLDOUT==='1';
 const out=await page.evaluate(({cases,holdout})=>{
  const realFrames=[
   ['neutre vs ouvert','oeu',p=>'m o d | n '+p+' t r .'],
   ['deux portes vs schwa','schwa',p=>'d '+p+' | p or r t .'],
   ['je veux partir vs é','e',p=>'zh schwa | v '+p+' | p a r t i r .'],
   ['neutre vs é','e',p=>'n '+p+' t r .'],
  ];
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
  const settings=[
   ['u−4%',.96,1,1],['u+4%',1.04,1,1],['eu−6% F1',1,.94,1],['eu−10% F1',1,.90,1],['eu−6% F1 +4% F2',1,.94,1.04],
  ];
  const banks=settings.map(([label,u,f1,f2])=>[label,registerSpeechVariants(Object.keys(recipes),[
   {id:'u-occl',base:'u',context:'avant-occlusive',tailNas:1,f2:u},
   {id:'eu-occl',base:'eu',context:'avant-occlusive',tailNas:1,f2,f1},
  ])]);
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
   const frames=holdout?realFrames.map(([label,other,pattern])=>[label,'','eu',other,[['phrase-réelle',pattern]]]):cases.map(([label,c,target,other])=>[label,c,target,other,null]);
   for(const [label,c,target,other,overrides] of frames){
    for(const [context,pattern] of (overrides??[['CVt',p=>c+' '+p+' t .'],['CVk',p=>c+' '+p+' k .'],
     ['phrase-p',p=>'r e p ai t | '+c+' '+p+' p .'],['phrase-d',p=>'zh e | n o t e | '+c+' '+p+' d .'],
     ['témoin',p=>'zh e | n o t e | '+c+' '+p+' s .']])){
     const x=through(pattern(target),target,null),z=through(pattern(other),other,null);
     const base=distance(x.feature,z.feature);
     if(!(base>0))throw Error('Invalid baseline distance');
     for(const [mode,bank] of banks){
      if(mode[0]==='u'&&target!=='u'||mode.startsWith('eu')&&target!=='eu')continue;
      const y=through(pattern(target),target,bank),control=through(pattern(other),other,bank);
      if(x.y.length!==y.y.length||z.y.some((s,i)=>s!==control.y[i]))throw Error('Duration or untreated vowel changed');
      if(context==='témoin'&&x.y.some((s,i)=>s!==y.y[i]))throw Error('Unmatched context changed');
      const after=distance(y.feature,z.feature);
      if(!Number.isFinite(after))throw Error('Invalid distance');
      results.push({label,other,id,rate,context,mode,change:100*(after/base-1)});
     }
    }
   }
  }
  return results;
 },{cases,holdout});
 assert.equal(out.length,holdout?120:1500);
 const med=a=>[...a].sort((a,b)=>a-b)[Math.floor(a.length/2)];
 const summary=[];
 for(const mode of [...new Set(out.map(x=>x.mode))])for(const other of [...new Set(out.filter(x=>x.mode===mode).map(x=>x.other))]){
  for(const scope of ['syllabes','phrases','témoin']){
   const rows=out.filter(x=>x.mode===mode&&x.other===other&&(scope==='phrases'?x.context.startsWith('phrase'):scope==='syllabes'?x.context.startsWith('CV'):x.context===scope));
   if(!rows.length)continue;
   summary.push({mode,other,scope,n:rows.length,medianPercent:+med(rows.map(x=>x.change)).toFixed(2),better:rows.filter(x=>x.change>.2).length,worse:rows.filter(x=>x.change<-.2).length});
  }
 }
 console.log(JSON.stringify({summary,rows:process.env.AGI_R_AUDIT_FULL?out:undefined},null,2));
}finally{await b.close()}
