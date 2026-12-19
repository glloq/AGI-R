import {readFileSync,writeFileSync} from 'node:fs';
import {stripTypeScriptTypes} from 'node:module';
const root=new URL(process.env.AGI_R_ROOT??'../../../../',import.meta.url);
const {v3}=await import(new URL('tools/compoui/candidats-v3.mjs',root));
const {speech}=await import(new URL('src/apps/sound-editor/catalogue/speech.ts',root));
const native=stripTypeScriptTypes(readFileSync(new URL('src/audio/zzfx.ts',root),'utf8'),{mode:'strip'}).replace(/^export /gm,'');
const layer=(f,volume,attack,sustain,release,shape,filter,noise=0,offset=0)=>
 [offset,[volume,0,f,attack/1000,sustain/1000,release/1000,shape,1,0,0,0,0,0,noise,0,0,0,1,0,0,filter]];
const voicing=[
 layer(138,.59,3,77,16,2,-440,.025),layer(111,.082,10,39,12,4,-1630,.18,21)
];
const r=[
 layer(133,.54,9,65,26,2,-490,.05),layer(112,.125,12,51,25,4,-780,.26,5)
];
const recipes=Object.fromEntries(speech.map(s=>[s.id.slice(3),{seed:s.seed,layers:s.id==='fr-v'?voicing:s.id==='fr-r'?r:v3[s.id].layers}]));
const retouch={
 zh:{seed:recipes.zh.seed,layers:[
  layer(138,.56,3,101,17,2,-465,.026),
  layer(113,.142,8,66,21,4,-1380,.2,15)
 ]},
 oeu:{seed:recipes.oeu.seed,layers:[
  layer(138,.40,8,132,34,2,-700),
  layer(552,.23,9,130,36,0,0),
  layer(1380,.125,12,126,37,0,0)
 ]},
 p:{seed:recipes.p.seed,layers:[
  layer(117,.53,1,4,8,4,-460,.09,2),
  layer(114,.15,1,2,8,4,-890,.13,7)
 ]},
 k:{seed:recipes.k.seed,layers:[
  layer(121,.45,1,7,10,4,-1290,.15,3),
  layer(117,.18,2,7,15,4,940,.12,12)
 ]},
};
const page=readFileSync(new URL('./page.html',import.meta.url),'utf8');
const ui=readFileSync(new URL('./ui.js',import.meta.url),'utf8');
const clarity=readFileSync(new URL('./clarity.js.inc',import.meta.url),'utf8');
const natural=readFileSync(new URL('./natural.js.inc',import.meta.url),'utf8');
const prosody=readFileSync(new URL('./prosody.js.inc',import.meta.url),'utf8');
const pronunciation=readFileSync(new URL('./pronunciation.js.inc',import.meta.url),'utf8');
const readout=readFileSync(new URL('./readout.js.inc',import.meta.url),'utf8');
const vowelFit=readFileSync(new URL('./vowel-fit.js.inc',import.meta.url),'utf8');
const marc=readFileSync(new URL('./marc-fit.js.inc',import.meta.url),'utf8');
const examples=readFileSync(new URL('./examples.js.inc',import.meta.url),'utf8');
const levels=readFileSync(new URL('./level-balance.js.inc',import.meta.url),'utf8');
const variants=readFileSync(new URL('./speech-variants.js.inc',import.meta.url),'utf8');
const source=readFileSync(new URL('./zia-source.js.inc',import.meta.url),'utf8');
writeFileSync(new URL('./AGI-R-voix-ZIA.html',import.meta.url),page.replace('<!-- SCRIPT -->',()=>'<script>\n'+native+'\nconst recipes='+JSON.stringify(recipes)+';\nconst retouch='+JSON.stringify(retouch)+';\n'+clarity+'\n'+natural+'\n'+prosody+'\n'+pronunciation+'\n'+readout+'\n'+vowelFit+'\n'+marc+'\n'+source+'\n'+levels+'\n'+examples+'\n'+variants+'\n'+ui+'\n</script>'));
console.log('Recettes intégrées :',Object.keys(recipes).length);
