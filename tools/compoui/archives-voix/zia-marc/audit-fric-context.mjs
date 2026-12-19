import {createRequire} from 'node:module';
import assert from 'node:assert/strict';
const root=new URL(process.env.AGI_R_ROOT??'../../../../',import.meta.url);
const {chromium}=createRequire(new URL('package.json',root))('playwright');
const b=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined,args:['--no-sandbox','--mute-audio','--disable-gpu']});
try {
 const page=await b.newPage({offline:true});
 await page.goto(new URL('./AGI-R-voix-ZIA.html',import.meta.url).href);
 const cases=[
  ['vous/fou','@ ou .','v','f'],['vie/fie','@ i .','v','f'],['vent/faon','@ an .','v','f'],
  ['Où vas-tu ?','ou | @ a | t u ?','v','f'],['On va vite','on | @ a | v i t .','v','f'],
  ['Le vent se lève','l schwa | @ an | s schwa | l ai v .','v','f'],
  ['joue/chou','@ ou .','zh','ch'],['j’ai/chez','@ e .','zh','ch'],['gens/champ','@ an .','zh','ch'],
  ['Le jeu démarre','l schwa | @ eu | d e m a r .','zh','ch'],['Place le jeton','p l a s | l schwa | @ schwa t on .','zh','ch'],
  ['La joue est rouge','l a | @ ou | ai | r ou zh .','zh','ch'],
 ];
 const out=await page.evaluate(cases=>{
  const variants=[.7,.8,.9],result=[];
  let exact=0;
  const rms=(a,l,h)=>Math.sqrt(a.subarray(l,h).reduce((s,x)=>s+x*x,0)/Math.max(1,h-l));
  const dist=(a,b,l,h)=>Math.sqrt(a.subarray(l,h).reduce((s,x,i)=>s+(x-b[l+i])**2,0)/Math.max(1,h-l));
  for(const id of Object.keys(voices))for(const rate of [100,250,450]){
   voice.value=id; preset();speed.value=rate;
   const opts=features(),v=ziaVariant[id]??null;
   const synth=(seq,grain,bank)=>naturalPCM(seq,{...opts,grain},true,true,true,true,true,true,v,true,true,true,true,true,1,levelBalance[id],null,bank);
   for(const [text,code,phone,other] of cases){
    const seq=code.replace('@',phone).split(' '),control=code.replace('@',other).split(' '),slot=code.split(' ').indexOf('@');
    // Count only non-boundary tokens before the selected position.
    const realIndex=seq.slice(0,slot).filter(t=>t!=='|').length;
    const plan=spokenPlan(seq,opts,true,true),seg=plan[realIndex];
    if(seg.p!==phone)throw Error('Incorrect segment '+text);
    const start=plan.slice(0,realIndex).reduce((n,t)=>n+t.count,0),n=seg.count;
    const dry=synth(seq,0,null),wet=synth(seq,1,null),sourde=synth(control,1,null);
    const source=rms(dry,start+Math.floor(n*.35),start+Math.floor(n*.65));
    if(!source)throw Error('Missing voiced carrier');
    for(const fricAir of variants){
     const bank=registerSpeechVariants(Object.keys(recipes),[{id:phone+'-air',base:phone,context:'avant-voyelle',tailNas:1,f2:1,fricAir}]);
     const y=synth(seq,1,bank),dry2=synth(seq,0,bank);
     // A sentence may contain a second voiced fricative. Only exact-check a whole
     // unvoiced control if none of its remaining segments matches the rule.
     if(!spokenPlan(control,opts,true,true).some(it=>bank.pick(it))){
      const z=synth(control,1,bank);
      if(sourde.some((x,i)=>x!==z[i]))throw Error('Voiceless control changed');
      exact++;
     }
     if(y.length!==wet.length||dry.some((x,i)=>x!==dry2[i]))throw Error('Timing or voiced carrier changed');
     const delta=(l,h)=>dist(y,dry,start+Math.floor(n*l),start+Math.floor(n*h))/dist(wet,dry,start+Math.floor(n*l),start+Math.floor(n*h));
     result.push({text,phone,id,rate,fricAir,centre:delta(.35,.65),attack:delta(.06,.17),exit:delta(.83,.94)});
    }
   }
   for(const p of ['v','zh']){
    const bank=registerSpeechVariants(Object.keys(recipes),[{id:p+'-air',base:p,context:'avant-voyelle',tailNas:1,f2:1,fricAir:.7}]);
    for(const seq of [['a',p,'.'],['a',p,'r','i','.'],['f','ou','|','ch','ou','.']]){
     const x=synth(seq,1,null),y=synth(seq,1,bank);
     if(x.some((s,i)=>s!==y[i]))throw Error('Nonmatching context changed');
     exact++;
    }
   }
  }
  return {result,exact};
 },cases);
 assert.equal(out.result.length,540);
 const med=a=>[...a].sort((a,b)=>a-b)[Math.floor(a.length/2)];
 const summary=[];
 for(const phone of ['v','zh'])for(const fricAir of [.7,.8,.9]){
  const a=out.result.filter(r=>r.phone===phone&&r.fricAir===fricAir);
  summary.push({phone,fricAir,count:a.length,medianDb:+(20*Math.log10(med(a.map(r=>r.centre)))).toFixed(2),
   minAttack:+Math.min(...a.map(r=>r.attack)).toFixed(3),minExit:+Math.min(...a.map(r=>r.exit)).toFixed(3)});
 }
 console.log(JSON.stringify({summary,exactControls:out.exact,rows:process.env.AGI_R_AUDIT_FULL?out.result:undefined},null,2));
}finally{await b.close()}
