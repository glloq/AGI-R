#!/usr/bin/env node
// Extracts the Neural Boot V77 engine from its validated reference page (lot NB,
// docs/neural-boot-v77-integration.md § 3): public/demos/AGI-R_NeuralBoot_V77_runtime.html stays
// the only source of the drawing, animations and sounds; src/loading/neural-boot/engine.js is
// generated from it by a short list of exact, scoped replacements (DOM of a shadow root instead of
// the document, config and hooks as arguments instead of globals, input pause, text of the Zindustries
// panel (transmissions, answer 392), returned handle).
// tests/neural-boot.test.ts regenerates it and fails if the committed file differs.
//
//   node tools/neural-boot-extract.mjs          writes src/loading/neural-boot/engine.js
//   node tools/neural-boot-extract.mjs --check  exits 1 if the committed file is out of date
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

export const SOURCE = 'public/demos/AGI-R_NeuralBoot_V77_runtime.html';
export const TARGET = 'src/loading/neural-boot/engine.js';

/** Replaces `from` exactly once in `text` (the reference changed if it is missing or repeated). */
function once(text, from, to, what) {
  const count = text.split(from).length - 1;
  if (count !== 1) throw new Error(`${what} : ${count} occurrence(s) de « ${from.slice(0, 60)} » dans la référence V77.`);
  return text.replace(from, () => to);
}

const literal = text => '`' + text.replace(/\\/g, '\\\\').replace(/`/g, '\\`').replace(/\$\{/g, '\\${') + '`';

export function extract(html) {
  const css = /<style>([\s\S]*?)<\/style>/.exec(html)?.[1];
  const markup = /<body>([\s\S]*?)<script>/.exec(html)?.[1];
  const script = /<script>'use strict';\n\(\(\)=>\{\n([\s\S]*?)\n\}\)\(\);<\/script>/.exec(html)?.[1];
  if (!css || !markup || !script) throw new Error('Référence V77 illisible (style, corps ou script).');

  // Styles: the page's `html, body` rules go to the wrapper that stands for the body in the shadow root.
  let style = once(css, 'html,body{', '.nb-body{', 'styles de la page');
  style = once(style, 'body{display:flex;flex-direction:column;height:100dvh}', '.nb-body{display:flex;flex-direction:column;height:100%}', 'hauteur de la page');
  style = style.replace(/body\.binary/g, '.nb-body.binary');
  if (/(^|[},\s])(html|body)[\s,{.]/.test(style)) throw new Error('Une règle globale html/body reste dans les styles extraits.');
  // What the game shows over the mini-world (the home screen when a save exists): a slot over the view.
  style += 'slot[name=over]{position:absolute;inset:0;z-index:9;display:block;pointer-events:none}::slotted(*){pointer-events:auto}';

  let code = script;
  const replace = (from, to, what) => { code = once(code, from, to, what); };
  replace('const $=id=>document.getElementById(id)', 'const $=id=>root.getElementById(id),body=root.querySelector(\'.nb-body\')', 'éléments');
  replace("if(!ctx){status.textContent='Canvas 2D indisponible';return}", 'if(!ctx)return null;', 'Canvas 2D');
  replace('window.NeuralBootConfig||{}', 'options||{}', 'configuration');
  code = code.replace(/document\.body\./g, 'body.');
  replace("document.querySelectorAll('.hostRow')", "root.querySelectorAll('.hostRow')", 'lignes de l’hôte');
  replace("document.querySelectorAll('.key[data-code]')", "root.querySelectorAll('.key[data-code]')", 'touches');
  replace("document.querySelector('.loaderPanel')", "root.querySelector('.loaderPanel')", 'journal');
  replace('window.getSelection()', '(root.getSelection?root.getSelection():window.getSelection())', 'sélection');
  replace("window.dispatchEvent(new CustomEvent('agi-neural-transfer',{detail:{mode}}))", 'if(!disposed)hooks.onTransfer?.(mode)', 'transfert');
  replace("const unlocked=()=>phase==='fly';", "let inputPaused=false;const unlocked=()=>phase==='fly'&&!inputPaused;", 'pause des entrées');
  replace('if(frameCount===1)firstMs=performance.now()-start;', 'if(frameCount===1){firstMs=performance.now()-start;hooks.onFirstFrame?.()}', 'première image');
  replace('window.NeuralBoot={', 'const api={setInputPaused(value){if(disposed)return;inputPaused=!!value;clearInputs();drag=null;},setLoreText(value){if(disposed)return;loreText.textContent=String(value??\'\');},', 'poignée');
  const global = /window\.NeuralBoot|document\.getElementById|document\.body|document\.querySelector/.exec(code);
  if (global) throw new Error(`Un accès global au document reste dans le moteur extrait : ${code.slice(global.index - 20, global.index + 80)}`);

  return `// Généré par tools/neural-boot-extract.mjs depuis ${SOURCE} : ne pas modifier à la main.
// Moteur du Neural Boot V77 (dessin, animations, sons, régulation 12/10/8 i/s) tel que validé ;
// seuls son DOM (une racine fantôme), sa configuration et ses signaux sont passés en arguments.
/* eslint-disable */
export const NEURAL_BOOT_CSS = ${literal(style)};
export const NEURAL_BOOT_MARKUP = ${literal(`<div class="nb-body">${markup}<slot name="over"></slot></div>`)};
export function startNeuralBoot(root, options, hooks) {
${code}
return api;
}
`;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const generated = extract(readFileSync(SOURCE, 'utf8'));
  if (process.argv.includes('--check')) {
    if (readFileSync(TARGET, 'utf8') !== generated) {
      console.error(`${TARGET} ne correspond plus à ${SOURCE} : relancer node tools/neural-boot-extract.mjs.`);
      process.exit(1);
    }
  } else writeFileSync(TARGET, generated);
}
