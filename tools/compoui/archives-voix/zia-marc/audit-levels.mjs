import {createRequire} from 'node:module';
import {writeFileSync} from 'node:fs';
import assert from 'node:assert/strict';
const root=new URL(process.env.AGI_R_ROOT??'../../../../',import.meta.url);
const {chromium}=createRequire(new URL('package.json',root))('playwright');
const b=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined,args:['--no-sandbox','--mute-audio','--disable-gpu']});
try {
 const page=await b.newPage({offline:true});
 await page.goto(new URL('./AGI-R-voix-ZIA.html',import.meta.url).href);
 const data=await page.evaluate(work=>{
  const held=[
   ['La vanne ouvre et le flux repart.','l a | v a n | ou v r | e | l schwa | f l u | r schwa p a r .'],
   ['Tu as vu la lumière ?','t u | a | v u | l a | l u m j ai r ?'],
   ['Une autre panne, encore ?','u n | o t r | p a n , an k or r ?'],
   ['Le niveau du réservoir baisse.','l schwa | n i v o | d u | r e z ai r v w a r | b ai s .'],
   ['Deux boutons, une seule porte.','d eu | b ou t on , u n | s oeu l | p or r t .'],
   ['Un point rouge brille au fond.','un | p w in | r ou zh | b r i j | o | f on .'],
   ['Le cube tombe dans la fente.','l schwa | k u b | t on b | d an | l a | f an t .'],
   ['La clé tourne, le sas s’ouvre.','l a | k l e | t ou r n , l schwa | s a s | s ou v r .'],
  ];
  const q=(a,t)=>{const s=[...a].sort((a,b)=>a-b),i=(s.length-1)*t,j=Math.floor(i);return s[j]+(s[Math.min(j+1,s.length-1)]-s[j])*(i-j);};
  const ms2=n=>Math.round(ZZFX_RATE*n/1000);
  const a=1-Math.exp(-2*Math.PI*180/ZZFX_RATE),b=1-Math.exp(-2*Math.PI*4500/ZZFX_RATE);
  function listen(input,plan,includeConsonants=false){
   let pos=0,lo=0,hi=0;const out=[];
   for(const p of plan){
    const from=Math.min(ms2(16),Math.round(p.count*.27));
    const to=p.count-from;
    let sum=0,n=0;
    for(let i=0;i<p.count;i++){
     const x=input[pos+i];lo+=a*(x-lo);hi+=b*(x-hi);
     if(i>=from&&i<to){sum+=(hi-lo)**2;n++;}
    }
    if(n&&(includeConsonants||vowelCodes.has(p.p)))out.push({p:p.p,db:10*Math.log10(Math.max(1e-14,sum/n)),pos,len:p.count});
    pos+=p.count;
   }
   return out;
  }
  const bank=[...vowelCodes].filter(x=>!['un','aa'].includes(x));
  const table={},validation=[];
  const set=new Set(bank);
  const gains=id=>typeof levelBalance==='undefined'?null:levelBalance[id];
  for(const id of Object.keys(voices)){
   voice.value=id;preset(); speed.value=work.rate;
   const o=features(),v=ziaVariant[id]??null;
   const synth=(t,gain)=>naturalPCM(t,o,true,true,true,true,true,true,v,true,true,true,true,true,1,gain);
   const get=(phrase,gain,noVowels=false)=>{
    const t=metropolitanTokens(phrase.split(' ')),plan=spokenPlan(t,o,true,true);
    const y=synth(t,gain);return {y,stats:listen(y,plan,noVowels)};
   };
   const rows={};
   if(work.fit){
    const tr=[...phraseExamples.map(x=>x[1]),...bank.flatMap(p=>['p '+p+' t','l '+p+' r','v '+p+' n','ch '+p+' k'])];
    for(const p of tr)for(const x of get(p,null).stats)if(set.has(x.p))(rows[x.p]??=[]).push(x.db);
    const med=Object.fromEntries(bank.map(p=>[p,q(rows[p],.5)]));
    const center=q(Object.values(med),.5);
    table[id]=Object.fromEntries(bank.map(p=>{
     const db=Math.max(-3.2,Math.min(2.6,.59*(center-med[p])));
     return [p,Math.round(1000*10**(db/20))/1000];
    }));
   }else{
    for(const [name,p] of held){
     const before=get(p,null,true),after=get(p,gains(id),true);
     const vowel=b=>b.stats.filter(x=>set.has(x.p)).map(x=>x.db);
     const spread=b=>q(vowel(b),.9)-q(vowel(b),.1);
     if(before.y.length!==after.y.length)throw Error('Timing changed '+id+' '+name);
     for(const x of before.stats)if(!vowelCodes.has(x.p))for(let i=x.pos;i<x.pos+x.len;i++)if(before.y[i]!==after.y[i])throw Error('Non-vocalic signal changed '+id+' '+name);
     validation.push({id,name,before:spread(before),after:spread(after)});

    }
   }
  }
  return {table,validation};
 },{fit:!!process.env.ZIA_FIT_WRITE,rate:process.env.ZIA_AUDIT_RATE||100});
 if(process.env.ZIA_FIT_WRITE){
  writeFileSync(process.env.ZIA_FIT_WRITE,'const levelBalance=Object.freeze('+JSON.stringify(data.table,null,2)+');\n');
  console.log(data.table);
 }else{
  const {validation}=data;
  const median=a=>[...a].sort((a,b)=>a-b)[Math.floor(a.length/2)];
  const result={total:validation.length,improved:validation.filter(r=>r.after<r.before).length,before:median(validation.map(r=>r.before)),after:median(validation.map(r=>r.after)),perVoice:{}};
  for(const id of new Set(validation.map(r=>r.id))){
   const rows=validation.filter(r=>r.id===id);result.perVoice[id]=[median(rows.map(r=>r.before)),median(rows.map(r=>r.after))];
  }
  const output=process.env.ZIA_LEVEL_AUDIO;
  if(output){
   const samples=await page.evaluate(async()=>{
    const lines=[['zia','l a | v a n | ou v r | e | l schwa | f l u | r schwa p a r .'],['zia','t u | a | v u | l a | l u m j ai r ?'],['ronds','l a | k l e | t ou r n , l schwa | s a s | s ou v r .']];
    const all=[];
    for(const [id,p] of lines){
     voice.value=id;preset();speed.value=100; $('softBed').checked=true;
     for(const yes of [false,true]){
      $('balancedLevels').checked=yes;
      const x=new Uint8Array(await render(p.split(' '),'ziaVoices',true).blob.arrayBuffer());
      let s='';for(let i=0;i<x.length;i+=16000)s+=String.fromCharCode(...x.slice(i,i+16000));all.push(btoa(s));
     }
    }
    return all;
   });
   samples.forEach((s,i)=>writeFileSync(output+i+'.wav',Buffer.from(s,'base64')));
  }
  console.log(JSON.stringify(result,null,2));
  assert.equal(result.total,40);
  assert.ok(result.improved>=25&&result.after<result.before*.95,'Insufficient independent gains');
  for(const [id,[a,b]] of Object.entries(result.perVoice))assert.ok(b<=a*1.03,'Median level balance degraded '+id);
 }
}finally{await b.close()}
