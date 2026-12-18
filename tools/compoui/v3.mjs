import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { speech } from '../../src/apps/sound-editor/catalogue/speech.ts';
import { zzfxSamples, ZZFX_RATE as rate } from '../../src/audio/zzfx.ts';
import { candidates } from './candidats.mjs';
import { changes, v3 } from './candidats-v3.mjs';
import { ms, mix, match, wave } from './signal.mjs';

function render({layers},seed) {
  return match(mix(layers.map(([at,params])=>{
    assert(params.length===21 && params.every(Number.isFinite));
    return [ms(at),zzfxSamples(params,seed)];
  })));
}
function power(x,hz) {
  let a=0,b=0;
  const c=2*Math.cos(2*Math.PI*hz/rate);
  for(let i=0;i<x.length;i++){
    const v=x[i]*(.5-.5*Math.cos(2*Math.PI*i/(x.length-1)));
    [a,b]=[v+c*a-b,a];
  }
  return a*a+b*b-c*a*b;
}
function measure(x,recipe,stop) {
  if(stop){
    const pre=recipe.layers[0][0];
    const burst=x.slice(ms(pre),ms(pre+9));
    let sum=0,weighted=0;
    for(let hz=100;hz<rate/2;hz+=100){
      const p=power(burst,hz);
      weighted+=p*hz;
      sum+=p;
    }
    return pre+' ms + '+Math.round(weighted/sum)+' Hz';
  }
  const mid=x.slice(ms(40),ms(130));
  const bins=Array.from({length:22},(_,i)=>power(mid,(i+1)*(138-17.5*.085)));
  const sum=bins.reduce((a,b)=>a+b);
  const peak=(lo,hi)=>{
    const p=Math.max(...bins.slice(lo-1,hi));
    return 'H'+(bins.indexOf(p)+1)+' '+(100*p/sum).toFixed(1)+' %';
  };
  return peak(2,5)+' / '+peak(6,22);
}
const fixed=id=>render(candidates['fr-'+id],107);
const encode=x=>wave(x).toString('base64');
const table=[];
const rows=Object.entries(changes).map(([id,recipe])=>{
  const s=speech.find(s=>s.id===id);
  const stop=s.subcategory==='Consonnes';
  const ipa=s.label.split('/')[1];
  const pair=[candidates[id],recipe];
  const clips=pair.map(r=>render(r,s.seed));
  if(!stop) assert.equal(clips[0].length,clips[1].length);
  const contexts=(stop?['a','i','ou']:['p']).map(key=>{
    const ref=fixed(key);
    const sounds=clips.map(x=>{
      const [first,last]=stop?[x,ref]:[ref,x];
      return encode(match(mix([[0,first],[first.length-ms(4),last]])));
    });
    return {name:stop?ipa+(key==='ou'?'u':key):'p'+ipa,sounds};
  });
  const stat=fn=>clips.map((x,i)=>fn(x,pair[i])).join(' → ');
  table.push([id,ipa,stat((x,r)=>r.layers.length),stat(x=>Math.round(1000*x.length/rate)),
    stat(x=>Math.max(...x.map(Math.abs)).toFixed(2)),stat((x,r)=>measure(x,r,stop)),recipe.note].join(' | '));
  return {id,label:s.label,note:recipe.note,sounds:clips.map(encode),contexts};
});
assert.equal(Object.keys(v3).length,36);
assert.equal(rows.length,12);
const all=rows.flatMap(r=>[...r.sounds,...r.contexts.flatMap(c=>c.sounds)]);
// V2 /pa/ occurs only in the stop group. V2 /pi/ and /pu/ occur twice.
assert.equal(new Set(all).size,70);
const out=process.argv[2] || 'out-v3';
mkdirSync(out,{recursive:true});
const html=readFileSync(new URL('./planche-v3.html',import.meta.url),'utf8');
writeFileSync(join(out,'AGI-R-12-phonemes-V3.html'),html.replace('/*DATA*/',JSON.stringify(rows)));
writeFileSync(join(out,'V3.md'),`# Parlé · V2 face à V3

    node tools/compoui/v3.mjs /tmp/agi-v3
    node tools/compoui/verifier-v3.mjs /tmp/agi-v3

Node 24 et Chromium Playwright. Ouvrir AGI-R-12-phonemes-V3.html. Le retour global sur V2 ne désigne aucun son. Sélection expérimentale fondée sur le risque de raies isolées, les proximités ou/o et in/un, et les attaques très courtes. Les 24 autres recettes restent celles de V2.

Chaque couche coûte un rendu ZzFX hors jeu. Quatre rendus supplémentaires pour le lot, aucun en jeu. Graine 107, RMS 0,09 par extrait, sans garantie de sonie égale. Même /p/ V2 avant les voyelles et mêmes /a i u/ V2 après les occlusives, recouvrement 4 ms. Pour /pi pu/, écouter quel segment change selon le groupe.

Mesures isolées V2 → V3. Voyelles à 138 Hz avec la même pente. Pics parmi H2–5 et H6–22 en % de la somme des puissances H1–22 sur 40–130 ms, fenêtre de Hann à la fréquence médiane. Une raie moins dominante peut aussi effacer un indice utile. Bourdon V3 commun aux nasales, sans antirésonances. La fusion in/un est fréquente dans certains accents. Occlusives en ms de prévoisement programmé puis centre de gravité spectral sur les 9 premières ms de détente (Hann, pas de 100 Hz). Ces indices ne mesurent pas la reconnaissance. Vérifier à l’oreille le sifflement, la séparation des voyelles et la stabilité des attaques devant les trois voyelles.

ID | API | Couches | ms | Crête | Indices | Choix V3
---|---|---|---|---|---|---
`+table.join('\n')+'\n');
