import {createRequire} from 'node:module';
import {writeFileSync} from 'node:fs';
import assert from 'node:assert/strict';
const root=new URL(process.env.AGI_R_ROOT??'../../../../',import.meta.url);
const {chromium}=createRequire(new URL('package.json',root))('playwright');
const b=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined,args:['--no-sandbox','--mute-audio','--disable-gpu']});
try {
 const page=await b.newPage({offline:true});
 await page.goto(new URL('./AGI-R-voix-ZIA.html',import.meta.url).href);
 assert.equal(await page.locator('#electronicMix').isDisabled(),true);
 await page.locator('#electronic').check();
 assert.equal(await page.locator('#pitch').getAttribute('max'),'112');
 await page.locator('#pitch').fill('100');
 assert.match(await page.locator('#pitchValue').textContent(),/765 Hz/);
 await page.locator('[data-voice="ronds"]').click();
 assert.equal(await page.locator('#electronic').isChecked(),false);
 await page.locator('[data-voice="zia"]').click();
 assert.equal(await page.locator('#electronic').isChecked(),true);
 assert.equal(await page.locator('#pitch').inputValue(),'100');
 const results=await page.evaluate(async output=>{
  const must=(condition,msg)=>{if(!condition)throw Error(msg);};
  const b64=async blob=>{let s='';const x=new Uint8Array(await blob.arrayBuffer());for(let i=0;i<x.length;i+=16000)s+=String.fromCharCode(...x.slice(i,i+16000));return btoa(s);};
  voice.value='zia';preset();speed.value=100;
  const settings={...features(),rate:1,f:5,melody:0};
  const args=[true,true,true,true,true,true,null,true,true,true,true,true,1,null];
  const old=naturalPCM(['a'],settings,...args);
  const strong=naturalPCM(['a'],settings,...args,{enabled:true,mix:.35});
  const fric=['s','ch','f','t','k','p'];
  const x=naturalPCM(fric,settings,...args), y=naturalPCM(fric,settings,...args,{enabled:true,mix:.35});
  must(x.every((v,i)=>v===y[i]),'Unvoiced source changed');
  const pitch=(sig,want)=>{
   // Estimate the period with normalized autocorrelation around the expected peak.
   const n=Math.floor(ZZFX_RATE*.08),at=Math.floor(ZZFX_RATE*.025);
   let best=0,top=-1;
   for(let lag=Math.round(ZZFX_RATE/(want*1.15));lag<=Math.round(ZZFX_RATE/(want*.85));lag++){
    let xy=0,x2=0,y2=0;for(let i=at;i<at+n;i++){const a=sig[i],b=sig[i+lag];xy+=a*b;x2+=a*a;y2+=b*b;}
    const r=xy/Math.sqrt(x2*y2);if(r>top){top=r;best=lag;}
   }
   return ZZFX_RATE/best;
  };
  const oldHz=pitch(old,305),newHz=pitch(strong,765);
  must(Math.abs(oldHz-305)<12&&Math.abs(newHz-765)<30,'Expected high pitch was not rendered');
  for(const id of Object.keys(voices)){
   voice.value=id; preset();electro.checked=true;pitchRange();
   for(const at of [0,70,100,112])for(const rate of [100,250,500]){
    pitchControl.value=at;speed.value=rate;
    const tokens=phraseExamples[4][1].split(' ');
    const a=render(tokens,'ziaVoices',true);electro.checked=false;
    const old=render(tokens,'ziaVoices',true);electro.checked=true;
    must(a.seconds===old.seconds&&a.blob.size===old.blob.size,'Pitch altered duration');
   }
  }
  const clips=[];
  if(output){
   voice.value='zia';preset();speed.value=100;
   for(const no of [5,7]){
    const tokens=phraseExamples[no-1][1].split(' ');
    for(const [on,position] of [[false,100],[true,100],[true,75]]){
     electro.checked=on;pitchRange();pitchControl.value=position;
     clips.push(await b64(render(tokens,'ziaVoices',true).blob));
    }
   }
  }
  return {oldHz,newHz,clips};
 },!!process.env.ZIA_ELECTRO_PREFIX);
 if(process.env.ZIA_ELECTRO_PREFIX)results.clips.forEach((s,i)=>writeFileSync(process.env.ZIA_ELECTRO_PREFIX+i+'.wav',Buffer.from(s,'base64')));
 delete results.clips;
 console.log(JSON.stringify(results));
}finally{await b.close()}
