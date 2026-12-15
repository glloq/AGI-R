// Généré par tools/neural-boot-extract.mjs depuis public/demos/AGI-R_NeuralBoot_V77_runtime.html : ne pas modifier à la main.
// Moteur du Neural Boot V77 (dessin, animations, sons, régulation 12/10/8 i/s) tel que validé ;
// seuls son DOM (une racine fantôme), sa configuration et ses signaux sont passés en arguments.
/* eslint-disable */
// Neural Boot — validated V8 mix (2026-12-15). Independent of DOM and game.
const sampleRate = 16000;
const flashTime = 1.6;
const duration = flashTime + .95 * .6;

// Closed form of the discrete pulse phase, no FFT or integration in the render loop.
function ignitionPulse(t) {
  const i = Math.floor(Math.max(0, Math.min(flashTime, t)) * sampleRate);
  const sum = i * (i + 1) * (2 * i + 1) / 6;
  const phase = 2 * Math.PI * .5 / sampleRate * (3 * (i + 1) + 24 * sum / (sampleRate * flashTime)**2);
  return .2 + .8 * Math.sin(phase)**6;
}
function ignitionOffset(elapsed) {
  return Number.isFinite(elapsed) && elapsed < flashTime ? Math.max(0, elapsed) : undefined;
}
// Yield after 1024 samples; fill directly into AudioBuffer, no second PCM allocation.
function* fillIgnition(data) {
  if (data.length !== Math.ceil(duration * sampleRate)) throw new RangeError('Ignition buffer length');
  const TAU = 2 * Math.PI, clamp = x => Math.max(0, Math.min(1, x));
  const sm = x => { x = clamp(x); return x*x*(3-2*x); };
  let seed=0x5be719, lo=0, mid=0, hi=0, phase=0;
  const attack=.022, decay=.15*.6;
  for(let i=0;i<data.length;i++) {
    const t=i/sampleRate,d=t-flashTime,u=Math.max(0,d),x=clamp(t/flashTime);
    seed^=seed<<13;seed^=seed>>>17;seed^=seed<<5;
    const n=(seed>>>0)/2147483648-1;
    lo+=.045*(n-lo);mid+=.32*(n-mid);hi+=.78*(n-hi);
    const hum=.54*Math.sin(TAU*100*t)+.21*Math.sin(TAU*200*t)+.10*Math.sin(TAU*300*t)+.18*lo;
    const harmon=.36*Math.sin(TAU*400*t)+.22*Math.sin(TAU*600*t)+.13*Math.sin(TAU*900*t)+.09*Math.sin(TAU*1200*t);
    const grit=(mid-lo)*1.3,bright=(hi-mid)*1.65,ripple=.72+.28*Math.cos(TAU*100*t);
    phase+=TAU*(3+24*x*x)*.5/sampleRate;
    const load=(.08+.78*x**1.4)*(1-.43*1.3+.43*1.3*Math.sin(phase)**2);
    const texture=hum+harmon*.5*x+grit*.28*x+2.3*(.27*Math.sin(TAU*60*1.14*t)+.18*Math.sin(TAU*120*1.14*t))*(.2+.8*Math.sin(phase)**6);
    const pre=sm(t/.18)*(1-sm((d+.012)/.035))*load*texture*.64*1.5;
    const flare=sm(d/attack)*Math.exp(-Math.max(0,u-attack)/decay);
    const arc=(grit*.8+bright*.4)*(1+.18*Math.sin(TAU*83*t));
    const electric=(harmon*.85+.17*Math.sin(TAU*1550*t)+.11*Math.sin(TAU*2150*t))*ripple;
    const snap=bright*(.65+.35*Math.cos(TAU*115*t));
    const thud=(.62*Math.sin(TAU*(125*u-35*u*u)*1.03)+.25*Math.sin(TAU*205*1.03*u))*sm(d/.008)*Math.exp(-u/.043);
    const flash=.8*(flare*(.78*arc+1.15*electric+.42*snap)*.95+.6*.3*thud);
    const residual=sm(d/.03)*Math.exp(-u/(.20*.6))*(hum*.38+harmon*.38+grit*.45);
    data[i]=.87*Math.tanh((pre+flash+residual)*1.55)*sm((duration-t)/.10);
    if ((i & 1023) === 1023 && i + 1 < data.length) yield;
  }
}
function renderIgnition() {
  const data = new Float32Array(Math.ceil(duration * sampleRate));
  const iterator = fillIgnition(data);
  while (!iterator.next().done) { /* synchronous reference */ }
  return data;
}
const cache = new WeakMap();
function cachedIgnition(context) { return cache.get(context); }
function rememberIgnition(context, buffer) { cache.set(context, buffer); }

