import {createRequire} from 'node:module';
import assert from 'node:assert/strict';
const root=new URL(process.env.AGI_R_ROOT??'../../../../',import.meta.url);
const {chromium}=createRequire(new URL('package.json',root))('playwright');
const b=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined,args:['--no-sandbox','--mute-audio','--disable-gpu']});
try {
 const page=await b.newPage({offline:true});
 await page.goto(new URL('./AGI-R-voix-ZIA.html',import.meta.url).href);
 const outcome=await page.evaluate(()=>{
  const cases=[
   ['Activation.','a k t i v a s j on .',false],
   ['Attention.','a t an s j on .',false],
   ['Fonction.','f on k s j on .',false],
   ['Transitions.','t r an z i s j on .',false],
   ['Installation.',/s j on \.$/,true],
   ['Éditions.',/s j on \.$/,true],
   ['Solutions.',/s j on \.$/,true],
   ['Question.','k ai s t j on .',false],
   ['Gestion.','zh ai s t j on .',false],
   ['Bastion.','b a s t j on .',false],
   ['Mixtions.','m i k s t j on .',false],
   ['Nous étions.','n ou z | e t j on .',false],
   ['Nous portions.','n ou | p or r t j on .',false],
   ['Deux portions.',/p or r s j on \.$/,true],
  ];
  const compared=[];
  for(const [text,exp,uncertain] of cases){
   const next=transcribe(text),actual=next.tokens.join(' ');
   if((typeof exp==='string'?actual!==exp:!exp.test(actual))||Boolean(next.uncertain.length)!==uncertain)throw Error(text+' : '+actual+' '+next.uncertain);
   compared.push({text,phonemes:actual});
  }
  for(const word of ['statique','stationnaire','test','actionner','tio','constitutionnel','fusion']){
   if(pronounceTion(word,'')!==null)throw Error('Scope grew '+word);
  }
  const lines=[
   'Attention, activation de la station.',
   'La fonction est prête. Une question ?',
   'Transition en cours. Gestion des portes.',
  ];
  let count=0;
  for(const id of Object.keys(voices))for(const rate of [100,250,450]){
   voice.value=id; preset();speed.value=rate;
   for(const text of lines){
    const t=transcribe(text).tokens;
    if(!t.every(p=>gap(p)||Object.hasOwn(recipes,p)))throw Error('Unknown token');
    if(render(t,'ziaVoices',true,null).seconds<=0)throw Error('Invalid render');
    count++;
   }
  }
  return {compared,count};
 });
 assert.equal(outcome.count,45);
 await page.locator('#text').fill('Activation. Une question ?');
 assert.match(await page.locator('#phones').inputValue(),/s j on \. u n \| k ai s t j on/);
 await page.locator('#speak').click();
 await page.waitForFunction(()=>!document.querySelector('#audio').paused);
 console.log(JSON.stringify(outcome,null,2));
}finally{await b.close()}
