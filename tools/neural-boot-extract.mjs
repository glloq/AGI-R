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
export const IGNITION = 'src/loading/neural-boot/ignition-audio.js';

/** Replaces `from` exactly once in `text` (the reference changed if it is missing or repeated). */
function once(text, from, to, what) {
  const count = text.split(from).length - 1;
  if (count !== 1) throw new Error(`${what} : ${count} occurrence(s) de « ${from.slice(0, 60)} » dans la référence V77.`);
  return text.replace(from, () => to);
}

const literal = text => '`' + text.replace(/\\/g, '\\\\').replace(/`/g, '\\`').replace(/\$\{/g, '\\${') + '`';

export function extract(html, ignition = readFileSync(IGNITION, 'utf8')) {
  // Inline the one source of the V8 synth into the generated engine. No runtime import,
  // duplicated production implementation or dependency on the game audio player.
  const ignitionCode = ignition.replace(/^export (?=(?:const|function)\b)/gm, '');
  if (/^\s*(?:import|export)\b|\bimport\(/m.test(ignitionCode)) throw new Error('Le synthétiseur V8 doit rester autonome.');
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
  style += 'slot[name=over]{position:absolute;inset:0;z-index:9;display:block;pointer-events:none}::slotted(*){pointer-events:auto}#audioSkip{position:absolute;top:39px;right:8px;z-index:6;pointer-events:auto;font:600 11px monospace;padding:5px 8px;opacity:.85}#audioSkip[hidden]{display:none}';
  const bootMarkup = once(markup, '<button id="audioUnlock" type="button" hidden>Activer le son</button>', '<button id="audioUnlock" type="button" hidden>Démarrer avec le son</button><button id="audioSkip" type="button" hidden>Sans son</button>', 'démarrage audio');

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
  // Production V8 ignition, without modifying either historical V77 reference HTML.
  replace("lightSeconds:1.8", "lightSeconds:ignitionFlashTime+.78", "durée de charge");
  replace("const lightClickTime=()=>lightSeconds-lightBootFade;", "const lightClickTime=()=>ignitionFlashTime;", "horloge flash");
  replace("return lerp(.48,1,1-(1-u)**3);", "return lerp(.48,1,1-(1-u)**3)*(.72+.28*ignitionPulse(t));", "pulsations arêtes");
  replace("return lerp(2.3,22,u*u);", "return lerp(2.3,22,u*u)*(.74+.26*ignitionPulse(t));", "épaisseur arêtes");
  replace("power=(.04+.38*u*u)*fade", "power=(.04+.38*u*u)*fade*(.75+.25*ignitionPulse(t))", "pulsations sol");
  replace("let audio=null,dingPlayed=false,dingPending=false,lightClickTriggered=false,lightClickPlayed=false,switchBuffer=null;\nfunction prepareSwitch(){if(!audio||switchBuffer)return;\nif(!switchBuffer){const rate=audio.sampleRate,n=Math.ceil(rate*.024);switchBuffer=audio.createBuffer(1,n,rate);const data=switchBuffer.getChannelData(0);let seed=93217,previous=0;\nfor(let i=0;i<n;i++){const t=i/rate;seed=(Math.imul(seed,1664525)+1013904223)>>>0;const noise=seed/2147483648-1;const transient=noise-previous*.8;previous=noise;const a=Math.exp(-t*750),u=t-.0035,b=u>=0?Math.exp(-u*1100):0;data[i]=.38*a*transient+.14*b*transient+.18*a*Math.sin(2*Math.PI*2850*t)+.07*b*Math.sin(2*Math.PI*4200*u);}}}\n function playSwitch(){if(!audio||audio.state!=='running')return false;prepareSwitch();\nconst source=audio.createBufferSource();source.buffer=switchBuffer;source.connect(audio.destination);source.onended=()=>source.disconnect();source.start();return true;\n}\nfunction triggerLightSwitch(t){if(lightClickTriggered||t<lightClickTime())return;lightClickTriggered=true;if(t-lightClickTime()<.15)lightClickPlayed=playSwitch();}\n", "let audio=null,dingPlayed=false,dingPending=false,lightClickTriggered=false,lightClickPlayed=false,ignitionBuffer=null;\nlet ignitionSource=null,ignitionJob=null,ignitionTimer=0,ignitionOffsetSeconds=null,audioRelease=null,audioGain=null,stopVolume=null;\nfunction stopIgnition(){if(!ignitionSource)return;const source=ignitionSource;ignitionSource=null;source.onended=null;try{source.stop()}catch(e){}source.disconnect();}\nfunction cancelIgnitionJob(){if(ignitionTimer)clearTimeout(ignitionTimer);ignitionTimer=0;ignitionJob=null;}\nfunction prepareIgnition(){\n if(disposed||!audio||ignitionBuffer||ignitionJob)return;\n const cached=cachedIgnition(audio);if(cached){ignitionBuffer=cached;tryIgnition();return;}\n const ac=audio,buffer=ac.createBuffer(1,Math.ceil(ignitionDuration*ignitionRate),ignitionRate);\n const job={iterator:fillIgnition(buffer.getChannelData(0))};ignitionJob=job;\n function chunk(){ignitionTimer=0;if(disposed||ignitionJob!==job)return;\n  try{if(!job.iterator.next().done){ignitionTimer=setTimeout(chunk,0);return;}\n  ignitionJob=null;ignitionBuffer=buffer;rememberIgnition(ac,buffer);tryIgnition();}\n  catch(e){cancelIgnitionJob();}\n }\n ignitionTimer=setTimeout(chunk,0);\n}\nfunction tryIgnition(){\n if(disposed||phase!=='fly'||document.hidden||!audio||audio.state!=='running'||!audioGain||!ignitionBuffer||ignitionSource)return;\n const offset=ignitionOffset((performance.now()-start)/1000);if(offset===undefined)return;\n const source=audio.createBufferSource();source.buffer=ignitionBuffer;source.connect(audioGain);\n ignitionSource=source;source.onended=()=>{source.disconnect();if(ignitionSource===source)ignitionSource=null;playDing();};\n try{source.start(audio.currentTime,offset);ignitionOffsetSeconds=offset;lightClickPlayed=true;}\n catch(e){stopIgnition();}\n}\nfunction triggerLightSwitch(t){if(!lightClickTriggered&&t>=lightClickTime())lightClickTriggered=true;if(dingPending&&t>=ignitionDuration)playDing();}\n", "remplacement clic");
  replace("source.buffer=dingBuffer;source.connect(audio.destination);", "source.buffer=dingBuffer;source.connect(audioGain);", "volume commun");
  replace("if(phase==='done'||!dingPending||dingPlayed||!audio||audio.state!=='running')return;", "if(disposed||document.hidden||phase==='done'||!dingPending||dingPlayed||!audio||audio.state!=='running'||(performance.now()-start)/1000<ignitionDuration)return;", "ding après allumage");
  replace("function syncAudioState(){if(!audio)return;audioUnlock.hidden=audio.state==='running'||audio.state==='closed';if(audio.state==='running'){cacheAudioBuffer();prepareSwitch();playDing();}}", "function syncAudioState(){if(disposed||!audio)return;audioUnlock.hidden=audio.state==='running'||audio.state==='closed';try{if(audio.state==='running'){cacheAudioBuffer();prepareIgnition();tryIgnition();playDing();}else stopIgnition();}catch(e){/* audio optional */}}", "synchronisation audio");
  replace("function unlockSound(event){if(disposed)return false; try{const AC=window.AudioContext||window.webkitAudioContext;if(!AC){audioUnlock.hidden=true;return false;}if(!audio){audio=new AC();audio.onstatechange=syncAudioState;prepareSwitch();cacheAudioBuffer();}syncAudioState();if(audio.state==='running')return true;if(!resumeJob||(event?.isTrusted&&!event.repeat)||navigator.userActivation?.isActive){const job=audio.resume();resumeJob=job;job.then(syncAudioState,()=>{}).finally(()=>{if(resumeJob===job)resumeJob=null;});}return true;}catch(e){return false;}}", "function unlockSound(event){if(disposed)return false;try{\n if(!audio){\n  const lease=hooks.acquireAudio?.();if(!lease){audioUnlock.hidden=true;return false;}\n  audio=lease.context;audioRelease=lease.release;audioGain=audio.createGain();audioGain.gain.value=hooks.volume?.()??1;audioGain.connect(audio.destination);\n  stopVolume=hooks.onVolume?.(value=>{if(audio&&audioGain)audioGain.gain.setTargetAtTime(value,audio.currentTime,.03);});\n  audio.addEventListener('statechange',syncAudioState);prepareIgnition();cacheAudioBuffer();\n }\n syncAudioState();if(audio.state==='running')return true;\n if(!resumeJob||(event?.isTrusted&&!event.repeat)||navigator.userActivation?.isActive){const job=audio.resume();resumeJob=job;job.then(syncAudioState,()=>{}).finally(()=>{if(resumeJob===job)resumeJob=null;});}return true;\n }catch(e){return false;}}", "contexte partagé");
  replace("stopDing();dingJob=null;dingClip=dingBuffer=switchBuffer=null;if(audio){const ac=audio;audio=null;ac.onstatechange=null;ac.close().catch(()=>{});}", "stopDing();stopIgnition();cancelIgnitionJob();dingJob=null;dingClip=dingBuffer=ignitionBuffer=null;stopVolume?.();stopVolume=null;if(audio){audio.removeEventListener('statechange',syncAudioState);audio=null;}audioGain?.disconnect();audioGain=null;audioRelease?.();audioRelease=null;", "libération audio");
  replace("switchPrepared:!!switchBuffer", "switchPrepared:!!ignitionBuffer,ignitionPrepared:!!ignitionBuffer,ignitionStarted:lightClickPlayed,ignitionOffset:ignitionOffsetSeconds,ignitionFlashTime,ignitionPcmBytes:ignitionBuffer?ignitionBuffer.length*4:0", "diagnostics");
  replace("stopDing();stopFrameLoop();mode=kind;", "stopDing();stopIgnition();ignitionOffsetSeconds=null;stopFrameLoop();mode=kind;", "reset audio");
  replace("draw(0);updateInterface(0);scheduleFrame()}", "draw(0);updateInterface(0);scheduleFrame();if(audio)syncAudioState()}", "lecture après reset");
  replace("if(document.hidden){stopFrameLoop()}else if(phase!=='done'&&!raf){last=prevRender=performance.now();frameGapMean=0;scheduleFrame()}", "if(document.hidden){stopFrameLoop();stopIgnition();stopDing()}else if(phase!=='done'&&!raf){last=prevRender=performance.now();frameGapMean=0;scheduleFrame();syncAudioState()}", "onglet masqué");
  replace("loading=!ready&&cubeStyle!=='color'", "loading=(!ready||elapsed<lightClickTime())&&cubeStyle!=='color'", "cube noir jusqu’au flash");
  replace("lightPower=lit.power,edgePulse=!ready&&cubeStyle!=='color'?bootEdgePulse(t):1,edgeWidth=!ready&&cubeStyle!=='color'?bootEdgeWidth(t):1.25", "lightPower=lit.power,charging=(!ready||t<lightClickTime())&&cubeStyle!=='color',edgePulse=charging?bootEdgePulse(t):1,edgeWidth=charging?bootEdgeWidth(t):1.25", "pulsations même si ready");
  replace("canvas.dataset.edgePulse=(!ready&&cubeStyle!=='color'?edgePulse:1)", "canvas.dataset.edgePulse=(charging?edgePulse:1)", "diagnostic pulsations");
  replace("canvas.dataset.edgeWidth=(!ready&&cubeStyle!=='color'?edgeWidth:1.25)", "canvas.dataset.edgeWidth=(charging?edgeWidth:1.25)", "diagnostic épaisseur");
  replace("canvas.dataset.cubeAppearance=(!ready&&cubeStyle!=='color')||cubeStyle==='blackAlways'", "canvas.dataset.cubeAppearance=charging||cubeStyle==='blackAlways'", "diagnostic charge");
  replace("prepareCubeFaces(cube,!binary&&(ready||cubeStyle==='color')&&cubeStyle!=='blackAlways');", "prepareCubeFaces(cube,!binary&&!charging&&(ready||cubeStyle==='color')&&cubeStyle!=='blackAlways');", "couleur après flash");
  replace("if(!ready&&cubeStyle!=='color'&&t<lightClickTime()+.16)drawBootFloorPreview(t);", "if(cubeStyle!=='color'&&t<lightClickTime()+.16)drawBootFloorPreview(t);", "précharge du sol");
  replace("let ignitionSource=null,ignitionJob=null,ignitionTimer=0,ignitionOffsetSeconds=null,audioRelease=null,audioGain=null,stopVolume=null;", "let ignitionSource=null,ignitionJob=null,ignitionTimer=0,ignitionOffsetSeconds=null,audioRelease=null,audioGain=null,stopVolume=null;\n// The visual ignition clock starts only when sound is actually playable, or silence is chosen.\nlet introStarted=false,introSilent=false,introFallback=0,bootMountedAt=0;\nfunction clearIntroFallback(){if(introFallback)clearTimeout(introFallback);introFallback=0;}\nfunction updateAudioControls(){const waiting=!introStarted;audioUnlock.textContent=waiting?'Démarrer avec le son':'Activer le son';audioUnlock.hidden=waiting?false:!audio||audio.state==='running'||audio.state==='closed';audioSkip.hidden=!waiting;}\nfunction beginIntro(silent){if(disposed||introStarted)return;introStarted=true;introSilent=silent;clearIntroFallback();start=performance.now();last=start;elapsed=0;canvas.dataset.ignitionState=silent?'silent':'playing';updateAudioControls();}\nfunction requestIntroFallback(){if(introStarted||introFallback)return;introFallback=setTimeout(()=>{introFallback=0;if(!introStarted&&(!audio||audio.state!=='running'||!ignitionJob))beginIntro(true);},1200);}", "horloge de charge indépendante");
  replace("catch(e){cancelIgnitionJob();}", "catch(e){cancelIgnitionJob();beginIntro(true);}", "échec génération non bloquant");
  replace("if(disposed||phase!=='fly'||document.hidden||!audio||audio.state!=='running'||!audioGain||!ignitionBuffer||ignitionSource)return;", "if(disposed||phase!=='fly'||document.hidden||!audio||audio.state!=='running'||!audioGain||!ignitionBuffer||ignitionSource||introSilent)return;", "pas de lecture après choix silencieux");
  replace("const offset=ignitionOffset((performance.now()-start)/1000);if(offset===undefined)return;", "const offset=introStarted?ignitionOffset((performance.now()-start)/1000):0;if(offset===undefined)return;", "lecture complète au premier geste");
  replace("try{source.start(audio.currentTime,offset);ignitionOffsetSeconds=offset;lightClickPlayed=true;}\n catch(e){stopIgnition();}", "try{source.start(audio.currentTime,offset);ignitionOffsetSeconds=offset;lightClickPlayed=true;beginIntro(false);}\n catch(e){stopIgnition();beginIntro(true);}", "démarrage audio et visuel ensemble");
  replace("if(!lightClickTriggered&&t>=lightClickTime())lightClickTriggered=true;", "if(!lightClickTriggered&&introStarted&&t>=lightClickTime()){lightClickTriggered=true;canvas.dataset.ignitionState='flashed';}", "diagnostic flash");
  replace("if(disposed||document.hidden||phase==='done'||!dingPending||dingPlayed||!audio||audio.state!=='running'||(performance.now()-start)/1000<ignitionDuration)return;", "if(disposed||!introStarted||document.hidden||phase==='done'||!dingPending||dingPlayed||!audio||audio.state!=='running'||(performance.now()-start)/1000<ignitionDuration)return;", "ding après séquence");
  replace("function syncAudioState(){if(disposed||!audio)return;audioUnlock.hidden=audio.state==='running'||audio.state==='closed';try{if(audio.state==='running'){cacheAudioBuffer();prepareIgnition();tryIgnition();playDing();}else stopIgnition();}catch(e){/* audio optional */}}", "function syncAudioState(){if(disposed)return;if(!audio){updateAudioControls();return;}try{if(audio.state==='running'){cacheAudioBuffer();prepareIgnition();tryIgnition();playDing();}else{stopIgnition();if(audio.state==='closed')beginIntro(true);}}catch(e){beginIntro(true);}updateAudioControls();}", "attente autorisation navigateur");
  replace("function unlockSound(event){if(disposed)return false;try{\n if(!audio){", "function unlockSound(event){if(disposed)return false;if(event?.composedPath?.().includes(audioSkip))return false;if(event?.isTrusted)requestIntroFallback();try{\n if(!audio){", "premier geste et échappatoire");
  replace("const lease=hooks.acquireAudio?.();if(!lease){audioUnlock.hidden=true;return false;}", "const lease=hooks.acquireAudio?.();if(!lease){beginIntro(true);return false;}", "fallback sans Web Audio");
  replace("audio.addEventListener('statechange',syncAudioState);prepareIgnition();cacheAudioBuffer();", "audio.addEventListener('statechange',syncAudioState);if((hooks.volume?.()??1)===0)beginIntro(true);prepareIgnition();cacheAudioBuffer();", "respect volume nul");
  replace(" }catch(e){return false;}}\n function prepareStartupAudio(){if(disposed)return false; prepareDing();unlockSound();}", " }catch(e){beginIntro(true);return false;}}\n function prepareStartupAudio(){if(disposed)return false;prepareDing();unlockSound();}", "fallback erreur Web Audio");
  replace("const audioUnlock=$('audioUnlock');", "const audioUnlock=$('audioUnlock'),audioSkip=$('audioSkip');", "commandes audio");
  replace("listen(audioUnlock,'click',e=>{unlockSound(e);canvas.focus({preventScroll:true});});", "listen(audioUnlock,'click',e=>{unlockSound(e);canvas.focus({preventScroll:true});});\n listen(audioSkip,'click',()=>{beginIntro(true);canvas.focus({preventScroll:true});});", "démarrage silencieux explicite");
  replace("stopDing();stopIgnition();cancelIgnitionJob();dingJob=null;", "stopDing();stopIgnition();clearIntroFallback();cancelIgnitionJob();dingJob=null;", "annulation attente");
  replace("const gap=now-last,dt=Math.min(.25,gap/1000);last=now;prevRender=Math.max(prevRender+interval,now-interval*.5);const t=(now-start)/1000,b=performance.now();", "const gap=Math.max(0,now-last),t=introStarted?Math.max(0,(now-start)/1000):0,dt=Math.min(.25,gap/1000,t);last=now;prevRender=Math.max(prevRender+interval,now-interval*.5);const b=performance.now();", "horloge visuelle attend le son");
  replace("firstMs=performance.now()-start;hooks.onFirstFrame?.()", "firstMs=performance.now()-bootMountedAt;hooks.onFirstFrame?.()", "mesure indépendante première image");
  replace("stopDing();stopIgnition();ignitionOffsetSeconds=null;stopFrameLoop();mode=kind;", "stopDing();stopIgnition();clearIntroFallback();introStarted=introSilent=false;ignitionOffsetSeconds=null;canvas.dataset.ignitionState='waiting';stopFrameLoop();mode=kind;", "réarmement de la charge");
  replace("start=last=performance.now();prevRender=start;", "bootMountedAt=start=last=performance.now();prevRender=start;", "temps montage");
  replace("draw(0);updateInterface(0);scheduleFrame();if(audio)syncAudioState()", "draw(0);updateInterface(0);updateAudioControls();scheduleFrame();if(audio){if((hooks.volume?.()??1)===0)beginIntro(true);syncAudioState()}", "commandes au reset");
  replace("ignitionStarted:lightClickPlayed,ignitionOffset:ignitionOffsetSeconds", "ignitionStarted:lightClickPlayed,introStarted,introSilent,ignitionOffset:ignitionOffsetSeconds", "diagnostic attente");
  const global = /window\.NeuralBoot|document\.getElementById|document\.body|document\.querySelector/.exec(code);
  if (global) throw new Error(`Un accès global au document reste dans le moteur extrait : ${code.slice(global.index - 20, global.index + 80)}`);

  return `// Généré par tools/neural-boot-extract.mjs depuis ${SOURCE} : ne pas modifier à la main.
// Moteur du Neural Boot V77 (dessin, animations, sons, régulation 12/10/8 i/s) tel que validé ;
// seuls son DOM (une racine fantôme), sa configuration et ses signaux sont passés en arguments.
/* eslint-disable */
${ignitionCode}
const ignitionRate = sampleRate, ignitionFlashTime = flashTime, ignitionDuration = duration;
export const NEURAL_BOOT_CSS = ${literal(style)};
export const NEURAL_BOOT_MARKUP = ${literal(`<div class="nb-body">${bootMarkup}<slot name="over"></slot></div>`)};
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
