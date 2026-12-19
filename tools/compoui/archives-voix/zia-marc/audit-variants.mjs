import {createRequire} from 'node:module';
import assert from 'node:assert/strict';
const root=new URL(process.env.AGI_R_ROOT??'../../../../',import.meta.url);
const {chromium}=createRequire(new URL('package.json',root))('playwright');
const b=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined,args:['--no-sandbox','--mute-audio','--disable-gpu']});
try {
 const page=await b.newPage({offline:true});
 await page.goto(new URL('./AGI-R-voix-ZIA.html',import.meta.url).href);
 assert.match(await page.locator('#speechSlots').textContent(),/46 \/ 64/);
 await page.locator('#speechBank summary').click();await page.getByRole('button',{name:'Variante : AN · « Ça dépend »',exact:true}).click();
 await page.waitForFunction(()=>!document.querySelector('#audio').paused);
 for(const label of ['Syllabe · variante : V · « On va vite »','Variante : J · « Le jeu démarre »','Fou (F) : V · « On va vite »','Chou (CH) : J · « Le jeu démarre »']){
  const src=await page.locator('#audio').getAttribute('src');
  await page.getByRole('button',{name:label,exact:true}).click();
  await page.waitForFunction(old=>{const a=document.querySelector('#audio');return a.src!==old&&!a.paused;},src);
 }
 const results=await page.evaluate(()=>{
  const must=(condition,msg)=>{if(!condition)throw Error(msg);};
  const base=Object.keys(recipes);
  const create=n=>base.slice(0,n).map((key,i)=>({id:'ct-'+i,base:key,context:'avant-occlusive',tailNas:.95,f2:1}));
  must(registerSpeechVariants(base,create(28)).size===64,'Capacity too small');
  for(const rows of [[{id:'xx',base:'f',context:'avant-voyelle',tailNas:1,f2:1,fricAir:.8}],[{id:'xx',base:'p',context:'avant-voyelle',tailNas:1,f2:1,stopVoice:1.3}],create(29),[...create(2),create(2)[0]],[{id:'xx',base:'unknown',context:'fin-groupe',tailNas:1,f2:1}],[{id:'xx',base:'r',context:'fin-groupe',tailNas:1,f2:1,rBreath:.68}],[{id:'xx',base:'eu',context:'avant-occlusive',tailNas:1,f1:.3,f2:1}]]){
   let caught=false;try{registerSpeechVariants(base,rows);}catch{caught=true;}
   must(caught,'Invalid registration accepted');
  }
  let count=0;
  for(const id of Object.keys(voices))for(const rate of [100,250]){
   voice.value=id; preset();speed.value=rate;
   const o=features(),v=ziaVariant[id]??null;
   const through=(code,bank)=>naturalPCM(metropolitanTokens(code.split(' ')),o,true,true,true,true,true,true,v,true,true,true,true,true,1,levelBalance[id],null,bank);
   for(const c of firstContextCandidates){
    const bank=registerSpeechVariants(base,[c]),x=through(c.phones,null),y=through(c.phones,bank);
    must(x.length===y.length&&x.some((z,i)=>z!==y[i]),'Nasal candidate had no safe impact '+c.id);
    // Where rules do not match, waveforms remain byte-for-byte identical.
    const noon='l schwa | p '+c.base+' s | a .';
    const a=through(noon,null), b=through(noon,bank);
    must(a.every((z,i)=>z===b[i]),'Rule escaped its context '+c.id);
    count++;
   }
  }
  return {canonical:base.length,candidates:firstContextCandidates.length,pairedTests:count};
 });
 console.log(JSON.stringify(results));
}finally{await b.close()}
