import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { speech } from '../../src/apps/sound-editor/catalogue/speech.ts';
import { zzfxSamples, ZZFX_RATE as rate } from '../../src/audio/zzfx.ts';
import { candidates } from './candidats.mjs';

const ms = t => Math.round(rate*t/1000);
function mix(parts) {
  const out = new Float32Array(Math.max(...parts.map(([at,x]) => at+x.length)));
  for (const [at,x] of parts) x.forEach((v,i) => { out[at+i] += v; });
  return out;
}
const rms = x => Math.sqrt(x.reduce((s,v) => s+v*v,0)/x.length);
function match(x) {
  const gain = .09/rms(x);
  const out = x.map(v => v*gain);
  assert(Math.abs(rms(out)-.09)<1e-6 && Math.max(...out.map(Math.abs)) < .98);
  return out;
}
function wave(input) {
  const data = Buffer.alloc(44 + input.length * 2);
  data.write('RIFF', 0); data.writeUInt32LE(data.length - 8, 4); data.write('WAVEfmt ', 8);
  data.writeUInt32LE(16, 16); data.writeUInt16LE(1, 20); data.writeUInt16LE(1, 22);
  data.writeUInt32LE(rate, 24); data.writeUInt32LE(rate * 2, 28); data.writeUInt16LE(2, 32); data.writeUInt16LE(16, 34);
  data.write('data', 36); data.writeUInt32LE(input.length * 2, 40);
  input.forEach((value, index) => {
    if (!Number.isFinite(value) || Math.abs(value) > 1) throw Error('Échantillon invalide.');
    data.writeInt16LE(Math.round(value * 32767), 44 + 2 * index);
  });
  return data;
}

// Hann window, energy fractions below 500 Hz, 500–1500, 1500–3500, above.
function bands(x) {
  const y = x.map((v,i) => v*(.5-.5*Math.cos(2*Math.PI*i/(x.length-1))));
  const sums = [0,0,0,0];
  for (let k=1; k<=x.length/2; k++) {
    const c = 2*Math.cos(2*Math.PI*k/x.length);
    let a=0, b=0;
    for (const v of y) [a,b] = [v+c*a-b,a];
    const hz = k*rate/x.length;
    sums[+(hz>=500) + +(hz>=1500) + +(hz>=3500)] += a*a+b*b-c*a*b;
  }
  return sums.map(v => Math.round(100*v/sums.reduce((a,b)=>a+b)));
}

assert.equal(speech.length,36);
assert.deepEqual(Object.keys(candidates).sort(),speech.map(s=>s.id).sort());
const lab = s => match(zzfxSamples(s.zzfx,s.seed));
const fixed = id => lab(speech.find(s=>s.id===id));
const p = fixed('fr-p'), a = fixed('fr-a');
const table = [];
const rows = speech.map(s => {
  const {layers,note} = candidates[s.id];
  const id = 'v2-'+s.id;
  const vowel = s.subcategory.startsWith('Voyelles');
  const ipa = s.label.split('/')[1];
  assert(layers.every(([,params])=>params.length===21 && params.every(Number.isFinite)));
  const version = match(mix(layers.map(([at,params])=>[ms(at),zzfxSamples(params,s.seed)])));
  const clips = [lab(s),version];
  const overlap = ms(s.subcategory==='Semi-voyelles'?16:4);
  const contexts = clips.map(x=>match(vowel ? mix([[0,p],[p.length-ms(4),x]]) : mix([[0,x],[x.length-overlap,a]])));
  const stats = clips.map(x=>[Math.round(x.length*1000/rate),Math.max(...x.map(Math.abs)).toFixed(2),bands(x).join('/')]);
  table.push([id,ipa,layers.length,...stats[0].map((v,i)=>v+' → '+stats[1][i]),note].join(' | '));
  return {id,label:s.label,family:s.subcategory,context:vowel?'p'+ipa:ipa+'a',note,
    sounds:[...clips,...contexts].map(x=>wave(x).toString('base64'))};
});
// Lab p + Lab a is shared by the two directions.
assert.equal(rows.find(r=>r.id==="v2-fr-p").sounds[2],rows.find(r=>r.id==="v2-fr-a").sounds[2]);
assert.equal(new Set(rows.flatMap(r=>r.sounds)).size,143);
const out = process.argv[2] || 'out-v2';
mkdirSync(out,{recursive:true});
const html = readFileSync(new URL('./planche.html',import.meta.url),'utf8');
writeFileSync(join(out,'AGI-R-36-phonemes-V2.html'),html.replace('/*DATA*/',JSON.stringify(rows)));
writeFileSync(join(out,'V2.md'),`# Parlé · 36 essais hors jeu

Depuis la racine avec Node 24 et Chromium Playwright installé

    node tools/compoui/v2.mjs /tmp/agi-v2
    node tools/compoui/verifier-v2.mjs /tmp/agi-v2

Ouvrir AGI-R-36-phonemes-V2.html localement. Les essais aveugles mélangent les deux versions en contexte. Noter le son entendu avant de révéler. Le mot repère est un indice écrit. Les occlusives se jugent avec /a/. Le /p/ initial ou le /a/ final vient toujours du Lab. Recouvrement de 4 ms, 16 ms pour les glissantes. RMS de chaque extrait à 0,09, sans garantie de sonie égale.

Chaque couche est un rendu ZzFX natif (graine 107), contre un seul pour le témoin. Le coût augmente avec la durée cumulée des couches, aucun chargement en jeu. Hn désigne l’harmonique n de 138 Hz. Les raies peuvent sonner comme des notes séparées. Le bourdon ne reproduit pas les antirésonances nasales. Aucun gain de reconnaissance confirmé pour ces 36 candidats.

Mesures isolées Lab → V2. Énergie en % après fenêtre de Hann, bandes séparées à 500, 1500 et 3500 Hz. Arrondis indépendants. Ces bandes masquent les variations internes et l’ordre des attaques.

ID | API | Couches | ms | Crête | Bandes % | Choix ou limite
---|---|---|---|---|---|---
`+table.join('\n')+'\n');