const ignitionRate = sampleRate, ignitionFlashTime = flashTime, ignitionDuration = duration;
export const NEURAL_BOOT_CSS = `*{box-sizing:border-box}.nb-body{margin:0;width:100%;height:100%;overflow:hidden;background:#000;color:#c5d6c3;font:13px system-ui,sans-serif}canvas{width:100%;height:100%;display:block;touch-action:none;outline:none}#status{display:none}#help{left:0;right:0;bottom:8px}.cluster{grid-template-columns:repeat(3,32px);grid-template-rows:repeat(2,32px);gap:5px}.key{display:grid;place-items:center;width:32px;height:32px;border-radius:8px;border:1px solid #6a7c6d;background:rgba(18,25,20,.88);color:#f2f6ef;font:700 16px monospace}.key.pressed{border-color:#000}.loaderPanel{flex-direction:column;gap:0;overflow:hidden}.loaderHead{letter-spacing:.8px}.loaderLog{line-height:1.35}#end[hidden],#hud[hidden],#lore[hidden]{display:none}button,select,input{font:inherit;background:#141e15;color:#d4eccb;border:1px solid #42533d;border-radius:4px;padding:7px;cursor:pointer}button:hover{background:#283b26}input[type=text]{cursor:text}#end{position:absolute;inset:0;display:grid;place-content:center;text-align:center;background:#000;gap:14px;padding:30px;z-index:7}#end h1{font:500 22px monospace;letter-spacing:4px;color:#d7e8d0;margin:0}#end p{color:#8f9b8e;max-width:430px;line-height:1.5;margin:0 0 12px}#end div{display:flex;justify-content:center;gap:8px;flex-wrap:wrap}#hint{display:none}.key.pressed{background:#dfe8db;color:#000}#lore{position:absolute;z-index:5;pointer-events:none}#lore .panel{border-radius:18px;overflow:hidden;background:#f0ffd8;color:#000}#lore .bar{background:#000;color:#fff;text-align:center;letter-spacing:.5px;font:700 19px system-ui,sans-serif;line-height:1.1}#lore .brand-z{color:#f03535;font-weight:900;letter-spacing:-1px;vertical-align:-2px}#lore .body{text-align:center}#lore .body{padding:14px 16px 16px;line-height:1.55;font:12px monospace}#lore strong{display:block;font-size:14px;letter-spacing:.2px;margin-bottom:6px}#lore p{margin:0}#lore .progress{height:6px;border:1px solid #000;margin-top:12px;border-radius:999px;overflow:hidden;background:#dbe9cb}#lorefill{height:100%;width:0;background:#000}#prompt{position:absolute;left:50%;top:56%;z-index:5;pointer-events:none}#prompt .panel{background:rgba(240,255,216,.42)}#prompt .body{text-align:center;flex-direction:column}.promptKey{display:grid;place-items:center;width:24px;height:20px;border-radius:4px;border:1px solid #fff;background:#000;color:#fff;font:900 13px monospace}@media (max-width:860px){.loaderPanel{width:min(210px,48vw)}}@media (max-width:600px){#help{height:88px}.cluster{left:8px;bottom:2px;grid-template-columns:repeat(3,28px);grid-template-rows:repeat(2,28px)}.key{width:28px;height:28px;font-size:14px}#camCtrl{right:6px;bottom:0;gap:8px;padding:6px 8px}.loaderPanel{top:66px;left:4px;width:min(180px,52vw)}#prompt{width:88px}#prompt .body{font-size:9px}.promptKey{width:22px;height:18px;font-size:12px}}.nb-body{display:flex;flex-direction:column;height:100%}#gameViewport{position:relative;flex:1 1 0;min-height:0;min-width:0;overflow:hidden;isolation:isolate;background:#000}#scene{position:absolute;inset:0;width:100%;height:100%}#hud{position:absolute;inset:0;padding:0;display:block;pointer-events:none}#hud[hidden]{display:none}.loaderPanel{position:absolute;display:block;border-radius:6px;pointer-events:auto;background:#080b09;box-shadow:none;border:1px solid #48524b;user-select:text;-webkit-user-select:text}.loaderHead{font:700 11px/15px system-ui,sans-serif;padding:3px 6px;text-align:left;background:#fff;color:#000}.loaderLog{font:10px/13px monospace;white-space:pre;display:block;height:45px;min-height:45px;max-height:45px;padding:3px 6px;margin:0;overflow-x:auto;overflow-y:hidden;scrollbar-width:none;user-select:text;-webkit-user-select:text;cursor:text;color:#c5d6c3;outline:none}#help{position:absolute;inset:0;pointer-events:none;height:auto;margin:0;padding:0;color:#e8f4e3}.cluster{position:absolute;left:18px;bottom:12px;width:220px;height:166px;display:block;margin:0;touch-action:none;user-select:none;pointer-events:none}.directionArrows{position:absolute;inset:0;width:100%;height:100%;filter:drop-shadow(0 1px 2px #000);pointer-events:none}.cluster .key{position:absolute;width:48px;height:48px;min-width:48px;min-height:48px;padding:0;display:grid;place-items:center;pointer-events:auto;touch-action:none;user-select:none;background:#151b17e8;color:#fff;border:1px solid #839582;border-radius:8px;font:800 21px monospace;box-shadow:0 2px 3px #0006;cursor:pointer}.cluster .key[data-code=KeyW]{left:86px;top:28px}.cluster .key[data-code=KeyA]{left:34px;top:78px}.cluster .key[data-code=KeyS]{left:86px;top:78px}.cluster .key[data-code=KeyD]{left:138px;top:78px}.cluster .key.pressed{background:#f3ffe9;color:#000;border-color:#fff}#camCtrl{position:absolute;right:20px;bottom:24px;padding:0;display:flex;gap:9px;align-items:center;pointer-events:none;filter:drop-shadow(0 1px 2px #000)}#camCtrl svg{width:38px;height:48px}#camCtrl .cameraMotion{width:78px;height:48px}#camCtrl .fingerSymbol{display:none}.nb-body.binary #help{color:#111}.nb-body.binary .directionArrows,.nb-body.binary #camCtrl{filter:none}.nb-body.binary .cluster .key{border-color:#000}.nb-body.binary .cluster .key.pressed{background:#fff}#prompt .panel{color:#fff;text-shadow:0 1px 3px #000,0 0 3px #000}#prompt .body{line-height:1;font-size:10px}#prompt .promptKey{font-weight:900}@media (pointer:coarse){#camCtrl .fingerSymbol{display:block}#camCtrl .mouseSymbol{display:none}}@media (max-width:600px){#camCtrl{right:12px;bottom:18px;gap:4px}#camCtrl svg{width:30px;height:38px}#camCtrl .cameraMotion{width:62px;height:38px}.cluster{left:10px;bottom:8px;transform:scale(.92);transform-origin:bottom left}.loaderPanel{top:4px;left:4px;width:min(225px,calc(100% - 8px))}}@media (max-height:400px){.cluster{transform:scale(.85);transform-origin:bottom left;bottom:4px}#camCtrl{bottom:8px}}.loaderPanel.is-ready .loaderHead{background:#83e348;color:#000}#prompt{--key-size:30px;max-width:none;transform:translate(-50%,-50%)}#prompt .panel{backdrop-filter:none}#prompt .body{align-items:center;justify-items:center;white-space:nowrap}#prompt .promptKey{width:var(--key-size);height:var(--key-size);border-radius:5px}@media (max-width:600px){#prompt .body{grid-template-columns:minmax(74px,1fr) var(--key-size) minmax(74px,1fr);font-size:10px;padding:2px 3px;gap:3px;grid-template-rows:16px}}#lore .bar{display:flex;justify-content:space-between}#lore .brand-z{font-size:34px}#lorebar{white-space:nowrap;flex:0 0 auto}#hostStatus{display:grid;text-align:left;font:700 11px/1.3 monospace;letter-spacing:.3px;color:#8d9d84}.hostRow{display:flex;align-items:center;min-height:15px}.hostLabel{color:#ffd84a}.hostRow[data-state="active"] .hostLabel{color:#ffe35c}.hostRow[data-state="ok"] .hostLabel{color:#8cff63}.hostMark{text-align:right;font-size:12px;font-weight:900;color:#6d786a}.hostRow[data-state="ok"] .hostMark{color:#76ff47}.hostRow[data-state="active"] .hostMark{color:#ffe35c}.hostRow[data-state="active"] .hostMark::after{content:"...";display:inline-block;width:3ch;text-align:left;overflow:hidden;vertical-align:bottom;animation:hostDots 1.05s steps(3,end) infinite}@keyframes hostDots{0%{clip-path:inset(0 100% 0 0)}100%{clip-path:inset(0 0 0 0)}}#prompt .panel{border-radius:8px}#prompt .body{font:750 13px/1 system-ui,sans-serif;color:#fff;text-shadow:0 1px 2px #000,0 0 3px #000}#prompt .body>div:first-child{justify-self:end;padding-right:2px}#prompt .body>div:last-child{justify-self:start;padding-left:2px}#prompt .promptKey{background:rgba(0,0,0,.72);border:1.5px solid #fff;text-shadow:0 1px 2px #000;box-shadow:none}@media (max-width:600px){#prompt .body{grid-template-columns:minmax(91px,1fr) var(--key-size) minmax(91px,1fr);font-size:11px;gap:5px;grid-template-rows:21px;padding:2px 5px}#hostStatus{font-size:10px;min-width:140px}}#hostStatus .hostRow:first-child:not([data-state="ok"]) .hostLabel{color:#ffe35c}#hostStatus .hostRow:last-child .hostLabel{color:#8cff63}#hostStatus .hostRow[data-state="waiting"] .hostLabel{opacity:.55}#orbForeground{position:absolute;z-index:6;pointer-events:none;touch-action:none;display:block}#orbForeground[hidden]{display:none}#lorebar{margin-left:clamp(3px,1.8vw,22px)}#hostStatus{width:max-content;max-width:100%;justify-items:end}#hostStatus .hostRow{justify-content:flex-end;gap:6px;min-height:15px;white-space:nowrap}#hostStatus .hostMark{min-width:0;width:3ch;text-align:right;flex-shrink:0}#hostStatus .hostRow[data-state="ok"] .hostLabel,#hostStatus .hostRow[data-state="ok"] .hostMark{color:#8cff63}@media (max-width:600px){#lore .bar{padding:7px 9px;gap:5px}#lorebar{margin-left:5px;font-size:clamp(13px,4vw,19px)}#lore .brand-z{font-size:clamp(23px,7vw,34px)}#hostStatus .hostRow{gap:4px}}#prompt{width:var(--key-size)}#prompt .panel{background:transparent!important;border:0;box-shadow:none;overflow:visible}#prompt .body{position:relative;display:grid;grid-template-columns:var(--key-size);grid-template-rows:var(--key-size);padding:0;gap:0;overflow:visible}#prompt .body>div:first-child,#prompt .body>div:last-child{position:absolute;top:50%;transform:translateY(-50%);width:max-content;padding:6px 9px;background:rgba(0,0,0,.40);border:1px solid rgba(255,255,255,.65);line-height:1;white-space:nowrap}#prompt .body>div:first-child{right:calc(100% - 2px);border-right:0;border-radius:8px 0 0 8px}#prompt .body>div:last-child{left:calc(100% - 2px);border-left:0;border-radius:0 8px 8px 0}#prompt .promptKey{grid-area:1/1;font:900 calc(var(--key-size)*.98)/1 monospace;color:#ff3838;z-index:2}@media (max-width:600px){#prompt .body>div:first-child,#prompt .body>div:last-child{padding:5px 7px}}#lore{left:50%;top:clamp(8px,15%,96px);transform:translateX(-50%);width:min(460px,calc(100% - 24px));max-height:calc(100% - clamp(8px,15%,96px) - 8px);overflow:auto}#lore .panel{background:transparent!important;border:1px solid rgba(0,0,0,.9);box-shadow:0 10px 28px rgba(0,0,0,.26),0 0 0 1px rgba(255,255,255,.2)}#lore .bar{background:rgba(0,0,0,.86)!important;padding:8px 12px 9px;align-items:center;gap:10px}#lorebar{margin-left:14px!important;opacity:.92}#lore .body{background:rgba(255,255,255,.82);font-weight:800}#lore p{font-weight:800;opacity:.93}#hostStatus{min-width:148px;gap:2px;margin:0 0 0 auto;opacity:1!important}.hostRow{gap:6px;justify-content:flex-end}.hostLabel{opacity:1!important;text-align:right}.hostMark{min-width:24px;opacity:1!important}.hostRow[data-state="ok"] .hostLabel,.hostRow[data-state="ok"] .hostMark{color:#76ff47}.hostRow[data-state="active"] .hostLabel,.hostRow[data-state="active"] .hostMark{color:#ffe35c}@media (max-width:600px){#lorebar{margin-left:8px!important}#hostStatus{min-width:126px}}@media (max-height:420px){#lore{top:8px;max-height:calc(100% - 16px);width:min(400px,calc(100% - 24px))}#lore .bar{padding:5px 9px}#lore .body{padding:7px 10px}}.loaderPanel{top:auto;left:50%;bottom:12px;transform:translateX(-50%);width:250px;max-width:calc(100% - 24px);z-index:2}@media (max-width:640px){.loaderPanel{top:auto;bottom:174px;width:250px}}@media (max-width:640px) and (max-height:400px){.loaderPanel{bottom:148px}}@media (max-width:680px),(max-height:450px){.loaderPanel{top:6px;left:6px;bottom:auto;transform:none;width:min(250px,calc(100% - 12px))}}.boot-locked .cluster .key{opacity:.48;pointer-events:none}.boot-locked #camCtrl,.boot-locked .directionArrows{opacity:.48}#levelTitle{position:absolute;z-index:5;top:8px;left:50%;transform:translateX(-50%);max-width:calc(100% - 24px);width:max-content;margin:0;padding:5px 12px 6px;border-bottom:2px solid #000;color:#000;font:800 clamp(16px,2.4vw,25px)/1.15 monospace;letter-spacing:.13em;text-align:center;text-transform:uppercase;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;pointer-events:none}#levelTitle[hidden]{display:none}.nb-body.binary #lore{top:clamp(54px,15%,96px);max-height:calc(100% - clamp(54px,15%,96px) - 8px)}@media (max-width:680px){.nb-body.binary .loaderPanel{top:48px}.nb-body.binary #lore{top:132px;max-height:calc(100% - 140px)}}@media (min-width:681px) and (max-height:450px){.nb-body.binary .loaderPanel{top:auto;bottom:8px;left:50%;transform:translateX(-50%)}}#audioUnlock{position:absolute;top:8px;right:8px;z-index:6;pointer-events:auto;font:600 11px monospace;padding:5px 8px;opacity:.85}#audioUnlock[hidden]{display:none}slot[name=over]{position:absolute;inset:0;z-index:9;display:block;pointer-events:none}::slotted(*){pointer-events:auto}#audioSkip{position:absolute;top:39px;right:8px;z-index:6;pointer-events:auto;font:600 11px monospace;padding:5px 8px;opacity:.85}#audioSkip[hidden]{display:none}`;
export const NEURAL_BOOT_MARKUP = `<div class="nb-body">
<main id="gameViewport">
<canvas id="scene" tabindex="0" aria-label="Mini-monde de démarrage AGI-R"></canvas>
<div id="hud"><button id="audioUnlock" type="button" hidden>Démarrer avec le son</button><button id="audioSkip" type="button" hidden>Sans son</button>
<section class="loaderPanel" aria-label="Journal de chargement"><div class="loaderHead">AGI-R --- Chargement</div><pre class="loaderLog" id="loaderLog" tabindex="0" aria-label="Trois dernières lignes du journal"></pre></section>
<div id="status" hidden></div>
<div id="help">
<div class="cluster" role="group" aria-label="Déplacement ZQSD">
<svg class="directionArrows" viewBox="0 0 220 166" aria-hidden="true"><g fill="currentColor"><path d="M102 26V18H94L110 0L126 18H118V26Z"/><path d="M32 94H18V86L0 102L18 118V110H32Z"/><path d="M188 94H202V86L220 102L202 118V110H188Z"/><path d="M102 129V144H94L110 162L126 144H118V129Z"/></g></svg>
<button class="key" data-code="KeyW" aria-label="Avancer" type="button">Z</button><button class="key" data-code="KeyA" aria-label="Gauche" type="button">Q</button><button class="key" data-code="KeyS" aria-label="Reculer" type="button">S</button><button class="key" data-code="KeyD" aria-label="Droite" type="button">D</button>
</div>
<div id="camCtrl" aria-label="Maintenir et glisser pour tourner la caméra" role="img">
<svg class="mouseSymbol" viewBox="0 0 40 48" aria-hidden="true"><g fill="none" stroke="currentColor" stroke-width="2.4" stroke-linejoin="round"><rect x="9" y="4" width="22" height="39" rx="11"/><path d="M20 4V20M9 20H31"/><path d="M20 4Q9 4 9 15V20H20Z" fill="currentColor"/><path d="M5 6L1 10M5 6V12M35 6L39 10M35 6V12"/></g></svg>
<svg class="fingerSymbol" viewBox="0 0 40 48" aria-hidden="true"><g fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M16 25V10Q16 5 20 5Q24 5 24 10V24L28 21Q32 21 32 26L35 25Q39 25 38 31L36 39Q34 45 26 45H21Q15 45 11 39L4 29Q2 25 5 23Q8 21 11 25L16 30"/><path d="M9 9L5 5M31 9L35 5M20 0V2"/></g></svg>
<svg class="cameraMotion" viewBox="0 0 78 48" aria-hidden="true"><g stroke="currentColor" stroke-width="2.5" fill="none" stroke-linecap="round" stroke-linejoin="round"><path d="M8 9H70M8 9L16 3M8 9L16 15M70 9L62 3M70 9L62 15"/><rect x="27" y="23" width="33" height="20" rx="3"/><path d="M27 29L15 23V43L27 37Z"/></g></svg>
</div></div></div>
<h1 id="levelTitle" hidden></h1>
<section id="lore" hidden aria-live="polite"><div class="panel"><div class="bar" ><div id="lorebar"><span class="brand-z">Z</span>industries</div><div id="hostStatus" aria-label="Connexion à l’hôte"><div class="hostRow" data-state="waiting"><span class="hostLabel">Link request</span><span class="hostMark">—</span></div><div class="hostRow" data-state="waiting"><span class="hostLabel">Host ready</span><span class="hostMark">—</span></div></div></div><div class="body"><p id="loretext"></p><div id="loreprogress" class="progress" aria-hidden="true"><div id="lorefill"></div></div></div></div></section>
<canvas id="orbForeground" hidden aria-hidden="true" width="1" height="1"></canvas>
<section id="prompt" hidden aria-live="polite"><div class="panel"><div class="body"><div>Avance avec</div><div class="promptKey">Z</div><div>vers la lumière</div></div></div></section>
<div id="end" hidden aria-hidden="true"></div>
<div id="hint"></div>
</main>
<slot name="over"></slot></div>`;
export function startNeuralBoot(root, options, hooks) {
const $=id=>root.getElementById(id),body=root.querySelector('.nb-body'),canvas=$('scene'),mainCtx=canvas.getContext('2d',{alpha:false}),hud=$('hud'),end=$('end'),status=$('status'),loaderLog=$('loaderLog'),orbForeground=$('orbForeground');
const helpEl=$('help'),hintEl=$('hint');let ctx=mainCtx,foregroundCtx=null;
if(!ctx)return null;
const TAU=Math.PI*2,clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),lerp=(a,b,t)=>a+(b-a)*t,smooth=v=>{v=clamp(v,0,1);return v*v*(3-2*v)};
const supplied=options||{},diagnostics=supplied.diagnostics===true;
const config=Object.freeze({title:String(supplied.title??'Zindustries'),levelTitle:String(supplied.levelTitle??'01 // INITIALISATION'),text:String(supplied.text??'En approchant, vous acceptez les conditions d’utilisation *'),fps:[8,9,10,11,12].includes(Number(supplied.fps))?Number(supplied.fps):'auto',lightSeconds:ignitionFlashTime+.78,lightColor:supplied.lightColor??'Vert',orbColor:supplied.orbColor??'Vert',cubeColor:supplied.cubeColor??null,orbFx:['none','sparks','bubbles','rays','orbit','pulse','pixels','rings','arcs','electric','streaks','fireflies'].includes(supplied.orbFx)?supplied.orbFx:'sparks',cubeRays:supplied.cubeRays===true,dingType:'high',mode:supplied.mode==='over'?'over':'new'});
let authorized=false,transferNotified=false,disposed=false;
const listeners=new AbortController();function listen(target,type,fn,options={}){target.addEventListener(type,fn,{...options,signal:listeners.signal})}
let inputPaused=false;const unlocked=()=>phase==='fly'&&!inputPaused;
const keys=new Set(),touchKeys=new Map(),held=code=>{if(keys.has(code))return true;for(const value of touchKeys.values())if(value===code)return true;return false},controls=new Set(['KeyW','KeyA','KeyS','KeyD','ArrowUp','ArrowDown','ArrowLeft','ArrowRight']);
const spawnZ=-9.0;
const p={x:0,z:spawnZ,vx:0,vz:0},cam={yaw:0,distance:3,pitch:.10};
let W=640,H=360,F=350,start=0,last=0,prevRender=0,raf=0,elapsed=0,ready=false,mode='new',phase='fly',irisStart=0,hit=0,drag=null,frameCount=0,cpuSum=0,cpuPeak=0,measureStart=0,firstMs=0,hasMovedKeys=false;
let sx=0,sy=0,sz=0,cy=1,sn=0,cp=1,sp=0,eyeX=0,eyeY=0,eyeZ=0,binarySince=null,currentTheme;
const cubeVerts=[[-1,-1,-1],[1,-1,-1],[1,1,-1],[-1,1,-1],[-1,-1,1],[1,-1,1],[1,1,1],[-1,1,1]], faces=[[0,3,2,1],[4,5,6,7],[0,4,7,3],[1,2,6,5],[0,1,5,4],[3,7,6,2]];
const cubeBase=cubeVerts.map(v=>[(v[0]-v[2])*.70710678,(v[0]+v[1]+v[2])*.57735027,(v[0]-2*v[1]+v[2])*.40824829]),cubeBuffer=cubeBase.map(v=>[0,1.59+v[1]*.56,0]);let cubeTime=NaN,rotationTime=NaN,rotationCos=1,rotationSin=0;
function cubeRotation(t){if(t!==rotationTime){rotationTime=t;const a=t*.55+Math.PI/6;rotationCos=Math.cos(a);rotationSin=Math.sin(a)}}
const light=[0,10,0],gate=1.18,entry=1.18,captureDuration=.72,irisDuration=.62,speed=2.8,spotVisibleRadius=5.65,spotTransitionRadius=4.35,binaryRadius=spotTransitionRadius,lightBootFade=.78,worldHalf=16,cameraPitch=.10,introCamDuration=2.55,INK='#000';
const themes=[
{name:'Vert', core:'#f4ffe4', outer:'#80ff20', mid:'#55e900', bg:'#aaff55'},
{name:'Bleu', core:'#ecf5ff', outer:'#318cff', mid:'#1979ff', bg:'#69baff'},
{name:'Rouge', core:'#fff2ec', outer:'#ff4934', mid:'#f43625', bg:'#ff7868'},
{name:'Violet', core:'#f8eeff', outer:'#b04bff', mid:'#9c2cff', bg:'#cc8aff'},
{name:'Jaune', core:'#fffde8', outer:'#ffe000', mid:'#ffca00', bg:'#ffe45a'},
{name:'Cyan', core:'#eaffff', outer:'#00f5d9', mid:'#00dfd1', bg:'#5fffe3'}
];
function chooseTheme(list,value){return list.find(t=>t.name.toLowerCase()===String(value).toLowerCase())||list[0]}
function validHex(v){return typeof v==='string'&&/^#[0-9a-f]{6}$/i.test(v)}
const rgbCache=new Map();
function customLight(v){if(!validHex(v))return null;const rgb=rgbHex(v),blend=(other,f)=>'#'+rgb.map((x,i)=>Math.round(lerp(x,other[i],f)).toString(16).padStart(2,'0')).join('');return {name:'Custom',core:blend([255,255,255],.85),outer:v,mid:blend([0,0,0],.18),bg:blend([255,255,255],.30)}}
currentTheme=customLight(config.lightColor)||chooseTheme(themes,config.lightColor);body.style.setProperty('--binary-bg',currentTheme.bg);
const orbThemes=[
{name:'Vert', dark:'#1f8f00', mid:'#57e81c', light:'#d8ff95', glow:[120,255,70]},
{name:'Bleu', dark:'#0a66b3', mid:'#27a0ff', light:'#dcf4ff', glow:[70,185,255]},
{name:'Rouge', dark:'#b32010', mid:'#ff5642', light:'#ffe0d8', glow:[255,105,88]},
{name:'Violet', dark:'#7027b8', mid:'#b15cff', light:'#f0ddff', glow:[184,102,255]},
{name:'Jaune', dark:'#b88600', mid:'#ffd231', light:'#fff7c3', glow:[255,220,90]},
{name:'Cyan', dark:'#008b88', mid:'#34e9df', light:'#dbffff', glow:[64,255,231]}
];
function customOrb(v){if(!validHex(v))return null;const rgb=rgbHex(v),blend=(other,f)=>'#'+rgb.map((x,i)=>Math.round(lerp(x,other[i],f)).toString(16).padStart(2,'0')).join('');return {name:'Custom',dark:blend([0,0,0],.48),mid:v,light:blend([255,255,255],.68),glow:rgb}}
let currentOrbTheme=customOrb(config.orbColor)||chooseTheme(orbThemes,config.orbColor),currentCubeColor=validHex(config.cubeColor)?config.cubeColor:null;
function alphaRgba(src,a){if(Array.isArray(src))return `rgba(${src[0]},${src[1]},${src[2]},${a})`;const m=src.match(/rgba\((\d+),(\d+),(\d+),([^)]+)\)/);return m?`rgba(${m[1]},${m[2]},${m[3]},${a})`:src}
function makeOrbSprite(theme){return sprite([[0,alphaRgba(theme.glow,.66)],[.26,alphaRgba(theme.glow,.28)],[1,alphaRgba(theme.glow,0)]]);}
const orbSprites=[makeOrbSprite(currentOrbTheme)];
function rgbHex(h){let v=rgbCache.get(h);if(v)return v;const n=parseInt(h.slice(1),16);v=[(n>>16)&255,(n>>8)&255,n&255];if(rgbCache.size>=64)rgbCache.clear();rgbCache.set(h,v);return v;}
let capture=null;
function orbPosition(t){if(capture){const u=clamp((t-capture.start)/captureDuration,0,1),f=u*(.68+.32*u);return [lerp(capture.origin[0],0,f),lerp(capture.origin[1],1.59,Math.pow(f,1.15)),lerp(capture.origin[2],0,f)]}return [p.x+Math.sin(t*1.7)*.05+Math.sin(t*.64)*.03,.98+Math.sin(t*2.64)*.08,p.z+Math.sin(t*1.14)*.04]}
const visibleEdge=y=>spotVisibleRadius*Math.max(0,1-y/light[1]),transitionEdge=y=>spotTransitionRadius*Math.max(0,1-y/light[1]),binaryEdge=y=>binaryRadius*Math.max(0,1-y/light[1]);
function illumination(t,position=orbPosition(t)){const [x,y,z]=position,d=Math.hypot(x,z),vis=visibleEdge(y),trans=transitionEdge(y),bin=binaryEdge(y),power=bootLightPower(t);return{d,y,visible:power>0&&d<=vis,transition:power*smooth((vis-d)/(vis-bin)),binary:power>=1&&d<=bin,vis,trans,bin,power}}
let lightSeconds=config.lightSeconds;
const lightClickTime=()=>ignitionFlashTime;
function bootLightPower(t){if(t>=lightSeconds)return 1;const lightBootDelay=lightClickTime();if(t<=lightBootDelay)return 0;const a=clamp((t-lightBootDelay)/lightBootFade,0,1),jitter=(1-a)*(.14*Math.sin((t-lightBootDelay)*28)+.08*Math.sin((t-lightBootDelay)*61));return a>=1?1:clamp(a+jitter,0,.9999)}
function sprite(stops){const a=document.createElement('canvas');a.width=a.height=128;const g=a.getContext('2d'),grad=g.createRadialGradient(64,64,0,64,64,64);for(const [v,c] of stops)grad.addColorStop(v,c);g.fillStyle=grad;g.fillRect(0,0,128,128);return a}
function hull(points){points.sort((a,b)=>a[0]-b[0]||a[1]-b[1]);const cross=(a,b,c)=>(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);const lower=[],upper=[];for(const q of points){while(lower.length>1&&cross(lower[lower.length-2],lower[lower.length-1],q)<=0)lower.pop();lower.push(q)}for(let i=points.length-1;i>=0;i--){const q=points[i];while(upper.length>1&&cross(upper[upper.length-2],upper[upper.length-1],q)<=0)upper.pop();upper.push(q)}lower.pop();upper.pop();return lower.concat(upper)}
const shadowShape=hull(cubeGeometry(0).map(v=>{const k=light[1]/(light[1]-v[1]);return [v[0]*k,v[2]*k]})),shadowPoints=shadowShape.map(()=>[0,.02,0]);
let cameraRevision=0,prevEyeX=Infinity,prevEyeY=0,prevEyeZ=0,prevCY=0,prevCP=0,prevSN=0,prevSP=0,prevW=0,prevH=0;
const profiles=[[640,360,12],[480,270,10],[320,180,8]];
let profile=0,profileMode='auto',loadTier=0,pressure=0,stableFrames=0,lastQualityChange=0,cacheHits=0,cacheMisses=0,fpsMode=config.fps,frameGapMean=0;
const targetFPS=()=>fpsMode==='auto'?profiles[loadTier][2]:fpsMode;
function setFPS(value='auto'){if(disposed||value!=='auto'&&![8,9,10,11,12].includes(Number(value)))return false;fpsMode=value==='auto'?'auto':Number(value);frameGapMean=0;last=prevRender=performance.now();pressure=stableFrames=0;stopFrameLoop();scheduleFrame();return true;}
function quality(n){if(n===profile)return;profile=n;lastQualityChange=performance.now();pressure=stableFrames=0;resizePending=true;}
function observeLoad(gap,cost,now){if((profileMode!=='auto'&&fpsMode!=='auto')||phase!=='fly')return;const target=1000/targetFPS();if(gap>target*1.35||frameGapMean>target*1.22||cost>target*.22){pressure++;stableFrames=0}else{pressure=Math.max(0,pressure-.5);if(gap<=target*1.25&&cost<target*.12)stableFrames+=Math.min(gap,target);else stableFrames=0;}let next=loadTier;if(pressure>=4&&loadTier<2&&now-lastQualityChange>=1500)next++;else if(stableFrames>=6000&&loadTier>0&&now-lastQualityChange>=6000)next--;if(next!==loadTier){loadTier=next;lastQualityChange=now;pressure=stableFrames=0;if(profileMode==='auto')quality(next);}}
let viewportHeight=360;
let resizePending=false;
let frustumH=0,frustumTop=0,frustumBottom=0,frustumHX=0,frustumTY=0,frustumBY=0;
function resize(){resizePending=false;const viewport=$('gameViewport');viewportHeight=viewport.clientHeight;const a=viewport.clientWidth/Math.max(1,viewportHeight);const [mw,mh]=profiles[profile];W=Math.max(1,Math.min(mw,Math.round(mh*a)));H=Math.max(1,Math.min(mh,Math.round(mw/a)));if(canvas.width!==W||canvas.height!==H){canvas.width=W;canvas.height=H;}F=H/(2*Math.tan(.50));frustumH=W*.5/F;frustumTop=H*.57/F;frustumBottom=H*.43/F;frustumHX=Math.hypot(1,frustumH);frustumTY=Math.hypot(1,frustumTop);frustumBY=Math.hypot(1,frustumBottom);}
function path(pts){if(pts.length<2)return false;ctx.beginPath();ctx.moveTo(pts[0][0],pts[0][1]);for(let i=1;i<pts.length;i++)ctx.lineTo(pts[i][0],pts[i][1]);ctx.closePath();return true}
function poly(pts,fill,stroke,w=1){if(!path(pts))return;if(fill){ctx.fillStyle=fill;ctx.fill()}if(stroke){ctx.strokeStyle=stroke;ctx.lineWidth=w;ctx.lineJoin='round';ctx.stroke()}}
function camera(t){let yaw=cam.yaw,pitch=cameraPitch,distance=cam.distance,focusX=capture?capture.focusX:p.x,focusY=capture?capture.focusY:.98,focusZ=capture?capture.focusZ:p.z;if(!capture&&phase==='fly'&&t<introCamDuration){const u=clamp(t/introCamDuration,0,1),e=smooth(u);yaw=lerp(0,cam.yaw,e);pitch=lerp(.34,cameraPitch,e);distance=lerp(8.25,cam.distance,e);focusX=lerp(0,p.x,e);focusY=lerp(1.24,.98,e);focusZ=lerp(-6.7,p.z,e);}cy=Math.cos(yaw);sn=Math.sin(yaw);cam.pitch=pitch;cp=Math.cos(cam.pitch);sp=Math.sin(cam.pitch);sx=focusX;sy=focusY;sz=focusZ;eyeX=sx-sn*distance*cp;eyeY=sy+distance*sp;eyeZ=sz-cy*distance*cp;if(eyeX!==prevEyeX||eyeY!==prevEyeY||eyeZ!==prevEyeZ||cy!==prevCY||cp!==prevCP||sn!==prevSN||sp!==prevSP||W!==prevW||H!==prevH){cameraRevision++;prevEyeX=eyeX;prevEyeY=eyeY;prevEyeZ=eyeZ;prevCY=cy;prevCP=cp;prevSN=sn;prevSP=sp;prevW=W;prevH=H;}}
function cv(v){const x=v[0]-eyeX,y=v[1]-eyeY,z=v[2]-eyeZ,front=x*sn+z*cy;return [x*cy-z*sn,y*cp+front*sp,front*cp-y*sp]}
function project(v){return [W*.5+F*v[0]/v[2],H*.57-F*v[1]/v[2]]}
function point(v){const a=cv(v);return a[2]>.075?[...project(a),a[2]]:null}
function clipping(v){const out=[];for(let i=0;i<v.length;i++){const a=v[i],b=v[(i+1)%v.length],ai=a[2]>=.075,bi=b[2]>=.075;if(ai)out.push(a);if(ai!==bi){const q=(.075-a[2])/(b[2]-a[2]);out.push([lerp(a[0],b[0],q),lerp(a[1],b[1],q),.075])}}return out}
function projected(v){return clipping(v.map(cv)).map(project)}
function normal(a,b,c){const x=b[0]-a[0],y=b[1]-a[1],z=b[2]-a[2],u=c[0]-a[0],v=c[1]-a[1],w=c[2]-a[2];return [y*w-z*v,z*u-x*w,x*v-y*u]}
function cubeGeometry(t){if(t===cubeTime)return cubeBuffer;cubeTime=t;cubeRotation(t);const c=rotationCos,s=rotationSin;for(let i=0;i<8;i++){const v=cubeBase[i],q=cubeBuffer[i];q[0]=(v[0]*c+v[2]*s)*.56;q[2]=(-v[0]*s+v[2]*c)*.56}return cubeBuffer}
const grayMid=[104,104,104],grayCore=[201,201,201];
let edgeBeatTime=NaN,edgeBeatClick=NaN,edgeBeatValue=0;
function waitingEdgeBeat(t){const click=lightClickTime();if(t!==edgeBeatTime||click!==edgeBeatClick){edgeBeatTime=t;edgeBeatClick=click;const wave=.5-.5*Math.cos((t-click)*2*Math.PI/1.6);edgeBeatValue=wave*wave;}return edgeBeatValue;}
// Short visual ignition pulse; logical illumination remains unchanged.
function ignitionFlash(t){const d=t-lightClickTime();if(d<0||d>=.70)return 0;if(d<.08)return .88+.12*smooth(d/.08);return 1-smooth((d-.25)/.45);}
function bootEdgePulse(t){if(t>=lightClickTime())return lerp(lerp(.90,1,waitingEdgeBeat(t)),1,ignitionFlash(t));const u=clamp(t/lightClickTime(),0,1);return lerp(.48,1,1-(1-u)**3)*(.72+.28*ignitionPulse(t));}
function bootEdgeWidth(t){if(t>=lightClickTime()){const d=t-lightClickTime(),w=lerp(1.35,2.55,waitingEdgeBeat(t));if(d<.08)return lerp(22,30,smooth(d/.08));return lerp(w,30,1-smooth((d-.25)/.45));}const u=clamp(t/lightClickTime(),0,1);return lerp(2.3,22,u*u)*(.74+.26*ignitionPulse(t));}
const faceView=Array.from({length:8},()=>[0,0,0]);
const faceData=faces.map(()=>({pts:Array.from({length:8},()=>[0,0]),count:0,d:0,incidence:0}));
function sphereVisible(v,r,pad=2){const [x,y,z]=cv(v),h=(W*.5+pad)/F,top=(H*.57+pad)/F,bottom=(H*.43+pad)/F;return z+r>=.075&&Math.abs(x)<=h*z+r*Math.hypot(1,h)&&y<=top*z+r*Math.hypot(1,top)&&-y<=bottom*z+r*Math.hypot(1,bottom);}
const cubeBound=[0,1.59,0],beamBound=[0,5,0],fixtureBound=[0,12.4,0];
function prepareCubeFaces(geom,shade){if(phase==='fly'&&!sphereVisible(cubeBound,1,16)){for(const data of faceData)data.count=0;return;}
for(let i=0;i<8;i++){const v=geom[i],q=faceView[i],x=v[0]-eyeX,y=v[1]-eyeY,z=v[2]-eyeZ,front=x*sn+z*cy;q[0]=x*cy-z*sn;q[1]=y*cp+front*sp;q[2]=front*cp-y*sp;}
for(let i=0;i<6;i++){const f=faces[i],data=faceData[i],a=geom[f[0]],b=geom[f[1]],c=geom[f[2]],d=geom[f[3]];data.count=0;
const x=b[0]-a[0],y=b[1]-a[1],z=b[2]-a[2],u=c[0]-a[0],v=c[1]-a[1],w=c[2]-a[2],nx=y*w-z*v,ny=z*u-x*w,nz=x*v-y*u;
if(nx*(eyeX-a[0])+ny*(eyeY-a[1])+nz*(eyeZ-a[2])<=0)continue;
const mx=a[0]/4+b[0]/4+c[0]/4+d[0]/4,my=a[1]/4+b[1]/4+c[1]/4+d[1]/4,mz=a[2]/4+b[2]/4+c[2]/4+d[2]/4;
data.d=((mx-eyeX)*sn+(mz-eyeZ)*cy)*cp-(my-eyeY)*sp;
if(shade){const lx=light[0]-mx,ly=light[1]-my,lz=light[2]-mz;data.incidence=Math.max(0,(nx*lx+ny*ly+nz*lz)/(Math.hypot(nx,ny,nz)*Math.hypot(lx,ly,lz)));}
let count=0;for(let j=0;j<4;j++){const a=faceView[f[j]],b=faceView[f[(j+1)%4]],ai=a[2]>=.075,bi=b[2]>=.075;
if(ai){const q=data.pts[count++];q[0]=W*.5+F*a[0]/a[2];q[1]=H*.57-F*a[1]/a[2];}
if(ai!==bi){const k=(.075-a[2])/(b[2]-a[2]),q=data.pts[count++];q[0]=W*.5+F*lerp(a[0],b[0],k)/.075;q[1]=H*.57-F*lerp(a[1],b[1],k)/.075;}}
data.count=count;
}}
const facePaint=[false,true].map(binary=>faceData.map((data,index)=>({index,d:0,fill:'',stroke:'',width:1,draw(){const pts=data.pts;ctx.beginPath();ctx.moveTo(pts[0][0],pts[0][1]);for(let i=1;i<data.count;i++)ctx.lineTo(pts[i][0],pts[i][1]);ctx.closePath();ctx.fillStyle=this.fill;ctx.fill();ctx.strokeStyle=this.stroke;ctx.lineWidth=this.width;ctx.lineJoin='round';ctx.stroke();}})));
function addCubeFaces(list,geom,binary=false,edgePulse=1,edgeWidth=1.25){const paint=facePaint[+binary],loading=(!ready||elapsed<lightClickTime())&&cubeStyle!=='color',black=cubeStyle==='blackAlways',g=loading?Math.round(255*edgePulse):0,gray=loading?`rgb(${g},${g},${g})`:null;
const rgb0=ready&&!binary&&!loading&&!black?rgbHex(currentTheme.mid):grayMid,rgb1=ready&&!binary&&!loading&&!black?rgbHex(currentTheme.core):grayCore;
for(let i=0;i<6;i++){const data=faceData[i];if(data.count<3)continue;const item=paint[i];item.d=data.d;
if(loading||black){item.fill='#050505';item.stroke=loading?gray:'#ffffff';item.width=loading?edgeWidth:1.25;}
else if(binary){item.fill=ready?(currentCubeColor||currentTheme.bg):'#a2a2a2';item.stroke=INK;item.width=1.15;}
else{const e=clamp((data.incidence-.05)*1.35,0,1);item.fill=`rgb(${Math.round(lerp(rgb0[0],rgb1[0],e))},${Math.round(lerp(rgb0[1],rgb1[1],e))},${Math.round(lerp(rgb0[2],rgb1[2],e))})`;item.stroke='#111910';item.width=1.05;}if(list)list.push(item);}}
const unitCircle=Array.from({length:48},(_,i)=>[Math.cos(i*TAU/48),Math.sin(i*TAU/48)]);
const circleOnFloor=r=>unitCircle.map(([x,z])=>[x*r,0,z*r]);
const floorLayers=[];
for(let i=0;i<14;i++){const f=i/13,r=lerp(spotVisibleRadius+1,spotTransitionRadius,f);floorLayers.push({r,f,inner:false})}
for(let i=0;i<12;i++){const f=i/11,r=lerp(spotTransitionRadius,spotTransitionRadius*.68,f);floorLayers.push({r,f,inner:true})}
const gridGroups=[[],[],[]];
let originalSegments=0;
for(let i=-6;i<=6;i++){const d=i*.95;let previous=-1,from=0;for(let j=-14;j<=14;j++){const a=j*.475,b=a+.475,dist=Math.hypot(d,(a+b)/2),fade=clamp((spotVisibleRadius+1-dist)/1.1,0,1)*clamp((dist-spotTransitionRadius*.92)/.7,0,1),k=j===14||dist>spotVisibleRadius+1||dist<spotTransitionRadius*.92||fade<=.02?-1:Math.min(2,Math.floor(fade*3));if(k>=0)originalSegments+=2;if(k!==previous){if(previous>=0)gridGroups[previous].push([[d,.015,from],[d,.015,a]],[[from,.015,d],[a,.015,d]]);from=a;previous=k;}}}
const gridSegments=gridGroups.reduce((n,g)=>n+g.length,0);
const gridVertices=[],gridIndex=new Map();
const gridId=v=>{const key=v[0]+','+v[2];let id=gridIndex.get(key);if(id===undefined){id=gridVertices.length;gridVertices.push(v);gridIndex.set(key,id)}return id;};
const gridIndices=gridGroups.map(group=>group.map(line=>line.map(gridId)));gridIndex.clear();gridGroups.length=0;
const gridView=new Float64Array(gridVertices.length*3),gridScreen=new Float64Array(gridVertices.length*2);
function gridProject(){for(let i=0;i<gridVertices.length;i++){const v=gridVertices[i],x=v[0]-eyeX,y=v[1]-eyeY,z=v[2]-eyeZ,front=x*sn+z*cy,k=i*3;gridView[k]=x*cy-z*sn;gridView[k+1]=y*cp+front*sp;const depth=gridView[k+2]=front*cp-y*sp;if(depth>=.075){gridScreen[2*i]=W*.5+F*gridView[k]/depth;gridScreen[2*i+1]=H*.57-F*gridView[k+1]/depth;}}return gridIndices.map(group=>{const path=new Path2D();for(const line of group){const a=line[0]*3,b=line[1]*3;let ax=gridView[a],ay=gridView[a+1],az=gridView[a+2],bx=gridView[b],by=gridView[b+1],bz=gridView[b+2];if(az<.075&&bz<.075)continue;if(az>=.075&&bz>=.075){const i=line[0]*2,j=line[1]*2;path.moveTo(gridScreen[i],gridScreen[i+1]);path.lineTo(gridScreen[j],gridScreen[j+1]);continue;}if(az<.075||bz<.075){const f=(.075-az)/(bz-az),qx=lerp(ax,bx,f),qy=lerp(ay,by,f);if(az<.075){ax=qx;ay=qy;az=.075}else{bx=qx;by=qy;bz=.075}}path.moveTo(W*.5+F*ax/az,H*.57-F*ay/az);path.lineTo(W*.5+F*bx/bz,H*.57-F*by/bz);}return path;});}
let floorCacheRevision=-1,floorCacheTheme=null,floorPaths=[],gridPaths=[],floorColors=[],gridColors=[];
const detailMode='min',beamMode='single',haloMode='auto';let haloGradient=null,haloMatrix=null,haloActive='26',haloRevision=-1,haloTheme=null,haloFills=0;
function prepareHaloGradient(){if(haloRevision===cameraRevision&&haloTheme===currentTheme)return !!haloGradient;
haloRevision=cameraRevision;haloTheme=currentTheme;haloGradient=haloMatrix=null;prepareRingCenter();
const R=spotVisibleRadius+1,X=ringOX,Y=ringOY,Z=ringOZ,D=Z*Z-R*R*cp*cp;
if(Z-R*cp<=.10||D<=0||Math.abs(eyeY)<.02)return false;
const a=F*R/Math.sqrt(D),c=-F*X*R*cp/D,d=-F*R*(sp*Z-Y*cp)/D,e=W*.5+F*X*Z/D,f=H*.57-F*(Y*Z-R*R*sp*cp)/D;
if(!Number.isFinite(a+c+d+e+f)||Math.abs(d)<.001)return false;
const inner=floorLayers[floorLayers.length-1].r,D0=Z*Z-inner*inner*cp*cp;
const ox=W*.5+F*X*Z/D0,oy=H*.57-F*(Y*Z-inner*inner*sp*cp)/D0,fy=(oy-f)/d,fx=(ox-e-c*fy)/a;
const normalizedRadius=r=>r/R*Math.pow(D/(Z*Z-r*r*cp*cp),.75),r0=normalizedRadius(inner);
if(Math.hypot(fx,fy)+r0>=.999)return false;
haloMatrix=[a,0,c,d,e,f];ctx.save();ctx.transform(...haloMatrix);
const g=ctx.createRadialGradient(fx,fy,r0,0,0,1),mid=rgbHex(currentTheme.mid),core=rgbHex(currentTheme.core),dim=mid.map(v=>v*.48);
g.addColorStop(0,currentTheme.core);
for(let i=floorLayers.length-2;i>=0;i--){const l=floorLayers[i],offset=clamp((normalizedRadius(l.r)-r0)/(1-r0),0,1);const color=l.inner?mixColor(dim,core,smooth(l.f)):mixColor([0,0,0],dim,smooth(l.f));g.addColorStop(offset,color);}
haloGradient=g;ctx.restore();return true;
}
const haloDisc=new Path2D();haloDisc.arc(0,0,1,0,TAU);
function makePath(pts){const p=new Path2D();if(pts.length>1){p.moveTo(pts[0][0],pts[0][1]);for(let i=1;i<pts.length;i++)p.lineTo(pts[i][0],pts[i][1]);p.closePath()}return p}
const ringX=new Float64Array(48),ringY=new Float64Array(48),ringZ=new Float64Array(48);
let ringRevision=-1,ringOX=0,ringOY=0,ringOZ=0,ringCY=NaN,ringSN=NaN,ringCP=NaN,ringSP=NaN;
function prepareRingCenter(){if(ringRevision===cameraRevision)return;ringRevision=cameraRevision;const front=-eyeX*sn-eyeZ*cy;ringOX=-eyeX*cy+eyeZ*sn;ringOY=-eyeY*cp+front*sp;ringOZ=front*cp+eyeY*sp;}
function prepareRings(){prepareRingCenter();if(ringCY===cy&&ringSN===sn&&ringCP===cp&&ringSP===sp)return;ringCY=cy;ringSN=sn;ringCP=cp;ringSP=sp;for(let i=0;i<48;i+=3){const [x,z]=unitCircle[i],f=x*sn+z*cy;ringX[i]=x*cy-z*sn;ringY[i]=f*sp;ringZ[i]=f*cp;}}
const ringDetailStep=3;
function floorRingPath(r){prepareRings();const path=new Path2D(),near=.075;let ax,ay,az,started=false;
for(let i=0,step=3;i<=48;i+=step){const j=i===48?0:i,bx=ringOX+r*ringX[j],by=ringOY+r*ringY[j],bz=ringOZ+r*ringZ[j];
if(i){if((az>=near)!==(bz>=near)){const u=(near-az)/(bz-az),px=W*.5+F*lerp(ax,bx,u)/near,py=H*.57-F*lerp(ay,by,u)/near;if(started)path.lineTo(px,py);else{path.moveTo(px,py);started=true;}}}if(bz>=near){const px=W*.5+F*bx/bz,py=H*.57-F*by/bz;if(started)path.lineTo(px,py);else{path.moveTo(px,py);started=true;}}ax=bx;ay=by;az=bz;}if(started)path.closePath();return path;}
function floorVisible(r){prepareRingCenter();r+=.05;const x=ringOX,y=ringOY,z=ringOZ;return z+r>=.075&&Math.abs(x)<=frustumH*z+r*frustumHX&&y<=frustumTop*z+r*frustumTY&&-y<=frustumBottom*z+r*frustumBY;}
function projectLine(path,v,w){const x=v[0]-eyeX,y=v[1]-eyeY,z=v[2]-eyeZ,front=x*sn+z*cy,xx=w[0]-eyeX,yy=w[1]-eyeY,zz=w[2]-eyeZ,back=xx*sn+zz*cy;let ax=x*cy-z*sn,ay=y*cp+front*sp,az=front*cp-y*sp,bx=xx*cy-zz*sn,by=yy*cp+back*sp,bz=back*cp-yy*sp;if(az<.075&&bz<.075)return;if(az<.075||bz<.075){const f=(.075-az)/(bz-az),qx=lerp(ax,bx,f),qy=lerp(ay,by,f);if(az<.075){ax=qx;ay=qy;az=.075}else{bx=qx;by=qy;bz=.075}}path.moveTo(W*.5+F*ax/az,H*.57-F*ay/az);path.lineTo(W*.5+F*bx/bz,H*.57-F*by/bz)}
function mixColor(a,b,t){return `rgb(${a.map((v,i)=>Math.round(lerp(v,b[i],t))).join(',')})`}
function drawLightFloor(power=1){if(power<=.001||!floorVisible(spotVisibleRadius+1))return;
if(floorCacheTheme!==currentTheme){floorCacheTheme=currentTheme;const rgb=rgbHex(currentTheme.mid),core=rgbHex(currentTheme.core),dim=rgb.map(v=>v*.48);floorColors=floorLayers.map(layer=>layer.inner?mixColor(dim,core,smooth(layer.f)):mixColor([0,0,0],dim,smooth(layer.f)));gridColors=[.07,.15,.25].map(a=>hexA(currentTheme.core,a))}
const single=(ringOZ>3*(spotVisibleRadius+1))&&prepareHaloGradient();
const active=single?'1':'26';
if(floorCacheRevision!==cameraRevision||haloActive!==active){floorCacheRevision=cameraRevision;haloActive=active;floorPaths=single?[]:floorLayers.map(layer=>floorRingPath(layer.r));gridPaths=gridProject();cacheMisses++}else cacheHits++;
ctx.save();ctx.globalAlpha=power;
if(single){ctx.save();ctx.transform(...haloMatrix);ctx.fillStyle=haloGradient;ctx.fill(haloDisc);ctx.restore();haloFills=1;}
else{for(let i=0;i<floorPaths.length;i++){ctx.fillStyle=floorColors[i];ctx.fill(floorPaths[i])}haloFills=floorPaths.length;}
ctx.lineWidth=.65;for(let k=0;k<3;k++){ctx.strokeStyle=gridColors[k];ctx.stroke(gridPaths[k])}ctx.restore()}
const previewRings=Array.from({length:12},(_,i)=>{const r=(12-i)/12;return {r,weight:smooth(1-(r-1/24))}});
const previewReduced=previewRings.filter((_,i)=>i%2===0||i===11);
const previewGrid=[];
for(let i=-3;i<=3;i++){const d=i*.95;for(let j=-16;j<16;j++){const a=j*.2375,b=a+.2375,r=Math.hypot(d,Math.max(Math.abs(a),Math.abs(b)));if(r<3.6)previewGrid.push({r,a:[d,.015,a],b:[d,.015,b],c:[a,.015,d],d:[b,.015,d]})}}
function drawBootFloorPreview(t){const click=lightClickTime(),u=clamp(t/click,0,1),fade=1-smooth((t-click)/.16),power=(.04+.38*u*u)*fade*(.75+.25*ignitionPulse(t)),radius=.5+3.45*u*u;if(power<.001||!floorVisible(radius))return;
const mid=rgbHex(currentTheme.mid),core=rgbHex(currentTheme.core),rgb=mid.map((v,i)=>lerp(v,core[i],.42));ctx.save();
for(const ring of previewReduced){const r=ring.r*radius;ctx.fillStyle=mixColor([0,0,0],rgb,power*ring.weight);ctx.fill(floorRingPath(r))}
const groups=[null,null,null,null];for(const seg of previewGrid){const f=smooth(1-seg.r/radius);if(f<.08)continue;const k=Math.min(3,Math.floor(f*4)),path=groups[k]||(groups[k]=new Path2D());projectLine(path,seg.a,seg.b);projectLine(path,seg.c,seg.d)}
for(let k=0;k<4;k++){const path=groups[k];if(!path)continue;ctx.strokeStyle=hexA(currentTheme.core,power*(k+.5)/4*.58);ctx.lineWidth=.65;ctx.stroke(path)}
ctx.restore();}
function hexA(hex,a){const [r,g,b]=rgbHex(hex);return `rgba(${r},${g},${b},${a})`}
let shadowTime=NaN,shadowRevision=-1,shadowProjected=[];
function drawShadow(t,binary=false){if(!floorVisible(2))return;if(shadowTime!==t||shadowRevision!==cameraRevision){shadowTime=t;shadowRevision=cameraRevision;const c=Math.cos(-t*.55),s=Math.sin(-t*.55);for(let i=0;i<shadowShape.length;i++){const [x,z]=shadowShape[i];shadowPoints[i][0]=x*c-z*s;shadowPoints[i][2]=x*s+z*c;}shadowProjected=projected(shadowPoints);}poly(shadowProjected,binary?INK:'rgba(8,10,8,.50)')}
const beamBase=circleOnFloor(spotVisibleRadius);
const fixtureRotation=Math.SQRT1_2;
const rotateFixture=([x,y,z])=>[(x-z)*fixtureRotation,y,(x+z)*fixtureRotation];
const fixtureRing=(r,y)=>[[-r,y,-r],[r,y,-r],[r,y,r],[-r,y,r]].map(rotateFixture);
const fixtureTop=fixtureRing(.49,14.8),fixtureBottom=fixtureRing(.49,10),fixtureAperture=fixtureRing(.22,9.97);
const fixtureSides=fixtureTop.map((v,i)=>[v,fixtureTop[(i+1)%4],fixtureBottom[(i+1)%4],fixtureBottom[i]]);
let lampRevision=-1,lampTheme=null,lampPaths=[];
function drawLamp(power=1){if(power<=.001)return;
if(lampRevision!==cameraRevision||lampTheme!==currentTheme){lampRevision=cameraRevision;lampTheme=currentTheme;lampPaths=[];const paintPath=(pts,fill,stroke,w=1)=>{if(pts.length<3||pts.every(q=>q[0]<-2)||pts.every(q=>q[0]>W+2)||pts.every(q=>q[1]<-2)||pts.every(q=>q[1]>H+2))return;lampPaths.push([makePath(pts),fill,stroke,w])};
if(sphereVisible(beamBound,7.56)){const a=cv(light),apex=a[2]>.075?project(a):null;
{const fill=hexA(currentTheme.outer,.19);const view=beamBase.map(cv),pts=clipping(view).map(project);if(apex)pts.push(apex);for(const b of view){if((a[2]>.075)===(b[2]>.075))continue;const f=(.075-a[2])/(b[2]-a[2]);pts.push(project([lerp(a[0],b[0],f),lerp(a[1],b[1],f),.075]))}if(pts.length>=3&&!pts.every(q=>q[0]<-2)&&!pts.every(q=>q[0]>W+2)&&!pts.every(q=>q[1]<-2)&&!pts.every(q=>q[1]>H+2))paintPath(hull(pts),fill);}
}if(sphereVisible(fixtureBound,2.7)){for(const side of fixtureSides)paintPath(projected(side),'rgba(72,78,66,.22)','rgba(20,23,19,.40)');paintPath(projected(fixtureBottom),'#666d5b','#181c16');paintPath(projected(fixtureAperture),currentTheme.core,'#b7c8a7',.75);}}
ctx.save();ctx.globalAlpha=power;for(const [path,fill,stroke,w] of lampPaths){ctx.fillStyle=fill;ctx.fill(path);if(stroke){ctx.strokeStyle=stroke;ctx.lineWidth=w;ctx.lineJoin='round';ctx.stroke(path)}}ctx.restore()}
const fxSeeds=Array.from({length:8},(_,i)=>[Math.cos(i*2.399963),Math.sin(i*2.399963),i/8]);
let orbFx=config.orbFx,cubeRays=config.cubeRays,cubeStyle='black',showDroplets=true,dingType=config.dingType;
function drawOrbFX(q,t,binary){if(orbFx==='none'||!q)return;const [x,y,z]=q,r=clamp(.19*F/z,2,55),theme=currentOrbTheme;ctx.save();ctx.lineWidth=1;ctx.strokeStyle=binary?theme.dark:theme.light;ctx.fillStyle=binary?theme.dark:theme.light;
if(orbFx==='pulse'){const a=(t*.85)%1;ctx.globalAlpha=(1-a)*.65;ctx.beginPath();ctx.arc(x,y,r*(1.15+1.65*a),0,TAU);ctx.stroke();}
else if(orbFx==='orbit'){for(let i=0;i<3;i++){const a=t*2+i*TAU/3;ctx.globalAlpha=.9;ctx.beginPath();ctx.arc(x+Math.cos(a)*r*1.65,y+Math.sin(a)*r*.9,Math.max(1,r*.10),0,TAU);ctx.fill()}}
else if(orbFx==='pixels'){for(let i=0;i<8;i++){const [dx,dy,seed]=fxSeeds[i],a=(t*.7+seed)%1,xx=x+dx*r*(.8+1.1*a),yy=y-r*(.6+2.35*a),sz=Math.max(1.4,r*.20*(1-.65*a));ctx.globalAlpha=(1-a)*.85;ctx.fillRect(xx,yy,sz,sz);if(binary){ctx.strokeStyle=theme.dark;ctx.strokeRect(xx,yy,sz,sz)}}}
else if(orbFx==='rings'){for(let i=0;i<2;i++){const a=t*.8+i*Math.PI/2;ctx.globalAlpha=.72;ctx.beginPath();ctx.ellipse(x,y,r*1.85,r*(.42+.16*Math.sin(t+i)),a,0,TAU);ctx.stroke();}}
else if(orbFx==='arcs'){for(let i=0;i<3;i++){const a=t*1.25+i*TAU/3,rr=r*(1.55+.12*Math.sin(t*3+i));ctx.globalAlpha=.75;ctx.lineWidth=Math.max(1,r*.10);ctx.beginPath();ctx.arc(x,y,rr,a,a+1.05);ctx.stroke()}}
else if(orbFx==='electric'){for(let i=0;i<4;i++){const [dx,dy,seed]=fxSeeds[i],age=(t*2.1+seed)%1;if(age>.53)continue;const a=1-age,xx=-dy,yy=dx;ctx.globalAlpha=a;ctx.lineWidth=Math.max(1,r*.10);ctx.beginPath();ctx.moveTo(x+dx*r*.9,y+dy*r*.9);ctx.lineTo(x+(dx*1.4+xx*.36)*r,y+(dy*1.4+yy*.36)*r);ctx.lineTo(x+(dx*1.65-xx*.24)*r,y+(dy*1.65-yy*.24)*r);ctx.lineTo(x+dx*r*2.5,y+dy*r*2.5);ctx.stroke()}}
else if(orbFx==='streaks'){const v=Math.hypot(p.vx,p.vz);if(v>.08){const dx=-(p.vx*cy-p.vz*sn)/v,dy=.48*(p.vx*sn+p.vz*cy)/v,l=Math.hypot(dx,dy)||1;for(let i=0;i<5;i++){const a=(t*2+i/5)%1,ox=(i-2)*r*.35,xx=x+dx/l*r*(1.1+a)+dy/l*ox,yy=y+dy/l*r*(1.1+a)-dx/l*ox;ctx.globalAlpha=(1-a)*.9;ctx.lineWidth=Math.max(1,r*.09);ctx.beginPath();ctx.moveTo(xx,yy);ctx.lineTo(xx+dx/l*r*.9*v/speed,yy+dy/l*r*.9*v/speed);ctx.stroke()}}}
else if(orbFx==='fireflies'){for(let i=0;i<8;i++){const [dx,dy,seed]=fxSeeds[i],a=(t*.55+seed)%1,rr=r*(1.3+1.7*a);ctx.globalAlpha=Math.sin(a*Math.PI)**2*.9;ctx.beginPath();ctx.arc(x+dx*rr+Math.sin(t*2+i)*r*.18,y+dy*rr,Math.max(1.2,r*.12),0,TAU);ctx.fill()}}
else {for(let i=0;i<(orbFx==='rays'?6:8);i++){const [dx,dy,seed]=fxSeeds[i],a=(t*(orbFx==='bubbles'?.68:1.15)+seed)%1;ctx.globalAlpha=(1-a)*.85;if(orbFx==='sparks'){const xx=x+dx*r*(.25+.8*a),yy=y+r*(.65+2.25*a),size=Math.max(1.3,r*.16*(1-a));ctx.fillStyle=theme.light;ctx.fillRect(xx-size/2,yy,size,size*1.65);if(binary){ctx.strokeStyle=theme.dark;ctx.lineWidth=.65;ctx.strokeRect(xx-size/2,yy,size,size*1.65)}}else if(orbFx==='bubbles'){const xx=x+dx*r*(.65+1.15*a),yy=y-r*(.1+2.5*a);ctx.beginPath();ctx.arc(xx,yy,Math.max(1,r*(.12+.23*a)),0,TAU);ctx.stroke()}else{const reach=r*(1.15+1.4*a);ctx.beginPath();ctx.moveTo(x+dx*r*.85,y+dy*r*.85);ctx.lineTo(x+dx*reach,y+dy*reach);ctx.lineWidth=Math.max(1,r*.07*(1-a));ctx.stroke()}}}
ctx.restore();}
function drawCubeRays(cube,t,binary){if(!cubeRays||phase!=='fly'||!ready)return;const q=point([0,1.59,0]);if(!q)return;ctx.save();ctx.strokeStyle=binary?'#000':currentTheme.core;ctx.lineWidth=binary?1.8:1;for(let i=0;i<6;i++){const p=point(cube[i]);if(!p)continue;const a=(t*.8+i/6)%1,dx=p[0]-q[0],dy=p[1]-q[1];ctx.globalAlpha=.65*(1-a);ctx.beginPath();ctx.moveTo(q[0]+dx*1.02,q[1]+dy*1.02);ctx.lineTo(q[0]+dx*(1.1+.65*a),q[1]+dy*(1.1+.65*a));ctx.stroke();if(binary){ctx.strokeStyle='#fff';ctx.lineWidth=.65;ctx.stroke();ctx.strokeStyle='#000';ctx.lineWidth=1.8}}ctx.restore()}
function drawOrbFloor(position,beat){const [x,,z]=position,r=1.0,q=point([x,.015,z]);if(!q)return;
const rx=F*r/q[2];if(q[0]+rx<0||q[0]-rx>W)return;
const near=point([x-sn*r,.015,z-cy*r]),far=point([x+sn*r,.015,z+cy*r]);if(!near||!far)return;
const ry=Math.max(1,(near[1]-far[1])*.5),y=(near[1]+far[1])*.5;
if(y+ry<0||y-ry>H)return;
ctx.globalAlpha=.27+.045*beat;ctx.drawImage(orbSprites[0],q[0]-rx,y-ry,rx*2,ry*2);ctx.globalAlpha=1;
}
let beatTime=NaN,beatValue=0;
function orbBeat(t){if(t!==beatTime){beatTime=t;const cycle=(t*.94)%1;beatValue=Math.exp(-((cycle-.13)**2)/.003)+.58*Math.exp(-((cycle-.30)**2)/.005);}return beatValue;}
function drawOrb(q,t,outline=false,alpha=1,glow=true){if(!q)return;const r=clamp(.19*F/q[2],2,55),margin=r*8+8;if(q[0]+margin<0||q[0]-margin>ctx.canvas.width||q[1]+margin<0||q[1]-margin>ctx.canvas.height)return;const b=orbBeat(t),theme=currentOrbTheme,[x,y]=q;ctx.globalAlpha=(.46+.38*b)*alpha;if(glow)ctx.drawImage(orbSprites[0],x-r*3.5,y-r*3.5,r*7,r*7);ctx.globalAlpha=alpha;if(phase==='fly')drawOrbFX(q,t,outline);
ctx.beginPath();ctx.arc(x,y,r*(1+.045*b),0,TAU);ctx.fillStyle=theme.mid;ctx.fill();ctx.strokeStyle=outline?INK:'#162710';ctx.lineWidth=outline?1.8+.65*b:1;ctx.stroke();ctx.beginPath();ctx.arc(x-r*.28,y-r*.28,r*.23,0,TAU);ctx.fillStyle=alphaRgba(rgbHex(theme.light),.45);ctx.fill();ctx.globalAlpha=1}
function drawDroplets(q,t,beat,binary){if(!showDroplets||!q)return;const [x,y,z]=q,r=clamp(.19*F/z,2,55)*(1+.045*beat);ctx.fillStyle=binary?INK:currentTheme.core;for(let i=0;i<5;i++){const age=(t*.94+i*.2)%1;if(age>.72)continue;const a=i*2.399+t*.8,dx=Math.cos(a),dy=Math.sin(a),reach=r*(1+age*.72+beat*.20),width=r*(.10+.07*beat)*(1-age);ctx.beginPath();ctx.moveTo(x+dx*(r-.8),y+dy*(r-.8));ctx.quadraticCurveTo(x+dx*reach-dy*width,y+dy*reach+dx*width,x+dx*(reach+width),y+dy*(reach+width));ctx.quadraticCurveTo(x+dx*reach+dy*width,y+dy*reach-dx*width,x+dx*(r-.8),y+dy*(r-.8));ctx.fill()}}
const gateRing=unitCircle.map(([x,z])=>[x*gate,.10,z*gate]);
function drawGate(binary){if(hit<=0)return;const ring=gateRing;ctx.save();ctx.strokeStyle=binary?INK:hexA(currentTheme.core,.8);ctx.lineWidth=1.5;ctx.setLineDash([4,4]);if(path(projected(ring)))ctx.stroke();ctx.restore()}
function drawForegroundOrb(ball,t,beat,enabled){
if(!enabled||!ball){if(!orbForeground.hidden){orbForeground.hidden=true;orbForeground.width=orbForeground.height=1;}return;}
const r=clamp(.19*F/ball[2],2,55),size=Math.ceil((7*r+8)/16)*16;
if(orbForeground.width!==size||orbForeground.height!==size){orbForeground.width=size;orbForeground.height=size;}
if(!foregroundCtx)foregroundCtx=orbForeground.getContext('2d',{alpha:true});
if(!foregroundCtx){orbForeground.hidden=true;return;}
const cx=size/2,cy=size/2;
const style=orbForeground.style;const w=(size/W*100)+'%',h=(size/H*100)+'%',left=((ball[0]-cx)/W*100)+'%',top=((ball[1]-cy)/H*100)+'%';if(style.width!==w)style.width=w;if(style.height!==h)style.height=h;if(style.left!==left)style.left=left;if(style.top!==top)style.top=top;
foregroundCtx.clearRect(0,0,size,size);
ctx=foregroundCtx;try{const q=[cx,cy,ball[2]];drawDroplets(q,t,beat,true);drawOrb(q,t,true);}finally{ctx=mainCtx;}
orbForeground.hidden=false;
}
function cubeOrbClearance(v,t){cubeRotation(t);const c=rotationCos,s=rotationSin,x=v[0]*c-v[2]*s,y=v[1]-1.59,z=v[0]*s+v[2]*c;const a=x*.70710678+y*.57735027+z*.40824829,b=y*.57735027-z*.81649658,d=-x*.70710678+y*.57735027+z*.40824829;return .56-Math.max(Math.abs(a),Math.abs(b),Math.abs(d))}
function startCapture(t){const origin=orbPosition(t),yawTarget=Math.atan2(-p.x,-p.z);capture={start:t,origin,focusX:p.x,focusY:.98,focusZ:p.z,initialX:p.x,initialZ:p.z,yaw:cam.yaw,delta:Math.atan2(Math.sin(yawTarget-cam.yaw),Math.cos(yawTarget-cam.yaw)),distance:cam.distance,insideAt:null};phase='capture';clearInputs();drag=null;p.vx=p.vz=0}
const rayX=new Float64Array(128),rayX2=new Float64Array(128),rayXB=new Float64Array(128);
const captureRow=new Uint8Array(128);
function drawCapturedOrb(ball,t,beat,position,cube){
if(!ball)return;
const clearance=cubeOrbClearance(position,t),radius=.19*(1+.045*beat);
canvas.dataset.orbClearance=clearance.toFixed(4);
if(clearance>=radius){canvas.dataset.orbAlpha='0.0000';return}
const r=clamp(.19*F/ball[2],2,55)*(1+.045*beat),[bx,by]=ball;
const center=cv(position),cc=cv([0,1.59,0]),v=faceView;
const axes=[1,3,4].map(i=>{const a=v[i].map((n,j)=>(n-v[0][j])/1.12);return [a[0],a[1],a[2],a[0]*cc[0]+a[1]*cc[1]+a[2]*cc[2]]});
const c2=center[0]**2+center[1]**2+center[2]**2-(radius+.014)**2;
const x0=Math.max(0,Math.floor(bx-r-3)),x1=Math.min(W,Math.ceil(bx+r+3)),y0=Math.max(0,Math.floor(by-r-3)),y1=Math.min(H,Math.ceil(by+r+3));
if(x1<=x0||y1<=y0)return;
const contact=new Path2D();let hasContact=false,visible=0,total=0;
captureRow.fill(0,0,x1-x0);ctx.save();ctx.beginPath();
const ax0=axes[0][0],ay0=axes[0][1],az0=axes[0][2],k0=axes[0][3],ax1=axes[1][0],ay1=axes[1][1],az1=axes[1][2],k1=axes[1][3],ax2=axes[2][0],ay2=axes[2][1],az2=axes[2][2],k2=axes[2][3];
for(let x=x0;x<x1;x++){const dx=(x+.5-W*.5)/F;rayX[x-x0]=dx;rayX2[x-x0]=dx*dx;rayXB[x-x0]=dx*center[0];}
for(let y=y0;y<y1;y++){const dy=(H*.57-y-.5)/F;let run=-1,left=0,edgeStart=-1;
for(let x=x0;x<=x1;x++){let show=false,state=0;
if(x<x1){const dx=rayX[x-x0],aa=rayX2[x-x0]+dy*dy+1,bb=rayXB[x-x0]+dy*center[1]+center[2],disc=bb*bb-aa*c2;
if(disc>=0){total++;const sphereNear=(bb-Math.sqrt(disc))/aa;let near=0,far=Infinity;
for(let i=0;i<3;i++){const d=i===0?ax0*dx+ay0*dy+az0:i===1?ax1*dx+ay1*dy+az1:ax2*dx+ay2*dy+az2,k=i===0?k0:i===1?k1:k2;if(Math.abs(d)<1e-8){if(Math.abs(k)>.56){far=-1;break}continue}const l=(k-.56)/d,h=(k+.56)/d;near=Math.max(near,Math.min(l,h));far=Math.min(far,Math.max(l,h));if(near>far)break}
show=near>far||sphereNear<=near+.002;state=show?1:2;if(show)visible++;
}
}
const j=x-x0,above=x<x1?captureRow[j]:0,horizontal=state+above===3;
if(horizontal&&edgeStart<0)edgeStart=x;
if(!horizontal&&edgeStart>=0){contact.moveTo(edgeStart,y);contact.lineTo(x,y);edgeStart=-1;hasContact=true;}
if(state+left===3){contact.moveTo(x,y);contact.lineTo(x,y+1);hasContact=true;}
if(x<x1)captureRow[j]=state;left=state;
if(show&&run<0)run=x;if(!show&&run>=0){ctx.rect(run,y,x-run,1);run=-1}
}
}
canvas.dataset.orbAlpha=(visible/Math.max(1,total)).toFixed(4);ctx.clip();drawOrb(ball,t,true,1,false);
if(hasContact){
ctx.lineCap='round';ctx.lineJoin='round';ctx.strokeStyle='rgba(0,0,0,.32)';ctx.lineWidth=5;ctx.stroke(contact);
ctx.strokeStyle=INK;ctx.lineWidth=2.4;ctx.stroke(contact);
}ctx.restore();
}
function drawCaptureGlow(ball,t,position){if(!ball)return;const r=clamp(.19*F/ball[2],2,55),alpha=1-smooth((cubeOrbClearance(position,t)+.19)/.38);if(alpha<=0)return;ctx.globalAlpha=.6*alpha;ctx.drawImage(orbSprites[0],ball[0]-r*3.5,ball[1]-r*3.5,r*7,r*7);ctx.globalAlpha=1}
const frameItems=[];
let flashGradient=null;
function drawIgnitionBloom(t){const flash=ignitionFlash(t);if(flash<=.001){flashGradient=null;return;}const q=point(cubeBound);if(!q)return;const x=q[0],y=q[1],r=Math.max(W,H)*.60;if(x+r<0||x-r>W||y+r<0||y-r>H)return;if(!flashGradient){const g=ctx.createRadialGradient(0,0,0,0,0,1);g.addColorStop(0,"rgba(255,255,255,1)");g.addColorStop(.10,"rgba(255,255,255,.98)");g.addColorStop(.24,"rgba(255,255,255,.82)");g.addColorStop(.44,"rgba(255,255,255,.36)");g.addColorStop(.70,"rgba(255,255,255,.08)");g.addColorStop(1,"rgba(255,255,255,0)");flashGradient=g;}ctx.save();ctx.globalAlpha=flash*.74;ctx.translate(x,y);ctx.scale(r,r);ctx.fillStyle=flashGradient;ctx.fillRect(-1,-1,2,2);ctx.restore();}
function draw(t){if(resizePending)resize();camera(t);const position=orbPosition(t),lit=illumination(t,position),binary=lit.binary||phase==='capture'||phase==='iris',lightPower=lit.power,charging=(!ready||t<lightClickTime())&&cubeStyle!=='color',edgePulse=charging?bootEdgePulse(t):1,edgeWidth=charging?bootEdgeWidth(t):1.25;if(diagnostics)canvas.dataset.edgePulse=(charging?edgePulse:1).toFixed(4);if(diagnostics)canvas.dataset.edgeWidth=(charging?edgeWidth:1.25).toFixed(3);const beat=orbBeat(t);
if(diagnostics){canvas.dataset.cubeAppearance=charging||cubeStyle==='blackAlways'?'black-white':ready?'color':'gray';canvas.dataset.cameraPitch=cam.pitch.toFixed(4);canvas.dataset.lightPower=lightPower.toFixed(4);canvas.dataset.wash=lit.transition.toFixed(5);canvas.dataset.distance=lit.d.toFixed(4);canvas.dataset.outer=lit.vis.toFixed(4);canvas.dataset.inner=lit.bin.toFixed(4);canvas.dataset.shadowBinary=String(binary);canvas.dataset.stage=phase==='capture'?'capture':phase==='iris'?'iris':binary?'binary':lit.transition>.01?'wash':lit.visible?'lit':'dark';}const binaryUi=binary&&phase==='fly',hideHud=phase!=='fly',hideHint=binary||phase==='done';if(body.classList.contains('binary')!==binaryUi)body.classList.toggle('binary',binaryUi);if(hud.hidden!==hideHud)hud.hidden=hideHud;if(helpEl.hidden!==hideHud)helpEl.hidden=hideHud;if(hintEl.hidden!==hideHint)hintEl.hidden=hideHint;
ctx.fillStyle=binary?currentTheme.bg:'#000';ctx.fillRect(0,0,W,H);
const cube=cubeGeometry(t),ball=point(position),foreground=phase==='fly'&&lit.binary&&!!ball;prepareCubeFaces(cube,!binary&&!charging&&(ready||cubeStyle==='color')&&cubeStyle!=='blackAlways');
if(!binary){if(cubeStyle!=='color'&&t<lightClickTime()+.16)drawBootFloorPreview(t);const visualPower=Math.max(lightPower,ignitionFlash(t));if(visualPower>.001){drawLightFloor(visualPower);drawLamp(visualPower);drawShadow(t)}if(phase==='fly')drawOrbFloor(position,beat)}else drawShadow(t,true);
if(phase==='capture')drawCaptureGlow(ball,t,position);const items=frameItems;items.length=0;addCubeFaces(items,cube,binary,edgePulse,edgeWidth);if(ball&&!foreground&&!capture)items.push({d:ball[2],draw:()=>{if(binary)drawDroplets(ball,t,beat,true);drawOrb(ball,t,binary)}});items.sort((a,b)=>b.d-a.d);drawCubeRays(cube,t,binary);for(const it of items)it.draw();if(phase==='capture')drawCapturedOrb(ball,t,beat,position,cube);if(!binary)drawGate(false);
if(!binary&&lit.transition>0){ctx.fillStyle=hexA(currentTheme.bg,lit.transition);ctx.fillRect(0,0,W,H);if(lit.transition>0){ctx.globalAlpha=lit.transition;drawShadow(t,true);addCubeFaces(null,cube,true,edgePulse,edgeWidth);
drawCubeRays(cube,t,true);for(const item of items){if(item.index!==undefined)facePaint[1][item.index].draw();else if(ball){drawDroplets(ball,t,beat,true);drawOrb(ball,t,true);}}ctx.globalAlpha=1}}
if(!binary&&phase==='fly'&&t>=lightClickTime()&&t<lightClickTime()+.70)drawIgnitionBloom(t);
 drawForegroundOrb(ball,t,beat,foreground);
if(phase==='iris'){const f=clamp((t-irisStart)/irisDuration,0,1),e=1-Math.pow(1-f,2),q=point([0,1.59,0])||[W/2,H/2],cx=clamp(q[0],0,W),cy=clamp(q[1],0,H),side=2*Math.max(cx,W-cx,cy,H-cy)*(1-e);ctx.fillStyle=INK;ctx.beginPath();ctx.rect(0,0,W,H);ctx.rect(cx-side/2,cy-side/2,side,side);ctx.fill('evenodd');if(f>=1){phase='done';hud.hidden=true;clearInputs();canvas.blur();if(!transferNotified){transferNotified=true;requestAnimationFrame(()=>{if(!disposed)hooks.onTransfer?.(mode)})}}}return lit;}
let hostStart=null,hostReadySince=null;
function hostStage(t){return ready?2:hostStart===null?0:1}
function updateHostClock(t,lit){if(lit.visible){if(hostStart===null)hostStart=t;}else{hostStart=null;hostReadySince=null;}if(lit.binary&&hostStage(t)===2){if(hostReadySince===null)hostReadySince=t;}else hostReadySince=null;}
function update(dt,t){elapsed=t;triggerLightSwitch(t);ready=authorized;hit=Math.max(0,hit-dt*1.7);if(phase==='capture'||phase==='iris'){const u=clamp((t-capture.start)/captureDuration,0,1),f=smooth(u);cam.yaw=capture.yaw+capture.delta*f;cam.distance=lerp(capture.distance,Math.max(2.35,capture.distance*.87),f);capture.focusX=lerp(capture.initialX,0,f*.85);capture.focusZ=lerp(capture.initialZ,0,f*.85);capture.focusY=lerp(.98,1.59,f);const position=orbPosition(t);p.x=position[0];p.z=position[2];const clearance=phase==='capture'?cubeOrbClearance(position,t):-1;if(clearance>=.20){canvas.dataset.orbClearance=clearance.toFixed(4);canvas.dataset.orbAlpha='0.0000';phase='iris';irisStart=t}return}if(!unlocked()){p.vx=p.vz=0;return}const z=(held('KeyW')||held('ArrowUp')?1:0)-(held('KeyS')||held('ArrowDown')?1:0),x=(held('KeyD')||held('ArrowRight')?1:0)-(held('KeyA')||held('ArrowLeft')?1:0);if(x||z||p.vx||p.vz){const n=Math.max(1,Math.hypot(x,z)),s=Math.sin(cam.yaw),c=Math.cos(cam.yaw),a=1-Math.exp(-dt*8);p.vx=lerp(p.vx,(x*c+z*s)*speed/n,a);p.vz=lerp(p.vz,(z*c-x*s)*speed/n,a);if(!x&&!z&&Math.abs(p.vx)+Math.abs(p.vz)<.00001)p.vx=p.vz=0;p.x+=p.vx*dt;p.z+=p.vz*dt;}if(Math.abs(p.x)>worldHalf){p.x=clamp(p.x,-worldHalf,worldHalf);p.vx=0}if(Math.abs(p.z)>worldHalf){p.z=clamp(p.z,-worldHalf,worldHalf);p.vz=0}
let d=Math.hypot(p.x,p.z);if(!ready&&d<gate){let nx=p.x/(d||1),nz=p.z/(d||1);if(d<.001){nx=0;nz=-1}p.x=nx*gate;p.z=nz*gate;const v=p.vx*nx+p.vz*nz;if(v<0){p.vx-=nx*v*1.15;p.vz-=nz*v*1.15;hit=1}d=gate}
const lit=illumination(t);updateHostClock(t,lit);if(lit.binary){if(binarySince===null)binarySince=t}else binarySince=null;
if(ready&&d<=entry+.12){if(lit.binary){startCapture(t)}else if(d<entry){const k=entry/Math.max(.001,d);p.x*=k;p.z*=k;p.vx=p.vz=0}}}
const lore=$('lore'),prompt=$('prompt'),loreBar=$('lorebar'),loreText=$('loretext'),loreFill=$('lorefill'),loreProgress=$('loreprogress');
let loreState='',lastHostStage=-1;const hostRows=Array.from(root.querySelectorAll('.hostRow'));
function updateHostPanel(t){const stage=hostStage(t);if(stage===lastHostStage)return;lastHostStage=stage;canvas.dataset.hostPhase=String(ready);hostRows.forEach((row,i)=>{const state=stage===2?'ok':stage===1&&i===0?'active':'waiting';row.dataset.state=state;row.querySelector('.hostMark').textContent=state==='ok'?'✓':state==='waiting'?'—':'';});canvas.dataset.hostStage=String(stage);}
function renderBrand(value){const title=value||'Zindustries';if(/^z/i.test(title)){const z=document.createElement('span');z.className='brand-z';z.textContent='Z';loreBar.replaceChildren(z,document.createTextNode(title.slice(1)))}else loreBar.textContent=title;}
renderBrand(config.title);loreText.textContent=config.text.replace(/ \*$/, ' *');
const loadSteps=['Initialisation du moteur','Lecture du niveau','Chargement des assets','Préparation des collisions','Préparation du rendu'];
let externalLoad=null,loaderDirty=true,lastLoaderReady=null;
let audio=null,dingPlayed=false,dingPending=false,lightClickTriggered=false,lightClickPlayed=false,ignitionBuffer=null;
let ignitionSource=null,ignitionJob=null,ignitionTimer=0,ignitionOffsetSeconds=null,audioRelease=null,audioGain=null,stopVolume=null;
// The visual ignition clock starts only when sound is actually playable, or silence is chosen.
let introStarted=false,introSilent=false,introFallback=0,bootMountedAt=0;
function clearIntroFallback(){if(introFallback)clearTimeout(introFallback);introFallback=0;}
function updateAudioControls(){const waiting=!introStarted;audioUnlock.textContent=waiting?'Démarrer avec le son':'Activer le son';audioUnlock.hidden=waiting?false:!audio||audio.state==='running'||audio.state==='closed';audioSkip.hidden=!waiting;}
function beginIntro(silent){if(disposed||introStarted)return;introStarted=true;introSilent=silent;clearIntroFallback();start=performance.now();last=start;elapsed=0;canvas.dataset.ignitionState=silent?'silent':'playing';updateAudioControls();}
function requestIntroFallback(){if(introStarted||introFallback)return;introFallback=setTimeout(()=>{introFallback=0;if(!introStarted&&(!audio||audio.state!=='running'||!ignitionJob))beginIntro(true);},1200);}
function stopIgnition(){if(!ignitionSource)return;const source=ignitionSource;ignitionSource=null;source.onended=null;try{source.stop()}catch(e){}source.disconnect();}
function cancelIgnitionJob(){if(ignitionTimer)clearTimeout(ignitionTimer);ignitionTimer=0;ignitionJob=null;}
function prepareIgnition(){
 if(disposed||!audio||ignitionBuffer||ignitionJob)return;
 const cached=cachedIgnition(audio);if(cached){ignitionBuffer=cached;tryIgnition();return;}
 const ac=audio,buffer=ac.createBuffer(1,Math.ceil(ignitionDuration*ignitionRate),ignitionRate);
 const job={iterator:fillIgnition(buffer.getChannelData(0))};ignitionJob=job;
 function chunk(){ignitionTimer=0;if(disposed||ignitionJob!==job)return;
  try{if(!job.iterator.next().done){ignitionTimer=setTimeout(chunk,0);return;}
  ignitionJob=null;ignitionBuffer=buffer;rememberIgnition(ac,buffer);tryIgnition();}
  catch(e){cancelIgnitionJob();beginIntro(true);}
 }
 ignitionTimer=setTimeout(chunk,0);
}
function tryIgnition(){
 if(disposed||phase!=='fly'||document.hidden||!audio||audio.state!=='running'||!audioGain||!ignitionBuffer||ignitionSource||introSilent)return;
 const offset=introStarted?ignitionOffset((performance.now()-start)/1000):0;if(offset===undefined)return;
 const source=audio.createBufferSource();source.buffer=ignitionBuffer;source.connect(audioGain);
 ignitionSource=source;source.onended=()=>{source.disconnect();if(ignitionSource===source)ignitionSource=null;playDing();};
 try{source.start(audio.currentTime,offset);ignitionOffsetSeconds=offset;lightClickPlayed=true;beginIntro(false);}
 catch(e){stopIgnition();beginIntro(true);}
}
function triggerLightSwitch(t){if(!lightClickTriggered&&introStarted&&t>=lightClickTime()){lightClickTriggered=true;canvas.dataset.ignitionState='flashed';}if(dingPending&&t>=ignitionDuration)playDing();}
const dingRate=24000,dingGap=.14;
let dingClip=null,dingJob=null,dingBuffer=null,dingSource=null,resumeJob=null;
function prepareDing(type=dingType){if(disposed)return Promise.resolve(null);
if(dingClip?.type===type)return Promise.resolve(dingClip);
if(dingJob?.type===type)return dingJob.promise;
const partials=[[4500,.085,1.30],[4509,.025,.97],[6365,.033,.52],[8200,.017,.23],[10100,.008,.09]];
const delay=Math.round(dingGap*dingRate);
const singleLength=Math.ceil((Math.max(...partials.map(p=>p[2]))+.02)*dingRate);
const samples=new Float32Array(singleLength+delay);
const job={type,promise:null};dingJob=job;let i=0;
const modes=partials.map(([freq,amp,decay])=>{const w=2*Math.PI*freq/dingRate;return {sin:0,cos:1,sw:Math.sin(w),cw:Math.cos(w),amp,decay,attackStep:Math.exp(Math.log(amp/.0001)/(.0025*dingRate)),releaseStep:Math.exp(Math.log(.0001/amp)/((decay-.0025)*dingRate)),release:amp,gain:.0001}});
job.promise=new Promise(resolve=>{const channel=typeof MessageChannel==='function'?new MessageChannel():null;const close=()=>{if(channel){channel.port1.close();channel.port2.close()}};const schedule=()=>{if(channel)channel.port2.postMessage(0);else setTimeout(chunk,0)};if(channel)channel.port1.onmessage=chunk;function chunk(){
if(dingJob!==job){close();resolve(null);return;}
const end=Math.min(i+1024,singleLength);
for(;i<end;i++){const t=i/dingRate;let v=0;
for(const m of modes){if(t>=m.decay+.02)continue;const gain=t<.0025?m.gain:t<m.decay?m.release:.0001;v+=m.sin*gain;const next=m.sin*m.cw+m.cos*m.sw;m.cos=m.cos*m.cw-m.sin*m.sw;m.sin=next;if(t<.0025)m.gain*=m.attackStep;else if(t<m.decay)m.release*=m.releaseStep;}
samples[i]+=v;if(delay)samples[i+delay]+=v;}
if(i<singleLength){schedule();return;}close();
dingClip={type,samples};dingBuffer=null;dingJob=null;cacheAudioBuffer();resolve(dingClip);playDing();
}schedule();});return job.promise;
}
function stopDing(){if(dingSource){const source=dingSource;dingSource=null;try{source.stop()}catch(e){}source.disconnect();}}
function cacheAudioBuffer(){if(audio&&dingClip?.samples&&!dingBuffer){dingBuffer=audio.createBuffer(1,dingClip.samples.length,dingRate);dingBuffer.copyToChannel(dingClip.samples,0);dingClip.samples=null;}}
function ringBell(){if(!audio||audio.state!=='running'||dingClip?.type!==dingType)return false;
cacheAudioBuffer();if(!dingBuffer)return false;
stopDing();const source=audio.createBufferSource();dingSource=source;source.buffer=dingBuffer;source.connect(audioGain);source.onended=()=>{source.disconnect();if(dingSource===source)dingSource=null;};source.start();return true;
}
function playDing(){if(disposed||!introStarted||document.hidden||phase==='done'||!dingPending||dingPlayed||!audio||audio.state!=='running'||(performance.now()-start)/1000<ignitionDuration)return;try{if(ringBell()){dingPending=false;dingPlayed=true;}else prepareDing();}catch(e){dingPending=false;dingPlayed=true;console.warn('Audio facultatif indisponible',e);}}
const audioUnlock=$('audioUnlock'),audioSkip=$('audioSkip');
 function syncAudioState(){if(disposed)return;if(!audio){updateAudioControls();return;}try{if(audio.state==='running'){cacheAudioBuffer();prepareIgnition();tryIgnition();playDing();}else{stopIgnition();if(audio.state==='closed')beginIntro(true);}}catch(e){beginIntro(true);}updateAudioControls();}
 function unlockSound(event){if(disposed)return false;if(event?.composedPath?.().includes(audioSkip))return false;if(event?.isTrusted)requestIntroFallback();try{
 if(!audio){
  const lease=hooks.acquireAudio?.();if(!lease){beginIntro(true);return false;}
  audio=lease.context;audioRelease=lease.release;audioGain=audio.createGain();audioGain.gain.value=hooks.volume?.()??1;audioGain.connect(audio.destination);
  stopVolume=hooks.onVolume?.(value=>{if(audio&&audioGain)audioGain.gain.setTargetAtTime(value,audio.currentTime,.03);});
  audio.addEventListener('statechange',syncAudioState);if((hooks.volume?.()??1)===0)beginIntro(true);prepareIgnition();cacheAudioBuffer();
 }
 syncAudioState();if(audio.state==='running')return true;
 if(!resumeJob||(event?.isTrusted&&!event.repeat)||navigator.userActivation?.isActive){const job=audio.resume();resumeJob=job;job.then(syncAudioState,()=>{}).finally(()=>{if(resumeJob===job)resumeJob=null;});}return true;
 }catch(e){beginIntro(true);return false;}}
 function prepareStartupAudio(){if(disposed)return false;prepareDing();unlockSound();}
 for(const name of ['pointerdown','pointerup','keydown','touchend'])listen(window,name,unlockSound,{capture:true});
 listen(audioUnlock,'click',e=>{unlockSound(e);canvas.focus({preventScroll:true});});
 listen(audioSkip,'click',()=>{beginIntro(true);canvas.focus({preventScroll:true});});
 const loaderPanel=root.querySelector('.loaderPanel'),levelTitle=$('levelTitle');
