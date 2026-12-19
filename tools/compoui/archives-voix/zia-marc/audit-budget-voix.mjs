import {createRequire} from 'node:module';
import {readFileSync} from 'node:fs';
import {gzipSync} from 'node:zlib';
import assert from 'node:assert/strict';
const root=new URL(process.env.AGI_R_ROOT??'../../../../',import.meta.url);
const {chromium}=createRequire(new URL('package.json',root))('playwright');
const b=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined,args:['--no-sandbox','--mute-audio','--disable-gpu']});
const bench=new URL('./AGI-R-voix-ZIA.html',import.meta.url);
try {
 const context=await b.newContext({offline:true});
 const conditions=[];
 const rates=[1,4];
 const pick=(a,p)=>[...a].sort((a,b)=>a-b)[Math.max(0,Math.ceil(a.length*p)-1)];
 for(const throttling of rates){
  const page=await context.newPage();
  const cdp=await context.newCDPSession(page);
  await cdp.send('Emulation.setCPUThrottlingRate',{rate:throttling});
  const external=[];
  page.on('request',req=>{if(/^https?:/.test(req.url()))external.push(req.url());});
  const cold=[];
  for(let i=0;i<5;i++){
   await page.goto(bench.href);
   cold.push(await page.evaluate(()=>{
    speed.value=250;
    const tokens=listeningLines[2][1].split(' ');
    const a=performance.now();
    const out=render(tokens,'ziaVoices',true,comparisonBank);
    return {ms:performance.now()-a,seconds:out.seconds};
   }));
  }
  const warm=await page.evaluate(()=>{
   const results=[];
   const longCode=listeningLines.slice(0,6).map(x=>x[1]).join(' ');
   const count=longCode.split(' ').filter(x=>!gap(x)).length;
   if(count<65||count>110)throw Error('Long calibration line outside usable bench length '+count);
   const scenarios=[
    ...listeningLines.map(x=>['réplique',x[1]]),
    ['longue',longCode],
   ];
   for(const rate of [100,250]){
    voice.value='zia';preset();speed.value=rate;
    for(let j=0;j<4;j++)for(const [kind,code] of scenarios){
     const t=code.split(' ');
     const compare=j%2?[comparisonBank,null]:[null,comparisonBank];
     let seconds=null,wav=null;
     for(const bank of compare){
      const start=performance.now(),out=render(t,'ziaVoices',true,bank),ms=performance.now()-start;
      if(seconds!==null&&(seconds!==out.seconds||wav!==out.blob.size))throw Error('Budget per phrase changed');
      seconds=out.seconds;wav=out.blob.size;
      const samples=(wav-44)/2;
      if(samples!==Math.round(seconds*ZZFX_RATE))throw Error('PCM format changed');
      results.push({rate,kind,variant:bank!==null,ms,seconds,wav,pcm32:samples*4});
     }
    }
   }
   return {results,sampleRate:ZZFX_RATE};
  });
  assert.equal(warm.results.length,144);
  assert.deepEqual(external,[]);
  const groups=[];
  for(const kind of ['réplique','longue'])for(const rate of [100,250])for(const variant of [false,true]){
   const rows=warm.results.filter(r=>r.kind===kind&&r.rate===rate&&r.variant===variant);
   const latency=rows.map(r=>r.ms);
   groups.push({kind,rate:rate/100,variant,n:latency.length,p50ms:+pick(latency,.5).toFixed(2),p95ms:+pick(latency,.95).toFixed(2),maxms:+Math.max(...latency).toFixed(2),
    maximumSeconds:+Math.max(...rows.map(r=>r.seconds)).toFixed(3),
    maxPcm32Bytes:Math.max(...rows.map(r=>r.pcm32)),maxWavBytes:Math.max(...rows.map(r=>r.wav))});
  }
  conditions.push({throttling,sampleRate:warm.sampleRate,cold,groups});
  await cdp.send('Emulation.setCPUThrottlingRate',{rate:1});
  await page.close();
 }
 const bytes=readFileSync(bench);
 console.log(JSON.stringify({htmlBytes:bytes.length,htmlGzipBytes:gzipSync(bytes).length,conditions},null,2));
}finally{await b.close()}
