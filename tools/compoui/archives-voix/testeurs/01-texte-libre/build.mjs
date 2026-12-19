import {readFileSync,writeFileSync} from 'node:fs';
import {stripTypeScriptTypes} from 'node:module';
import {v3} from '../../../candidats-v3.mjs';
import {speech} from '../../../../../src/apps/sound-editor/catalogue/speech.ts';
const native=stripTypeScriptTypes(readFileSync(new URL('../../../../../src/audio/zzfx.ts',import.meta.url),'utf8'),{mode:'strip'}).replace(/^export /gm,'');
const layer=(f,volume,attack,sustain,release,shape,filter,noise=0,offset=0)=>
 [offset,[volume,0,f,attack/1000,sustain/1000,release/1000,shape,1,0,0,0,0,0,noise,0,0,0,1,0,0,filter]];
const voicing=[
 layer(138,.59,3,77,16,2,-440,.025),layer(111,.082,10,39,12,4,-1630,.18,21)
];
const r=[
 layer(133,.54,9,65,26,2,-490,.05),layer(112,.125,12,51,25,4,-780,.26,5)
];
const recipes=Object.fromEntries(speech.map(s=>[s.id.slice(3),{seed:s.seed,layers:s.id==='fr-v'?voicing:s.id==='fr-r'?r:v3[s.id].layers}]));
const page=readFileSync(new URL('./page.html',import.meta.url),'utf8');
const ui=readFileSync(new URL('./ui.js',import.meta.url),'utf8');
writeFileSync(process.argv[2] ?? new URL('./AGI-R-voix-ZzFX-texte-libre.html',import.meta.url),page.replace('<!-- SCRIPT -->',()=>'<script>\n'+native+'\nconst recipes='+JSON.stringify(recipes)+';\n'+ui+'\n</script>'));
console.log('Recettes intégrées :',Object.keys(recipes).length);
