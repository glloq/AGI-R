// Range les réglages ZzFX retenus pour la voix (dernier testeur 09-debit-rapide) dans
// src/content/voix/phonemes-fr.json, pour une future voix des IA (ZIA et les autres).
// Usage (Node 22.6+ ou 24) : node --experimental-strip-types tools/compoui/exporter-voix.mjs [--check]
import { readFileSync, writeFileSync } from 'node:fs';
import { v3 } from './candidats-v3.mjs';
import { speech } from '../../src/apps/sound-editor/catalogue/speech.ts';

const root = new URL('../../', import.meta.url);
const tester = new URL('tools/compoui/archives-voix/testeurs/09-debit-rapide/', root);
const out = new URL('src/content/voix/phonemes-fr.json', root);

// Le build du testeur définit `voicing`, `r` et `retouch` : on les relit tels quels.
const build = readFileSync(new URL('build.mjs', tester), 'utf8');
const pick = name => build.slice(build.indexOf(`const ${name}=`), build.indexOf(';\n', build.indexOf(`const ${name}=`)) + 1);
const layer = (f, volume, attack, sustain, release, shape, filter, noise = 0, offset = 0) =>
  [offset, [volume, 0, f, attack / 1000, sustain / 1000, release / 1000, shape, 1, 0, 0, 0, 0, 0, noise, 0, 0, 0, 1, 0, 0, filter]];
const recipes = Object.fromEntries(speech.map(s => [s.id.slice(3), { seed: s.seed, layers: v3[s.id].layers }]));
const { voicing, r, retouch } = new Function('layer', 'recipes', `${pick('voicing')}${pick('r')}${pick('retouch')}return {voicing,r,retouch};`)(layer, recipes);
recipes.v.layers = voicing;
recipes.r.layers = r;

const ui = readFileSync(new URL('ui.js', tester), 'utf8');
const voices = new Function(`${ui.slice(ui.indexOf('const voices='), ui.indexOf('};', ui.indexOf('const voices=')) + 2)}return voices;`)();

const round = x => Math.round(x * 1e6) / 1e6;
const phonemes = speech.map(s => {
  const id = s.id.slice(3);
  const final = retouch[id] ?? recipes[id];
  return {
    id, ipa: s.label.split('/')[1], example: s.label.split('· ').slice(1).join('· '), family: s.subcategory,
    seed: final.seed, layers: final.layers.map(([at, params]) => [round(at), params.map(round)]),
  };
});
// Une ligne par phonème et par voix : lisible et facile à comparer d’une version à l’autre.
const lines = list => list.map(item => '  ' + JSON.stringify(item)).join(',\n');
const data = `{
 "source": "COMPOUI, testeur 09-debit-rapide (2026-12-18)",
 "phonemes": [
${lines(phonemes)}
 ],
 "voices": {
${Object.entries(voices).map(([id, voice]) => `  ${JSON.stringify(id)}: ${JSON.stringify(voice)}`).join(',\n')}
 }
}
`;
if (process.argv.includes('--check')) {
  if (readFileSync(out, 'utf8') !== data) { console.error('phonemes-fr.json n’est plus à jour : relancer sans --check.'); process.exit(1); }
  console.log('phonemes-fr.json à jour.');
} else {
  writeFileSync(out, data);
  console.log(`${phonemes.length} phonèmes, ${Object.keys(voices).length} voix → ${out.pathname}`);
}