function setLevelTitle(value){const text=String(value??'').trim().slice(0,100);levelTitle.textContent=text;levelTitle.title=text;levelTitle.hidden=!(text&&phase==='fly'&&illumination(elapsed).binary);}
setLevelTitle(config.levelTitle);
let lastReadySignal=null;
function updateReadySignal(){if(lastReadySignal===ready)return;lastReadySignal=ready;loaderPanel.classList.toggle('is-ready',ready);if(ready&&mode==='new'&&!dingPlayed){dingPending=true;playDing()}}
const tutoKeys=Array.from(root.querySelectorAll('.key[data-code]'));
let inputDirty=true;
function clearInputs(){keys.clear();touchKeys.clear();inputDirty=true;}
function syncKeys(){if(!inputDirty)return;inputDirty=false;for(const key of tutoKeys)key.classList.toggle('pressed',held(key.dataset.code));}
async function runLoadSteps(steps,{signal,budgetMs=3}={}){const iterator=steps[Symbol.iterator](),budget=clamp(Number(budgetMs)||3,1,6),channel=typeof MessageChannel==='function'?new MessageChannel():null;
const pause=()=>new Promise(resolve=>{if(!channel||document.hidden){setTimeout(resolve,0);return;}channel.port1.onmessage=resolve;channel.port2.postMessage(0);});
const check=()=>{if(signal?.aborted||disposed)throw new DOMException('Aborted','AbortError');};
try{check();if(!document.hidden)await new Promise(r=>requestAnimationFrame(()=>setTimeout(r,0)));else await pause();while(true){check();const begin=performance.now();do{check();const step=iterator.next();if(step.done)return;const result=step.value();if(result&&typeof result.then==='function')await result;}while(performance.now()-begin<budget);await pause();}}finally{if(channel){channel.port1.close();channel.port2.close();}}}
function dispose(){if(disposed)return false;flashGradient=null;disposed=true;phase='done';stopFrameLoop();listeners.abort();clearInputs();drag=null;stopDing();stopIgnition();clearIntroFallback();cancelIgnitionJob();dingJob=null;dingClip=dingBuffer=ignitionBuffer=null;stopVolume?.();stopVolume=null;if(audio){audio.removeEventListener('statechange',syncAudioState);audio=null;}audioGain?.disconnect();audioGain=null;audioRelease?.();audioRelease=null;rgbCache.clear();floorPaths.length=gridPaths.length=lampPaths.length=0;haloGradient=haloMatrix=null;shadowProjected=[];frameItems.length=0;for(const sprite of orbSprites)sprite.width=sprite.height=1;orbSprites.length=0;canvas.width=canvas.height=orbForeground.width=orbForeground.height=1;W=H=1;orbForeground.hidden=hud.hidden=true;return true;}
const api={setInputPaused(value){if(disposed)return;inputPaused=!!value;clearInputs();drag=null;},setLoreText(value){if(disposed)return;loreText.textContent=String(value??'');},config,unlockAudio:unlockSound,setLevelTitle,runLoadSteps,setFPS,reset,dispose,setQuality(mode='auto'){if(disposed||!['auto','normal','eco','min'].includes(mode))return false;profileMode=mode;quality(({auto:loadTier,normal:0,eco:1,min:2})[mode]);return true},getMetrics(){return {detailMode,haloMode,beamMode,haloActive,haloFills,width:W,height:H,profile:targetFPS(),fpsMode,loadTier,actualFps:frameGapMean?1000/frameGapMean:0,quality:profile,cacheHits,cacheMisses,gridSegments,gridUniqueVertices:gridVertices.length,ringDetailStep,originalSegments,shadowVertices:shadowShape.length,frames:frameCount,frameWakeups,frameTimers,meanCpuMs:cpuSum/Math.max(1,frameCount),maxCpuMs:cpuPeak,firstFrameMs:firstMs,elapsed,phase,ready,authorized,locked:!unlocked(),minimumReadySeconds:0,lightSeconds,lightClickTime:lightClickTime(),lightClickTriggered,lightClickPlayed,audioState:audio?.state??'not-created',switchPrepared:!!ignitionBuffer,ignitionPrepared:!!ignitionBuffer,ignitionStarted:lightClickPlayed,introStarted,introSilent,ignitionOffset:ignitionOffsetSeconds,ignitionFlashTime,ignitionPcmBytes:ignitionBuffer?ignitionBuffer.length*4:0,dingPrepared:!!dingBuffer||!!dingClip?.samples,dingPlayed,lightPower:bootLightPower(elapsed),orbFx,cubeRays,spriteBytes:orbSprites.length*128*128*4,foregroundBytes:orbForeground.width*orbForeground.height*4}},setLoadStatus({progress=0,stage='CHARGEMENT',lines=[]}={}){if(disposed)return;externalLoad={progress:clamp(Number(progress)||0,0,1),stage:String(stage),lines:Array.from(lines,String).slice(-5)};loaderDirty=true;updateLoaderPanel(elapsed)},authorizeStart(){if(authorized||phase!=='fly')return false;authorized=true;ready=true;updateInterface(elapsed);return true}};
function updateLoaderPanel(t){updateReadySignal();if(!loaderDirty&&lastLoaderReady===ready)return;lastLoaderReady=ready;loaderDirty=false;let lines=externalLoad?(externalLoad.lines.length?externalLoad.lines:[externalLoad.stage]):['[>>] Attente du moteur AGI-R'];if(ready)lines=[...lines,'[OK] Niveau prêt'];const output=lines.flatMap(line=>String(line).split(/\r?\n/)).slice(-3).join('\n');if(loaderLog.textContent!==output){const selection=(root.getSelection?root.getSelection():window.getSelection());if(selection&&!selection.isCollapsed&&loaderLog.contains(selection.anchorNode)){loaderDirty=true;return;}loaderLog.textContent=output;}}
function updateInterface(t,lit=illumination(t)){const active=phase==='fly',showNear=active&&lit.binary,anchor=active&&!hasMovedKeys&&!lit.binary&&t>=10?point([0,1.59,0]):null,showPrompt=anchor&&anchor[0]>=0&&anchor[0]<=W&&anchor[1]>=0&&anchor[1]<=H;if(lore.hidden===showNear)lore.hidden=!showNear;const hideTitle=!showNear||!levelTitle.textContent;if(levelTitle.hidden!==hideTitle)levelTitle.hidden=hideTitle;if(prompt.hidden===!!showPrompt)prompt.hidden=!showPrompt;if(showPrompt){const geom=cubeGeometry(t);let ymin=Infinity,ymax=-Infinity;for(const v of geom){const q=point(v);if(q){ymin=Math.min(ymin,q[1]);ymax=Math.max(ymax,q[1]);}}prompt.style.left=(anchor[0]/W*100)+'%';prompt.style.top=(anchor[1]/H*100)+'%';if(ymin!==Infinity){const h=(ymax-ymin)*viewportHeight/H;prompt.style.setProperty('--key-size',Math.max(1,h*.5).toFixed(2)+'px');}}syncKeys();const locked=!unlocked();if(body.classList.contains('boot-locked')!==locked)body.classList.toggle('boot-locked',locked);updateLoaderPanel(t);
if(showNear){updateHostPanel(t);const next=ready?'ready':mode==='over'?'recovery':'search';if(next!==loreState){loreState=next;loreProgress.hidden=ready||!externalLoad}if(!ready){if(loreProgress.hidden!==!externalLoad)loreProgress.hidden=!externalLoad;const progress=((externalLoad?externalLoad.progress:0)*100).toFixed(1)+'%';if(loreFill.style.width!==progress)loreFill.style.width=progress;}}else loreState='';}
let frameTimer=0,frameWakeups=0,frameTimers=0;
function stopFrameLoop(){if(frameTimer)clearTimeout(frameTimer);if(raf)cancelAnimationFrame(raf);frameTimer=raf=0;}
function scheduleFrame(){if(raf||frameTimer||phase==='done'||document.hidden)return;const wait=prevRender+1000/targetFPS()-performance.now()-1.5;if(wait>3){frameTimer=setTimeout(()=>{frameTimer=0;frameTimers++;if(phase!=='done'&&!document.hidden)raf=requestAnimationFrame(loop);},wait);}else raf=requestAnimationFrame(loop);}
function loop(now){raf=0;frameWakeups++;if(phase==='done'||document.hidden)return;const interval=1000/targetFPS();if(now-prevRender<interval-2){scheduleFrame();return;}const gap=Math.max(0,now-last),t=introStarted?Math.max(0,(now-start)/1000):0,dt=Math.min(.25,gap/1000,t);last=now;prevRender=Math.max(prevRender+interval,now-interval*.5);const b=performance.now();frameGapMean=frameGapMean?frameGapMean*.8+gap*.2:gap;
const steps=Math.max(1,Math.ceil(dt/.1)),step=dt/steps;for(let i=1;i<=steps;i++)update(step,t-dt+i*step);const lit=draw(t);updateInterface(t,lit);const cost=performance.now()-b;cpuSum+=cost;cpuPeak=Math.max(cpuPeak,cost);observeLoad(gap,cost,now);frameCount++;if(frameCount===1){firstMs=performance.now()-bootMountedAt;hooks.onFirstFrame?.()}if(diagnostics){const message=phase!=='fly'?'':ready?'CUBE SYNCHRONISÉ — APPROCHEZ':hit>.03?'CHAMP DE FORCE — SYNCHRONISATION EN COURS':'SYNCHRONISATION EN COURS';if(status.textContent!==message)status.textContent=message;}scheduleFrame();}
function reset(kind=config.mode){if(disposed)return false;stopDing();stopIgnition();clearIntroFallback();introStarted=introSilent=false;ignitionOffsetSeconds=null;canvas.dataset.ignitionState='waiting';stopFrameLoop();mode=kind;dingPending=false;dingPlayed=kind==='over';lightClickTriggered=lightClickPlayed=false;phase='fly';capture=null;delete canvas.dataset.orbClearance;delete canvas.dataset.orbAlpha;p.x=0;p.z=spawnZ;p.vx=p.vz=0;cam.yaw=0;cam.distance=3;hit=0;binarySince=null;hostStart=hostReadySince=null;lastHostStage=-1;authorized=false;transferNotified=false;externalLoad=null;loaderDirty=true;lastReadySignal=null;drag=null;ready=false;elapsed=0;loreState='';loadTier=0;if(profileMode==='auto')quality(0);lastQualityChange=performance.now();bootMountedAt=start=last=performance.now();prevRender=start;frameGapMean=0;frameCount=frameWakeups=frameTimers=0;cpuSum=cpuPeak=0;cacheHits=cacheMisses=0;pressure=stableFrames=0;measureStart=0;hasMovedKeys=false;clearInputs();end.hidden=true;hud.hidden=false;canvas.focus();draw(0);updateInterface(0);updateAudioControls();scheduleFrame();if(audio){if((hooks.volume?.()??1)===0)beginIntro(true);syncAudioState()}}
listen(window,'keydown',e=>{if(e.ctrlKey||e.metaKey||e.altKey||e.target===loaderLog||e.target instanceof HTMLSelectElement||e.target instanceof HTMLInputElement||e.target instanceof HTMLButtonElement)return;if(controls.has(e.code)){e.preventDefault();if(unlocked()){hasMovedKeys=true;if(!keys.has(e.code)){keys.add(e.code);inputDirty=true;}}}});
listen(window,'keyup',e=>{if(keys.delete(e.code))inputDirty=true;});listen(window,'blur',()=>{clearInputs();drag=null});for(const key of tutoKeys){listen(key,'pointerdown',e=>{if(!unlocked()||e.button!==0)return;e.preventDefault();key.setPointerCapture(e.pointerId);touchKeys.set(e.pointerId,key.dataset.code);inputDirty=true;hasMovedKeys=true;canvas.focus({preventScroll:true})});for(const ev of ['pointerup','pointercancel','lostpointercapture'])listen(key,ev,e=>{if(touchKeys.delete(e.pointerId))inputDirty=true;});listen(key,'contextmenu',e=>e.preventDefault())}
listen(canvas,'pointerdown',e=>{if(!unlocked()||(e.button!==0&&e.button!==1)||drag!==null)return;e.preventDefault();canvas.focus({preventScroll:true});drag={id:e.pointerId,x:e.clientX};canvas.setPointerCapture(e.pointerId)});listen(canvas,'pointermove',e=>{if(drag===null||drag.id!==e.pointerId||phase!=='fly')return;cam.yaw=(cam.yaw-(e.clientX-drag.x)*.007)%TAU;drag.x=e.clientX});for(const ev of ['pointerup','pointercancel','lostpointercapture'])listen(canvas,ev,e=>{if(drag?.id===e.pointerId)drag=null});
listen(canvas,'wheel',e=>{e.preventDefault();if(unlocked())cam.distance=clamp(cam.distance*Math.exp(e.deltaY*.0015),1.4,5)},{passive:false});listen(canvas,'contextmenu',e=>e.preventDefault());listen(window,'resize',()=>{if(phase!=='done'){resizePending=true;scheduleFrame()}});listen(document,'visibilitychange',()=>{clearInputs();drag=null;if(document.hidden){stopFrameLoop();stopIgnition();stopDing()}else if(phase!=='done'&&!raf){last=prevRender=performance.now();frameGapMean=0;scheduleFrame();syncAudioState()}});
resize();reset();setTimeout(prepareStartupAudio,0);
return api;
}
