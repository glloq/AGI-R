import {createRequire} from 'node:module';
import assert from 'node:assert/strict';
const root=new URL(process.env.AGI_R_ROOT??'../../../../',import.meta.url);
const {chromium}=createRequire(new URL('package.json',root))('playwright');
const b=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined,args:['--no-sandbox','--mute-audio','--disable-gpu']});
try {
 const page=await b.newPage({offline:true,viewport:{width:430,height:900}});
 const req=[];page.on('request',r=>{if(/^https?:/.test(r.url()))req.push(r.url());});
 await page.goto(new URL('./AGI-R-voix-ZIA.html',import.meta.url).href);
 const initial=await page.locator('#text').inputValue(),phones=await page.locator('#phones').inputValue();
 await page.locator('#listeningLab summary').click();
 assert.equal(await page.locator('#listenReveal').isDisabled(),true);
 assert.equal(await page.locator('#listenAnswer').textContent(),'');
 const listen=async side=>{
  const before=await page.locator('#audio').getAttribute('src');
  await page.locator('#listen'+side).press('Enter');
  await page.waitForFunction(old=>{const a=document.querySelector('#audio');return a.src!==old&&!a.paused;},before);
 };
 await listen('A');assert.equal(await page.locator('#listenReveal').isDisabled(),true);
 await listen('B');await page.waitForFunction(()=>!document.querySelector('#preferSame').disabled);
 await page.locator('#preferSame').click();
 assert.match(await page.locator('#listenProgress').textContent(),/1 \/ 8/);
 await page.locator('#listenReveal').click();
 assert.match(await page.locator('#listenAnswer').textContent(),/Baisse la lampe.+Variante : [AB]/);
 await page.getByRole('button',{name:'Réplique 2',exact:true}).click();
 assert.equal(await page.locator('#listenAnswer').textContent(),'');
 assert.equal(await page.locator('#listenReveal').isDisabled(),true);
 assert.equal(await page.locator('#text').inputValue(),initial);
 assert.equal(await page.locator('#phones').inputValue(),phones);
 const result=await page.evaluate(async()=>{
  async function signature(x){
   const b=new DataView(await x.blob.arrayBuffer());
   let squares=0,peak=0;const series=[];
   for(let i=44;i<b.byteLength;i+=2){const p=b.getInt16(i,true);series.push(p);squares+=p*p;peak=Math.max(peak,Math.abs(p));}
   return {series,peak,rms:Math.sqrt(squares/series.length)};
  }
  let maxLevel=0,count=0;
  const coverage=new Set(),mismatches=[];
  for(const id of Object.keys(voices))for(const rate of [100,250,450]){
   voice.value=id; preset();speed.value=rate;
   for(const [text,code,expected] of listeningLines){
    const t=code.split(' ');
    if(!t.every(p=>gap(p)||Object.hasOwn(recipes,p)))throw Error('Unknown token '+text);
    const plan=spokenPlan(metropolitanTokens(t),features(),true,true);
    const changes=[...new Set(plan.map(it=>comparisonBank.pick(it)?.id).filter(Boolean))].sort();
    if(changes.join()!==[...expected].sort().join()&&!mismatches.some(d=>d.text===text))mismatches.push({text,changes,expected});
    for(const slot of changes)coverage.add(slot);
    const a=await signature(render(t,'ziaVoices',true,null)),b=await signature(render(t,'ziaVoices',true,comparisonBank));
    if(a.series.length!==b.series.length||a.series.every((x,i)=>x===b.series[i])||Math.max(a.peak,b.peak)>28000)throw Error('Invalid matched A/B '+text);
    maxLevel=Math.max(maxLevel,Math.abs(20*Math.log10(b.rms/a.rms)));count++;
   }
  }
  return {count,coverage:[...coverage].sort(),expected:[...shortlist].sort(),maxLevel,mismatches};
 });
 assert.equal(result.count,120);
 assert.deepEqual(result.coverage,result.expected);
 assert.deepEqual(result.mismatches,[]);
 assert.ok(result.maxLevel<.16,'Excessive A/B gain difference: '+result.maxLevel);
 assert.deepEqual(req,[]);
 console.log(JSON.stringify(result,null,2));
}finally{await b.close()}
