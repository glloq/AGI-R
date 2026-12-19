import {createRequire} from 'node:module';
import {writeFileSync} from 'node:fs';
const root=new URL(process.env.AGI_R_ROOT??'../../../../',import.meta.url);
const {chromium}=createRequire(new URL('package.json',root))('playwright');
const b=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined,args:['--no-sandbox','--mute-audio','--disable-gpu']});
try {
 const page=await b.newPage({offline:true});
 await page.goto(new URL('./AGI-R-voix-ZIA.html',import.meta.url).href);
 const result=await page.evaluate(()=>{
  const metrics=[];
  const samples=[];
  for(const id of ['zia','ronds','points1','points2','smiley']){
   voice.value=id; preset();speed.value=100;
   const o=features();const v=ziaVariant[id]??null;
   const synth=(t,g,soft=false)=>naturalPCM(t,{...o,grain:g},true,true,true,true,true,true,v,true,true,soft);
   for(const [idx,[,x]] of phraseExamples.entries()){
    const t=metropolitanTokens(x.split(' ')), p=spokenPlan(t,o,true);
    const withNoise=synth(t,1),without=synth(t,0), corrected=synth(t,1,true);
    const coeff=1-Math.exp(-2*Math.PI*3200/ZZFX_RATE);
    let at=0,lo=0,lo2=0,loA=0,loB=0;
    for(const entry of p){
     let sum=0,peak=0,after=0;
     for(let i=at;i<at+entry.count;i++){
      const n=withNoise[i]-without[i], a=corrected[i]-without[i];
      lo+=coeff*(n-lo);const hp=n-lo;lo2+=coeff*(hp-lo2);
      loA+=coeff*(a-loA);const hp2=a-loA;loB+=coeff*(hp2-loB);
      const x=hp-lo2,y=hp2-loB;sum+=x*x;after+=y*y;peak=Math.max(peak,Math.abs(x));
     }
     if(entry.p) metrics.push({id,n:idx+1,p:entry.p,pre:entry.pre,post:entry.post,at:at/ZZFX_RATE,ms:entry.count/ZZFX_RATE*1000,rms:Math.sqrt(sum/entry.count),peak,after:Math.sqrt(after/entry.count)});
     at+=entry.count;
    }
   }
  }
  return {metrics,samples};
 });
 const order={};
 for(const x of result.metrics){
  let s=order[x.p]??={p:x.p,all:[],ratios:[],peak:0};
  s.all.push(x.rms);s.ratios.push(x.after/Math.max(1e-10,x.rms));s.peak=Math.max(s.peak,x.peak);
 }
 const med=a=>a.sort((x,y)=>x-y)[Math.floor(a.length/2)];
 const summary=Object.values(order).map(x=>({p:x.p,n:x.all.length,rms:med(x.all),ratio:med(x.ratios),peak:x.peak})).sort((a,b)=>b.rms-a.rms);
 console.log(summary.slice(0,14));
 console.log(result.metrics.filter(x=>x.id==='zia').sort((a,b)=>b.peak-a.peak).slice(0,8));
 if(process.env.ZIA_AUDIT_PATH)writeFileSync(process.env.ZIA_AUDIT_PATH,JSON.stringify({summary,...result},null,2));
}finally{await b.close()}
