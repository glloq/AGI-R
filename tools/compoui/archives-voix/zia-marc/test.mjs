import {writeFileSync,mkdtempSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {createRequire} from 'node:module';
import {join} from 'node:path';
import assert from 'node:assert/strict';
const root=new URL(process.env.AGI_R_ROOT??'../../../../',import.meta.url);
const {chromium}=createRequire(new URL('package.json',root))('playwright');
const b=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined,args:['--no-sandbox','--mute-audio','--disable-gpu']});
const page=await b.newPage({offline:true,viewport:{width:430,height:900}});
const errors=[],requests=[],samplesDir=process.env.ZIA_AUDIO_OUTPUT?mkdtempSync(join(tmpdir(),'zia-listen-')):null;
page.on('pageerror',e=>errors.push(String(e)));
page.on('request',req=>{if(/^https?:/.test(req.url())) requests.push(req.url());});
const bench=new URL('./AGI-R-voix-ZIA.html',import.meta.url);
try{
 await page.goto(bench.href);
 await page.locator('#speak').click();await page.waitForFunction(()=>document.querySelector('#audio').duration>0);
 await page.locator('[data-voice="ronds"]').click();
 assert.match(await page.locator('#voice-note').textContent(),/variante à source ZzFX/);
 await page.locator('#version').selectOption('spokenMarc');
 assert.doesNotMatch(await page.locator('#voice-note').textContent(),/variante/);
 await page.locator('#version').selectOption('ziaVoices');
 await page.locator('#sharedRate').click();
 assert.equal(await page.locator('#speed').isDisabled(),true);
 assert.equal(await page.evaluate(()=>features().rate),1);
 await page.locator('[data-voice="smiley"]').click();
 assert.equal(await page.evaluate(()=>features().rate),1);
 await page.locator('#sharedRate').click();
 assert.equal(await page.locator('#speed').isDisabled(),false);
 assert.equal(await page.evaluate(()=>features().rate),1.15);
 const results=await page.evaluate(async(audioFiles)=>{
  const must=(cond,msg)=>{if(!cond)throw Error(msg);};
  const signature=async r=>Array.from(new Uint8Array(await r.blob.arrayBuffer()),x=>String.fromCharCode(x)).join('');
  const sentence='Bonjour. Vous avez entendu l’alarme ?';
  const tokens=transcribe(sentence).tokens;
  const samples=[], variants=[], noise=[];
  const controls=['zia','ronds','points1','points2','smiley'];
  for(const id of controls){
   voice.value=id; preset();
   const out=await signature(render(tokens,'ziaVoices',true));
   if(audioFiles){
    sharedRate.setAttribute('aria-pressed','true');
    samples.push(btoa(await signature(render(tokens,'ziaVoices',true))));
    sharedRate.setAttribute('aria-pressed','false');
   }
   const prev=await signature(render(tokens,'spokenMarc',true));
   if(id==='zia'||id==='points1')must(out===prev,'Témoin modifié : '+id);
   else{
    must(out!==prev,'Variante inactive : '+id);
    const v=ziaVariant[id],o=features();
    const settings={...o, f:1,rate:1};
    const raw=naturalPCM(tokens,settings,true,true,true,true,true,true,v);
    variants.push(raw);
    const plan=spokenPlan(metropolitanTokens(tokens),settings,true);
    let at=0;
    for(const segment of plan){if(segment.silence&&at>0)must(raw[at-1]===0&&raw[at]===0,'Discontinuité en bord de pause : '+id);at+=segment.count;}
    must(raw[at-1]===0,'Fin abrupte : '+id);
    const renderNoise=(grain,variation)=>naturalPCM(['a'],{...settings,grain},true,true,true,true,true,true,variation);
    const baseOff=renderNoise(0,null),baseOn=renderNoise(1,null),off=renderNoise(0,v),on=renderNoise(1,v);
    const delta=(a,b)=>Math.sqrt(a.reduce((sum,x,i)=>sum+(x-b[i])**2,0)/a.length);
    const ratio=delta(off,on)/delta(baseOff,baseOn);
    must(ratio<.30,'Aspiration sur A trop forte : '+id);noise.push([id,ratio]);
    const ch=naturalPCM(['ch','ou'],settings,true,true,true,true,true,true,v),j=naturalPCM(['zh','ou'],settings,true,true,true,true,true,true,v);
    must(ch.some((x,i)=>x!==j[i]),'CH / J fusionnés : '+id);
   }
   for(const rate of [50,100,250,500])for(const phone of Object.keys(recipes)){
    speed.value=rate;
    const c=render(['a',phone,'i'],'ziaVoices');must(c.seconds>0&&c.blob.size>44,'Rendu invalide : '+[id,rate,phone]);
   }
  }
  must(variants.every((v,i)=>variants.slice(i+1).every(u=>v.some((x,j)=>x!==u[j]))),'Variantes identiques à hauteur égale');
  const wave=ziaExcitationTable();must(wave.length===129&&wave[0]===wave.at(-1)&&Math.max(...wave)>.8,'Table ZzFX non valable');
  return {checks:5*4*36,noise,samples};
 },!!samplesDir);
 if(samplesDir)results.samples.forEach((s,i)=>writeFileSync(join(samplesDir,i+'.wav'),Buffer.from(s,'base64')));
 delete results.samples;
 assert.deepEqual(errors,[]);assert.deepEqual(requests,[]);
 console.log(JSON.stringify({...results,samplesDir}));
}finally{await b.close()}
