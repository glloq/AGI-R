import {createRequire} from 'node:module';
import assert from 'node:assert/strict';
const root=new URL(process.env.AGI_R_ROOT??'../../../../',import.meta.url);
const {chromium}=createRequire(new URL('package.json',root))('playwright');
const b=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined,args:['--no-sandbox','--mute-audio','--disable-gpu']});
try {
 const page=await b.newPage({offline:true});
 await page.goto(new URL('./AGI-R-voix-ZIA.html',import.meta.url).href);
 const cases=[
  ['ara','a r a .',true],['bruit','b r hui i .',false],['porte','p or r t .',false],
  ['arrière','a r j ai r .',false],['pour','p ou r .',false],['Là, recule','l a , r schwa k u l .',false],
  ['L’alarme arrivera','l a l a r m | a r i v r a .',true],
  ['Répare un sas','r e p a r | in | s a s .',true],
  ['Il faudra vérifier','i l | f o d r a | v e r i f j e .',true],
  ['Le robot apparaît','l schwa | r o b o | a p a r ai .',true],
  ['Ferme la porte','f ai r m | l a | p or r t .',false],
  ['Une erreur','u n | e r oeu r .',true],
 ];
 const out=await page.evaluate(cases=>{
  const variants=[.52,.68,.82];
  const result=[];
  const rms=(a,b,l,h)=>Math.sqrt(a.subarray(l,h).reduce((s,x,i)=>s+(x-b[l+i])**2,0)/Math.max(1,h-l));
  const banks=variants.map(rBreath=>registerSpeechVariants(Object.keys(recipes),[
   {id:'r-entre-voyelles',base:'r',context:'entre-voyelles',tailNas:1,f2:1,rBreath},
  ]));
  for(const id of Object.keys(voices))for(const rate of [100,250]){
   voice.value=id; preset();speed.value=rate;
   const o=features(),v=ziaVariant[id]??null;
   const synth=(seq,grain,bank)=>naturalPCM(seq,{...o,grain},true,true,true,true,true,true,v,true,true,true,true,true,1,levelBalance[id],null,bank);
   for(const [text,code,test] of cases){
    const seq=metropolitanTokens(code.split(' ')),items=spokenPlan(seq,o,true,true);
    const original=synth(seq,1,null),source=synth(seq,0,null);
    for(const [index,bank] of banks.entries()){
     const y=synth(seq,1,bank);
     if(original.length!==y.length)throw Error('Duration changed');
     if(!test){
      if(original.some((z,i)=>z!==y[i]))throw Error('Non-intervocalic control changed: '+text);
      continue;
     }
     if(synth(seq,0,bank).some((z,i)=>z!==source[i]))throw Error('Voiced source changed');
     let offset=0, matched=0;
     for(const it of items){
      if(bank.pick(it)){
       matched++;
       const diff=(low,high)=>{
        const l=offset+Math.floor(it.count*low),h=offset+Math.floor(it.count*high);
        return rms(y,source,l,h)/rms(original,source,l,h);
       };
       result.push({text,id,rate,value:variants[index],centre:diff(.35,.65),attack:diff(.03,.13),exit:diff(.87,.97)});
      }
      offset+=it.count;
     }
     if(matched!==(text==='Le robot apparaît'?2:1))throw Error('Expected single target in '+text+'; actual '+matched);
    }
   }
  }
  return result;
 },cases);
 assert.equal(out.length,210);
 const median=x=>[...x].sort((a,b)=>a-b)[Math.floor(x.length/2)];
 const summary=[.52,.68,.82].map(value=>{
  const a=out.filter(x=>x.value===value);
  return {value,n:a.length,medianDb:+(20*Math.log10(median(a.map(r=>r.centre)))).toFixed(2),
   lessThanMinus2dB:a.filter(r=>r.centre<10**(-2/20)).length,
   minAttack:+Math.min(...a.map(r=>r.attack)).toFixed(3),
   minExit:+Math.min(...a.map(r=>r.exit)).toFixed(3)};
 });
 console.log(JSON.stringify({summary,controls:180,rows:process.env.AGI_R_AUDIT_FULL?out:undefined},null,2));
}finally{await b.close()}
