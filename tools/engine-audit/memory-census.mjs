// Memory census (docs/engine/low-resource/09): opens Lab scenes in headless Chromium and counts
// what the page really allocates, read from the WebGL calls themselves and not from the engine's
// own estimate: textures (by size and format), vertex and index buffers, renderbuffers, the
// drawing buffer of the canvas, 2D canvases still alive, and the JavaScript heap after a
// collection (objects, and backing stores of typed arrays).
//
//   npm run build && node tools/engine-audit/memory-census.mjs [label] [--scenes reveil,hangar] [--profiles eco,normal,fluid] [--bd 0|1] [--query a=b] [--cycle 3]
//
// GPU figures are bytes asked of the driver (texels × bytes of the internal format, mip chain
// included); a driver may pad or keep copies. They compare variants, they qualify no hardware.
import { chromium } from '@playwright/test';
import { spawn, execSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { fixedResolution } from './fixed-resolution.mjs';

const args = process.argv.slice(2);
const option = (name, fallback) => {
  const index = args.indexOf(`--${name}`);
  return index >= 0 ? args[index + 1] : fallback;
};
const label = args[0] && !args[0].startsWith('--') ? args[0] : 'courant';
const scenes = option('scenes', 'reveil,bureaux,laboratoire,hangar,lumieres,galerie-kit').split(',');
const profiles = option('profiles', 'eco,normal,fluid').split(',');
const comic = option('bd');
const extra = option('query', '');
const port = Number(option('port', 4181));
const base = `http://127.0.0.1:${port}/AGI-R/`;

const server = spawn(process.execPath, ['node_modules/vite/bin/vite.js', 'preview', '--host', '127.0.0.1', '--port', String(port), '--strictPort'], { stdio: 'ignore' });
const stop = () => { try { server.kill(); } catch { /* already gone */ } };
process.on('exit', stop);
for (let attempt = 0; ; attempt++) {
  try {
    if ((await fetch(base)).ok) break;
  } catch { /* not listening yet */ }
  if (attempt > 100) throw new Error('Le serveur de prévisualisation ne répond pas (npm run build d’abord).');
  await new Promise(resolve => setTimeout(resolve, 100));
}

/** Runs in the page before any script: a ledger of live WebGL allocations, per context. */
function ledger() {
  const GL = WebGL2RenderingContext;
  // Bytes per texel of the internal formats the engine and Three.js use.
  const texel = new Map([
    [GL.RGBA8, 4], [GL.SRGB8_ALPHA8, 4], [GL.RGB8, 4], [GL.SRGB8, 4], [GL.RGBA, 4], [GL.RGB, 4], [GL.R8, 1], [GL.RG8, 2], [GL.LUMINANCE, 1], [GL.ALPHA, 1],
    [GL.RGBA16F, 8], [GL.RGB16F, 8], [GL.RGBA32F, 16], [GL.R16F, 2], [GL.R32F, 4], [GL.RG16F, 4], [GL.RG32F, 8], [GL.R11F_G11F_B10F, 4],
    [GL.DEPTH_COMPONENT16, 2], [GL.DEPTH_COMPONENT24, 4], [GL.DEPTH_COMPONENT32F, 4], [GL.DEPTH24_STENCIL8, 4], [GL.DEPTH32F_STENCIL8, 8], [GL.DEPTH_COMPONENT, 4], [GL.DEPTH_STENCIL, 4],
    [GL.RGBA4, 2], [GL.RGB565, 2], [GL.RGB5_A1, 2], [GL.STENCIL_INDEX8, 1],
  ]);
  const names = new Map();
  for (const key of Object.getOwnPropertyNames(GL)) if (texel.has(GL[key]) && !names.has(GL[key])) names.set(GL[key], key);
  const contexts = [];
  const canvases2d = [];
  Object.defineProperty(window, '__memoryLedger', { value: { contexts, canvases2d, peak: 0 } });
  const stateOf = new WeakMap();
  const state = gl => {
    let found = stateOf.get(gl);
    if (!found) {
      found = { gl, textures: new Map(), buffers: new Map(), renderbuffers: new Map(), unit: 0, bound: new Map(), buffer: new Map(), renderbuffer: null, vaoIndex: new WeakMap(), vao: null };
      stateOf.set(gl, found);
      contexts.push(found);
    }
    return found;
  };
  const live = () => {
    let total = 0;
    for (const context of contexts) {
      for (const texture of context.textures.values()) total += texture.bytes;
      for (const bytes of context.buffers.values()) total += bytes;
      for (const item of context.renderbuffers.values()) total += item.bytes;
    }
    if (total > window.__memoryLedger.peak) window.__memoryLedger.peak = total;
  };
  const proto = GL.prototype;
  const wrap = (name, before) => {
    const original = proto[name];
    proto[name] = function (...rest) {
      const result = original.apply(this, rest);
      try { before(state(this), rest, result); } catch { /* census only */ }
      return result;
    };
  };
  const face = target => target >= GL.TEXTURE_CUBE_MAP_POSITIVE_X && target <= GL.TEXTURE_CUBE_MAP_NEGATIVE_Z;
  const key = target => face(target) ? GL.TEXTURE_CUBE_MAP : target;
  const current = (context, target) => context.textures.get(context.bound.get(`${context.unit}:${key(target)}`));
  wrap('createTexture', (context, _rest, texture) => context.textures.set(texture, { bytes: 0, levels: new Map(), mips: false, label: '' }));
  wrap('deleteTexture', (context, [texture]) => context.textures.delete(texture));
  wrap('activeTexture', (context, [unit]) => { context.unit = unit - GL.TEXTURE0; });
  wrap('bindTexture', (context, [target, texture]) => context.bound.set(`${context.unit}:${target}`, texture));
  const settle = (context, texture) => {
    let bytes = 0;
    for (const level of texture.levels.values()) bytes += level;
    // generateMipmap: the chain below the base level, a third more.
    if (texture.mips) bytes = Math.round(bytes * 4 / 3);
    texture.bytes = bytes;
    live();
  };
  const level = (context, target, mip, format, width, height, depth = 1) => {
    const texture = current(context, target);
    if (!texture) return;
    texture.levels.set(`${target}:${mip}`, width * height * depth * (texel.get(format) ?? 4));
    if (mip === 0) texture.label = `${width}×${height}${depth > 1 ? `×${depth}` : ''} ${names.get(format) ?? format}${key(target) === GL.TEXTURE_CUBE_MAP ? ' cube' : ''}`;
    settle(context, texture);
  };
  const sourceSize = source => [source.videoWidth ?? source.naturalWidth ?? source.width ?? source.displayWidth ?? 0, source.videoHeight ?? source.naturalHeight ?? source.height ?? source.displayHeight ?? 0];
  wrap('texImage2D', (context, rest) => {
    if (rest.length >= 9) level(context, rest[0], rest[1], rest[2], rest[3], rest[4]);
    else { const [width, height] = sourceSize(rest[5]); level(context, rest[0], rest[1], rest[2], width, height); }
  });
  wrap('texStorage2D', (context, [target, levels, format, width, height]) => {
    const faces = target === GL.TEXTURE_CUBE_MAP ? 6 : 1;
    const texture = current(context, target);
    if (!texture) return;
    for (let mip = 0; mip < levels; mip++) texture.levels.set(`s:${mip}`, Math.max(1, width >> mip) * Math.max(1, height >> mip) * faces * (texel.get(format) ?? 4));
    texture.label = `${width}×${height} ${names.get(format) ?? format}${faces > 1 ? ' cube' : ''}${levels > 1 ? ` ${levels} niveaux` : ''}`;
    texture.storage = true;
    settle(context, texture);
  });
  wrap('texStorage3D', (context, [target, levels, format, width, height, depth]) => {
    const texture = current(context, target);
    if (!texture) return;
    for (let mip = 0; mip < levels; mip++) texture.levels.set(`s:${mip}`, Math.max(1, width >> mip) * Math.max(1, height >> mip) * depth * (texel.get(format) ?? 4));
    texture.label = `${width}×${height}×${depth} ${names.get(format) ?? format}`;
    texture.storage = true;
    settle(context, texture);
  });
  wrap('texImage3D', (context, rest) => level(context, rest[0], rest[1], rest[2], rest[3], rest[4], rest[5]));
  wrap('generateMipmap', (context, [target]) => {
    const texture = current(context, target);
    if (!texture || texture.storage) return;
    texture.mips = true;
    settle(context, texture);
  });
  wrap('createBuffer', (context, _rest, buffer) => context.buffers.set(buffer, 0));
  wrap('deleteBuffer', (context, [buffer]) => context.buffers.delete(buffer));
  wrap('createVertexArray', (context, _rest, vao) => context.vaoIndex.set(vao, null));
  wrap('bindVertexArray', (context, [vao]) => { context.vao = vao; });
  wrap('bindBuffer', (context, [target, buffer]) => {
    // The index buffer binding belongs to the vertex array bound.
    if (target === GL.ELEMENT_ARRAY_BUFFER && context.vao) context.vaoIndex.set(context.vao, buffer);
    else context.buffer.set(target, buffer);
  });
  wrap('bufferData', (context, [target, data]) => {
    const buffer = target === GL.ELEMENT_ARRAY_BUFFER && context.vao ? context.vaoIndex.get(context.vao) : context.buffer.get(target);
    if (!buffer) return;
    context.buffers.set(buffer, typeof data === 'number' ? data : data?.byteLength ?? 0);
    live();
  });
  wrap('createRenderbuffer', (context, _rest, renderbuffer) => context.renderbuffers.set(renderbuffer, { bytes: 0, label: '' }));
  wrap('deleteRenderbuffer', (context, [renderbuffer]) => context.renderbuffers.delete(renderbuffer));
  wrap('bindRenderbuffer', (context, [, renderbuffer]) => { context.renderbuffer = renderbuffer; });
  wrap('renderbufferStorage', (context, [, format, width, height]) => {
    const item = context.renderbuffers.get(context.renderbuffer);
    if (!item) return;
    item.bytes = width * height * (texel.get(format) ?? 4);
    item.label = `${width}×${height} ${names.get(format) ?? format}`;
    live();
  });
  wrap('renderbufferStorageMultisample', (context, [, samples, format, width, height]) => {
    const item = context.renderbuffers.get(context.renderbuffer);
    if (!item) return;
    item.bytes = width * height * Math.max(1, samples) * (texel.get(format) ?? 4);
    item.label = `${width}×${height} ${names.get(format) ?? format} ×${samples}`;
    live();
  });
  // Listeners held by the window and the document: the ones a closed scene must have removed.
  const listeners = { size: 0 };
  window.__memoryLedger.listeners = listeners;
  const held = new Map();
  const slot = (target, type, options) => `${target === window ? 'w' : 'd'}:${type}:${(typeof options === 'boolean' ? options : options?.capture) ? 1 : 0}`;
  const add = EventTarget.prototype.addEventListener;
  const remove = EventTarget.prototype.removeEventListener;
  EventTarget.prototype.addEventListener = function (type, listener, options) {
    if ((this === window || this === document) && listener && !(typeof options === 'object' && options?.once)) {
      const key = slot(this, type, options);
      const set = held.get(key) ?? new Set();
      held.set(key, set);
      if (!set.has(listener)) { set.add(listener); listeners.size++; }
      const signal = typeof options === 'object' ? options?.signal : undefined;
      signal?.addEventListener('abort', () => { if (set.delete(listener)) listeners.size--; });
    }
    return add.call(this, type, listener, options);
  };
  EventTarget.prototype.removeEventListener = function (type, listener, options) {
    if ((this === window || this === document) && listener && held.get(slot(this, type, options))?.delete(listener)) listeners.size--;
    return remove.call(this, type, listener, options);
  };
  const getContext = HTMLCanvasElement.prototype.getContext;
  HTMLCanvasElement.prototype.getContext = function (type, ...rest) {
    const context = getContext.call(this, type, ...rest);
    if (type === '2d' && context) canvases2d.push(new WeakRef(this));
    return context;
  };
  window.__memoryReport = () => {
    const group = items => {
      const rows = new Map();
      for (const item of items) {
        const row = rows.get(item.label) ?? { label: item.label, count: 0, bytes: 0 };
        row.count++;
        row.bytes += item.bytes;
        rows.set(item.label, row);
      }
      return [...rows.values()].sort((a, b) => b.bytes - a.bytes);
    };
    const report = { contexts: [], canvases2d: { alive: 0, bytes: 0, largest: [] }, peak: window.__memoryLedger.peak };
    for (const context of contexts) {
      const gl = context.gl;
      if (gl.isContextLost()) continue;
      const attributes = gl.getContextAttributes();
      const samples = gl.getParameter(gl.SAMPLES);
      const pixels = gl.drawingBufferWidth * gl.drawingBufferHeight;
      // Colour (multisampled when asked, plus its resolved copy) and depth of the canvas itself.
      const drawing = pixels * 4 * (samples > 1 ? samples + 1 : 1) + (attributes.depth ? pixels * 4 * Math.max(1, samples) : 0);
      const textures = [...context.textures.values()];
      const buffers = [...context.buffers.values()];
      const renderbuffers = [...context.renderbuffers.values()];
      const sum = values => values.reduce((total, value) => total + value, 0);
      report.contexts.push({
        size: `${gl.drawingBufferWidth}×${gl.drawingBufferHeight}`, antialias: attributes.antialias, samples, drawing,
        textures: { count: textures.length, bytes: sum(textures.map(item => item.bytes)), groups: group(textures) },
        buffers: { count: buffers.length, bytes: sum(buffers) },
        renderbuffers: { count: renderbuffers.length, bytes: sum(renderbuffers.map(item => item.bytes)), groups: group(renderbuffers) },
      });
    }
    const sizes = [];
    for (const reference of canvases2d) {
      const canvas = reference.deref();
      if (!canvas) continue;
      report.canvases2d.alive++;
      report.canvases2d.bytes += canvas.width * canvas.height * 4;
      sizes.push(`${canvas.width}×${canvas.height}`);
    }
    const counts = new Map();
    for (const size of sizes) counts.set(size, (counts.get(size) ?? 0) + 1);
    report.canvases2d.largest = [...counts.entries()].map(([size, count]) => ({ size, count, bytes: count * size.split('×').reduce((a, b) => a * Number(b), 4) })).sort((a, b) => b.bytes - a.bytes).slice(0, 8);
    return report;
  };
}

const browser = await chromium.launch({
  executablePath: process.env.AGI_R_CHROMIUM || undefined,
  args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--enable-precise-memory-info', '--js-flags=--expose-gc'],
});
fixedResolution(browser);
const rows = [];
const cycles = Number(option('cycle', 0));
const mb = bytes => (bytes / 1048576).toFixed(1);
/** Collects twice, then reads the heap and the ledger of the page. */
async function measure(context, page) {
  const session = await context.newCDPSession(page);
  await session.send('HeapProfiler.enable');
  await session.send('HeapProfiler.collectGarbage');
  await session.send('HeapProfiler.collectGarbage');
  const heap = await session.send('Runtime.getHeapUsage');
  await session.detach();
  const report = await page.evaluate(() => window.__memoryReport());
  const gpu = report.contexts.reduce((total, item) => total + item.drawing + item.textures.bytes + item.buffers.bytes + item.renderbuffers.bytes, 0);
  return { heap, report, gpu };
}
const ready = page => page.waitForFunction(() => {
  const view = document.querySelector('canvas[data-robot-model]');
  return view?.dataset.shaderWarmup === 'done' && view.dataset.robotModel !== 'loading';
}, null, { timeout: 600_000 });
try {
  // `--cycle N`: one page, the scenes opened one after the other N times through the Lab's own
  // scene list. What a scene leaves behind shows as a rise from one round to the next.
  if (cycles > 0) {
    const context = await browser.newContext({ viewport: { width: 1280, height: 720 } });
    const page = await context.newPage();
    await page.addInitScript(ledger);
    await page.goto(`${base}?${[`page=studio`, `scene=${scenes[0]}`, comic ? `bd=${comic}` : '', extra].filter(Boolean).join('&')}`);
    await ready(page);
    for (let round = 0; round < cycles; round++) {
      for (const scene of scenes) {
        await page.evaluate(value => {
          const select = document.querySelector('[data-scene]');
          if (select.value === value) return;
          select.value = value;
          select.dispatchEvent(new Event('change', { bubbles: true }));
        }, scene);
        await page.waitForTimeout(800);
        await ready(page);
        await page.waitForTimeout(1500);
        const { heap, report, gpu } = await measure(context, page);
        const row = { round, scene, heapUsed: heap.usedSize, backing: heap.backingStorageSize ?? 0, gpu, peak: report.peak, contexts: report.contexts.length, textures: report.contexts.reduce((total, item) => total + item.textures.count, 0), buffers: report.contexts.reduce((total, item) => total + item.buffers.count, 0), canvases2d: report.canvases2d.alive, canvases2dBytes: report.canvases2d.bytes, listeners: await page.evaluate(() => window.__memoryLedger.listeners?.size ?? null) };
        rows.push(row);
        console.log(`tour ${round + 1} ${scene} : GPU ${mb(gpu)} Mo (pic ${mb(report.peak)}), ${row.textures} textures, ${row.buffers} tampons · tas JS ${mb(heap.usedSize)} Mo, tableaux ${mb(row.backing)} Mo · canevas 2D ${row.canvases2d} (${mb(row.canvases2dBytes)} Mo)`);
      }
    }
    await context.close();
  }
  for (const scene of cycles > 0 ? [] : scenes) {
    for (const profile of profiles) {
      const context = await browser.newContext({ viewport: { width: 1280, height: 720 } });
      try {
        const page = await context.newPage();
        await page.addInitScript(ledger);
        // A scene named `page:jouer` opens that page of the application instead of a Lab scene.
        const query = [scene.startsWith('page:') ? `page=${scene.slice(5)}` : `page=studio&scene=${scene}`, comic ? `bd=${comic}` : '', extra].filter(Boolean).join('&');
        await page.goto(`${base}?${query}`);
        await ready(page);
        const changed = await page.evaluate(value => {
          const select = document.querySelector('[data-profile]');
          if (!select || select.value === value) return false;
          select.value = value;
          select.dispatchEvent(new Event('change', { bubbles: true }));
          return true;
        }, profile);
        if (changed) { await page.waitForTimeout(500); await ready(page); }
        await page.waitForTimeout(2500);
        const { heap, report, gpu } = await measure(context, page);
        const data = await page.evaluate(() => ({ ...document.querySelector('canvas[data-robot-model]').dataset }));
        rows.push({ scene, profile, heap, report, shadowLights: data.shadowLights, shadowFilter: data.shadowFilter, outline: data.outline });
        const main = report.contexts.reduce((best, item) => !best || item.textures.bytes + item.buffers.bytes > best.textures.bytes + best.buffers.bytes ? item : best, undefined);
        console.log(`${scene} ${profile} : GPU ${mb(gpu)} Mo (${report.contexts.length} contexte(s) ; principal ${main.size}, textures ${mb(main.textures.bytes)}, tampons ${mb(main.buffers.bytes)}, renderbuffers ${mb(main.renderbuffers.bytes)}, canevas ${mb(main.drawing)}) · tas JS ${mb(heap.usedSize)} Mo, tableaux ${mb(heap.backingStorageSize ?? 0)} Mo · canevas 2D ${report.canvases2d.alive} (${mb(report.canvases2d.bytes)} Mo)`);
      } finally {
        await context.close();
      }
    }
  }
} finally {
  await browser.close();
  stop();
}

let commit = '';
try { commit = execSync('git rev-parse --short HEAD').toString().trim(); } catch { /* not a checkout */ }
mkdirSync('docs/engine/low-resource/data', { recursive: true });
const file = `docs/engine/low-resource/data/memory-${cycles > 0 ? 'cycle' : 'census'}-${label}.json`;
writeFileSync(file, `${JSON.stringify({ label, commit, bd: comic ?? 'défaut', query: extra, viewport: '1280×720', rows }, null, 1)}\n`);
console.log(`Écrit : ${file}`);
