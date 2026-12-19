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
 const chips=await page.locator('.example').allTextContents();
 assert.deepEqual(chips,Array.from({length:20},(_,i)=>String(i+1).padStart(2,'0')));
 const draft=await page.locator('#text').inputValue(), phonesDraft=await page.locator('#phones').inputValue();
 const url=await page.locator('#audio').getAttribute('src');
 await page.locator('.example').first().click();
 await page.waitForFunction(old=>{const a=document.querySelector('#audio');return a.src!==old&&!a.paused&&a.currentTime>0;},url);
 assert.equal(await page.locator('#text').inputValue(),draft);
 assert.equal(await page.locator('#phones').inputValue(),phonesDraft);
 assert.equal(await page.locator('#exampleText').isHidden(),true);
 assert.equal(await page.locator('#exampleText').textContent(),'');
 await page.locator('#revealExample').click();
 assert.equal(await page.locator('#exampleText').textContent(),'Ouvre la porte rouge.');
 await page.locator('.example').nth(1).press('Enter');
 assert.equal(await page.locator('#exampleText').isHidden(),true);
 assert.match(await page.locator('#status').textContent(),/02/);
 assert.equal(await page.locator('#lessRadio').isChecked(),true);
 const results=await page.evaluate(async(audioFiles)=>{
  const must=(cond,msg)=>{if(!cond)throw Error(msg);};
  const signature=async r=>Array.from(new Uint8Array(await r.blob.arrayBuffer()),x=>String.fromCharCode(x)).join('');
  const sentence='Bonjour. Vous avez entendu l’alarme ?';
  const tokens=transcribe(sentence).tokens;
  const found=new Set();
  for(const [line,code] of phraseExamples){
   const sequence=code.split(' ');
   must(sequence.every(t=>Object.hasOwn(recipes,t)||gap(t)),'Unknown token in '+line);
   for(const p of sequence)if(!gap(p))found.add(p);
   for(const character of Object.keys(voices)){
    voice.value=character;preset();
    must(render(sequence,'ziaVoices').seconds>0,'Invalid phrase: '+line);
   }
  }
  must(found.size===34&&Object.keys(recipes).filter(k=>!found.has(k)).sort().join('/')==='aa/un','Coverage insufficient');
  const samples=[], variants=[], noise=[], rNoise=[], radioRatio=[];
  const controls=['zia','ronds','points1','points2','smiley'];
  for(const id of controls){
   voice.value=id; preset();
   $('cleanR').checked=false;$('lessRadio').checked=false;$('softSibilants').checked=false;$('softAir').checked=false;$('flowLink').checked=false;$('softBed').checked=false;$('balancedLevels').checked=false;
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
   $("cleanR").checked=true;$("lessRadio").checked=true;$("softSibilants").checked=true;$("softAir").checked=true;$("flowLink").checked=true;$("softBed").checked=true;$("balancedLevels").checked=true;
   for(const rate of [50,100,250,500])for(const phone of Object.keys(recipes)){
    speed.value=rate;
    const c=render(['a',phone,'i'],'ziaVoices');must(c.seconds>0&&c.blob.size>44,'Rendu invalide : '+[id,rate,phone]);
   }
  }
  // Same seed and exact phoneme window; compare noise residual to a zero-noise R.
  for(const id of controls){
   voice.value=id;preset();speed.value=100;
   const v=ziaVariant[id]??null,o=features();
   const synth=(t,grain,clean)=>naturalPCM(t,{...o,grain},true,true,true,true,true,true,v,clean);
   const contrast=['f','ou','|','v','ou','|','ch','ou','|','zh','ou'];
   const synthNoR=synth(contrast,1,false);
   must(synth(contrast,1,true).every((x,i)=>x===synthNoR[i]),'Non-R word changed : '+id);
   for(const [t,max] of [[['a','r','i'],.45],[['p','r','ai'],.68],[['p','or','r','t'],.68]]){
    const ref=synth(t,0,false), before=synth(t,1,false), after=synth(t,1,true), voiced=synth(t,0,true);
    must(ref.every((x,i)=>x===voiced[i]),'R voiced carrier changed : '+id);
    const plan=spokenPlan(t,o,true);
    const from=plan.slice(0,t.indexOf('r')).reduce((n,x)=>n+x.count,0);
    const to=from+plan[t.indexOf('r')].count;
    let a=0,b=0;
    for(let i=from+Math.round(.010*ZZFX_RATE);i<to;i++){a+=(before[i]-ref[i])**2;b+=(after[i]-ref[i])**2;}
    const ratio=Math.sqrt(b/a);
    must(ratio>0.15&&ratio<max,'Unexpected R noise ratio : '+id+' / '+ratio);
    rNoise.push(ratio);
   }
  }
  const rDemos=[];
  for(const [id,line] of [['zia','Le robot arrive.'],['points2','Ouvre la porte rouge.'],['smiley','Tourne à droite.']]){
   voice.value=id; preset();speed.value=100;$('cleanR').checked=true;
   const tokens=transcribe(line).tokens,v=ziaVariant[id]??null,o=features();
   const synth=(t,soft)=>naturalPCM(t,o,true,true,true,true,true,true,v,true,soft);
   const before=synth(tokens,false),after=synth(tokens,true);
   const stop=['p','t','k','f','s','ch'];
   const protectedBefore=synth(stop,false), protectedAfter=synth(stop,true);
   must(protectedBefore.every((x,i)=>x===protectedAfter[i]),'Attacks or fricatives altered');
   must(before.length===after.length&&before.some((x,i)=>x!==after[i]),'Timbre not applied or rhythm changed');
   const energy=input=>{
    let lo=0,mid=0,a=0,b=0;
    for(const x of input){
     lo+=(1-Math.exp(-2*Math.PI*650/ZZFX_RATE))*(x-lo);
     mid+=(1-Math.exp(-2*Math.PI*2750/ZZFX_RATE))*(x-mid);
     a+=lo*lo;b+=(mid-lo)**2;
    }
    return b/a;
   };
   const db=10*Math.log10(energy(after)/energy(before));
   must(db<-.3&&db> -5,'Mid/bass balance out of bounds: '+db);
   radioRatio.push([id,db]);
   if(audioFiles)for(const clean of [false,true]){
    $('lessRadio').checked=clean;const result=render(tokens,'ziaVoices',true);
    rDemos.push(btoa(await signature(result)));
   }
  }
  const sDemos=[];
  voice.value='zia';preset();speed.value=100;
  $('cleanR').checked=true;$('lessRadio').checked=true;
  const legacy=naturalPCM(['p','a','t','f','v','k'],features(),true,true,true,true,true,true,null,true,true,false);
  const control=naturalPCM(['p','a','t','f','v','k'],features(),true,true,true,true,true,true,null,true,true,true);
  must(legacy.every((x,i)=>x===control[i]),'Non-target phonemes changed');
  if(audioFiles)for(const no of [2,12,18]){
   const tokens=phraseExamples[no-1][1].split(' ');
   for(const flag of [false,true]){
    $('softSibilants').checked=flag;
    sDemos.push(btoa(await signature(render(tokens,'ziaVoices',true))));
   }
  }
  const flowMetrics=[];
  for(const id of controls){
   voice.value=id; preset();speed.value=100;
   const o=features(),v=ziaVariant[id]??null;
   const pcm=(t,g,air,flow)=>naturalPCM(t,{...o,grain:g},true,true,true,true,true,true,v,true,true,true,air,flow);
   const contrast=['a','f','a','v','a','z','a','t','a'];
   const baseline=pcm(contrast,0,false,false),airOld=pcm(contrast,1,false,false),airNew=pcm(contrast,1,true,false);
   const pcmNoAir=pcm(contrast,0,true,false);
   must(baseline.every((x,i)=>x===pcmNoAir[i]),'Air changed carrier');
   const d=(a,b,start,len)=>Math.sqrt(a.slice(start,start+len).reduce((s,x,i)=>s+(x-b[start+i])**2,0)/len);
   let pos=0;
   for(const segment of spokenPlan(contrast,o,true)){
    if(['f','z','v','t'].includes(segment.p)){
     const start=pos+Math.round(.01*ZZFX_RATE),length=segment.count-(start-pos);
     const ratio=d(airNew,baseline,start,length)/d(airOld,baseline,start,length);
     must(segment.p==='f'?ratio>.72&&ratio<.87:segment.p==='z'?ratio>.83&&ratio<.95:ratio>.99&&ratio<1.01,'F/Z balance or reference changed '+segment.p+' '+ratio);
    }
    pos+=segment.count;
   }
   const vowels=['l','a','m','i','n','e'];
   const former=spokenPlan(vowels,o,true),later=spokenPlan(vowels,o,true,true);
   const before=pcm(vowels,1,false,false),after=pcm(vowels,1,false,true);
   const beforeAt=former[0].count,afterAt=later[0].count;
   const zer=new Float32Array(before.length);
   const rms=(a,i)=>d(a,zer,i,Math.round(.003*ZZFX_RATE));
   must(rms(after,afterAt)>rms(before,beforeAt)*1.3,'Voiced join still resets: '+id);
   must(before.at(-1)===0&&after.at(-1)===0,'Non-silent output tail');
   must(later.at(-1).count<former.at(-1).count,'Phrase-final length not modified');
   flowMetrics.push([id,rms(after,afterAt)/rms(before,beforeAt)]);
  }
  const flowDemos=[];
  if(audioFiles)for(const [id,n,axis] of [['zia',14,'softAir'],['points1',5,'flowLink'],['smiley',9,'flowLink']]){
   voice.value=id;preset();speed.value=100;
   $('softAir').checked=$('flowLink').checked=false;
   for(const flag of [false,true]){
    $(axis).checked=flag;
    flowDemos.push(btoa(await signature(render(phraseExamples[n-1][1].split(' '),'ziaVoices',true))));
   }
  }
  must(variants.every((v,i)=>variants.slice(i+1).every(u=>v.some((x,j)=>x!==u[j]))),'Variantes identiques à hauteur égale');
  const wave=ziaExcitationTable();must(wave.length===129&&wave[0]===wave.at(-1)&&Math.max(...wave)>.8,'Table ZzFX non valable');
  return {checks:5*4*36,phraseRenders:phraseExamples.length*5,phonesCovered:found.size,noise,samples,rNoise,rDemos,sDemos,radioRatio,flowDemos,flowMetrics};
 },!!samplesDir);
 if(samplesDir)results.samples.forEach((s,i)=>writeFileSync(join(samplesDir,i+'.wav'),Buffer.from(s,'base64')));
 if(samplesDir)results.rDemos.forEach((s,i)=>writeFileSync(join(samplesDir,'r'+i+'.wav'),Buffer.from(s,'base64')));
 if(samplesDir)results.sDemos.forEach((s,i)=>writeFileSync(join(samplesDir,'s'+i+'.wav'),Buffer.from(s,'base64')));
 if(samplesDir)results.flowDemos.forEach((s,i)=>writeFileSync(join(samplesDir,'flow'+i+'.wav'),Buffer.from(s,'base64')));
 delete results.samples;delete results.rDemos;delete results.sDemos;delete results.flowDemos;
 assert.deepEqual(errors,[]);assert.deepEqual(requests,[]);
 console.log(JSON.stringify({...results,samplesDir}));
}finally{await b.close()}
