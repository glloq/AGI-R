import {createRequire} from 'node:module';
import assert from 'node:assert/strict';
const root=new URL(process.env.AGI_R_ROOT??'../../../../',import.meta.url);
const {chromium}=createRequire(new URL('package.json',root))('playwright');
const b=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined,args:['--no-sandbox','--mute-audio','--disable-gpu']});
try {
 const page=await b.newPage({offline:true});
 await page.goto(new URL('./AGI-R-voix-ZIA.html',import.meta.url).href);
 const exact=[
  ['Deux et trois.', /^d eu \| e \| t r w a/],
  ['Les hélices.', /^l e z \| e l i s/],
  ['Les hélicoptères.', /^l e z \| e/],
  ['Tes yaourts.', /^t e \| /],
  ['Les yachts.', /^l e \| /],
 ];
 const controls=[
  'Je te parle.', 'Il se pose.', 'Ça, te va ?', 'Ça ne prend pas.', 'Ça te va.', 'On le pose.',
  'Ça se recule.', 'On y va.', 'Vous avez entendu.', 'Ils arrivent.', 'Les heures.',
  'Les héros.', 'Les huit pièces.', 'Les onze étages.', 'Les portes ouvertes.',
  'Les yeux.', 'Notre code AB-09.', 'Deux portes.',
 ];
 const result=await page.evaluate(({exact,controls})=>{
  const tokens=(text,enabled)=>transcribe(text,false,true,true,enabled).tokens;
  const checks=exact.map(([line,expected])=>{
   const before=tokens(line,false).join(' '),after=tokens(line,true).join(' ');
   if(!expected.test(after)||before===after)throw Error(line+' : '+after+' ; attendu '+expected);
   return {line,before,after};
  });
  for(const line of controls)if(tokens(line,false).join(' ')!==tokens(line,true).join(' '))throw Error('Unchanged control differs '+line);
  let count=0;
  for(const id of Object.keys(voices))for(const rate of [100,250,450]){
   voice.value=id; preset();speed.value=rate;
   for(const c of checks){
    const x=render(c.before.split(' '),'ziaVoices',true), y=render(c.after.split(' '),'ziaVoices',true);
    if(!Number.isFinite(x.seconds)||x.seconds<=0||!Number.isFinite(y.seconds)||y.seconds<=0)throw Error('Invalid render '+c.line);
    count++;
   }
  }
  return {checks,controls:controls.length,count};
 },{exact,controls});
 assert.equal(result.count,75);
 await page.locator('#speechBank summary').click();
 await page.locator('#text').fill('Deux et trois.');
 await page.locator('#naturalLinks').check();
 assert.equal(await page.locator('#phones').inputValue(),'d eu | e | t r w a .');
 await page.locator('#speak').click();
 await page.waitForFunction(()=>!document.querySelector('#audio').paused);
 await page.locator('#naturalLinks').uncheck();
 assert.match(await page.locator('#phones').inputValue(),/^d eu z \| e/);
 const at=page.locator('#phones'); await at.evaluate(el=>{el.value='s a .';el.dispatchEvent(new Event('input',{bubbles:true}));});
 await page.locator('#naturalLinks').check();
 assert.equal(await at.inputValue(),'s a .');
 console.log(JSON.stringify(result,null,2));
}finally{await b.close()}
