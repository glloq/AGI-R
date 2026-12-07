// Low-resource study, lot X-SHADING (docs/engine/low-resource/05-backlog-experimentation.md):
// what does a pixel cost under each candidate lighting path, everything else being equal?
//
// A standalone page (nothing of `src/` is loaded, nothing of the engine is changed) draws one closed
// room — floor, ceiling and walls cut every 0.5 m as the engine cuts its static scenery, about forty
// pieces of furniture, one merged geometry, one draw call, one 256² albedo texture — under:
//
//   standard-L{0,2,3,6}  MeshStandardMaterial + hemisphere + light probe + n point lights (today's path;
//                        2, 3, 6 are the dynamic budgets of the Éco, Normal and Qualité profiles)
//   lambert-L3, phong-L3 the cheaper lit materials of Three.js, same lights
//   basic-baked          MeshBasicMaterial × vertex colours holding all the light, computed once
//   basic-styles4        the same, four switchable contributions per vertex weighted by one uniform
//                        (the « lightstyles » of Quake: lamps switched without a texture nor a new program)
//   lambert-hybrid-L1    baked contributions + one real point light (the robot's lamp) per pixel
//   standard-hybrid-L1   the same on MeshStandardMaterial
//
// Each frame ends with the read of one pixel, which makes the browser wait for the image (a
// deliberate stall, allowed here: a bench, never the game loop; `gl.finish()` does not wait in
// Chromium). A frame time is then the whole cost of its pixels. Variants are measured in
// alternated passes.
//
//   node tools/engine-audit/lowres-shading-bench.mjs [label] [--seconds 8] [--passes 3] [--sizes 1280x720,832x468]
//
// Headless Chromium rasterises on the CPU (SwiftShader): the figures are ratios between paths on one
// machine, they qualify no hardware (docs/03 : « NON QUALIFIÉ »). On a real integrated GPU the same
// page opens in a browser: http://127.0.0.1:<port>/?manual=1 (the server stays up with --serve).
import { chromium } from '@playwright/test';
import { execSync } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';

const args = process.argv.slice(2);
const option = (name, fallback) => {
  const index = args.indexOf(`--${name}`);
  return index >= 0 ? args[index + 1] : fallback;
};
const label = args[0] && !args[0].startsWith('--') ? args[0] : 'courant';
const seconds = Number(option('seconds', 8));
const passes = Number(option('passes', 3));
const sizes = option('sizes', '1280x720,832x468').split(',').map(size => size.split('x').map(Number));
const port = Number(option('port', 4188));

const PAGE = /* html */ `<!doctype html><meta charset="utf-8"><title>AGI-R — banc des chemins d'éclairage</title>
<style>html,body{margin:0;background:#111;color:#ddd;font:14px system-ui}canvas{display:block}pre{padding:8px}</style>
<canvas id="view"></canvas><pre id="out"></pre>
<script type="importmap">{"imports":{"three":"/three/three.module.js"}}</script>
<script type="module">
import * as T from 'three';

const canvas = document.getElementById('view');
const renderer = new T.WebGLRenderer({ canvas, antialias: false, powerPreference: 'default' });
renderer.setPixelRatio(1);
const gl = renderer.getContext();

// Deterministic generator (mulberry32): the room is the same at every run.
let seed = 20261207;
const random = () => { seed |= 0; seed = seed + 0x6d2b79f5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };

const ROOM = { x: 12, y: 3, z: 8 };
const LAMPS = [
  { position: [-3.5, 2.7, -1.5], color: [1.0, 0.86, 0.66], range: 7 },
  { position: [3.0, 2.7, 1.8], color: [0.72, 0.84, 1.0], range: 7 },
  { position: [0.5, 2.7, -3.0], color: [1.0, 0.95, 0.85], range: 6 },
  { position: [-4.5, 2.2, 2.6], color: [1.0, 0.55, 0.35], range: 5 },
  { position: [4.8, 2.2, -2.8], color: [0.6, 1.0, 0.7], range: 5 },
  { position: [1.5, 1.6, 3.2], color: [0.9, 0.9, 1.0], range: 4 },
];

// One soup of triangles: position, normal, uv (metres), no index (as the engine's kit).
const soup = { position: [], normal: [], uv: [] };
function quad(origin, u, v, normal, nu, nv) {
  // A rectangle cut in nu × nv cells: origin + s·u + t·v.
  for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) {
    const corner = (s, t) => [origin[0] + u[0] * s + v[0] * t, origin[1] + u[1] * s + v[1] * t, origin[2] + u[2] * s + v[2] * t];
    const s0 = i / nu, s1 = (i + 1) / nu, t0 = j / nv, t1 = (j + 1) / nv;
    const lu = Math.hypot(...u), lv = Math.hypot(...v);
    for (const [s, t] of [[s0, t0], [s1, t0], [s1, t1], [s0, t0], [s1, t1], [s0, t1]]) {
      soup.position.push(...corner(s, t)); soup.normal.push(...normal); soup.uv.push(s * lu, t * lv);
    }
  }
}
function box(cx, cy, cz, sx, sy, sz) {
  const x0 = cx - sx / 2, y0 = cy - sy / 2, z0 = cz - sz / 2;
  quad([x0, y0 + sy, z0 + sz], [sx, 0, 0], [0, 0, -sz], [0, 1, 0], 1, 1);
  quad([x0, y0, z0 + sz], [sx, 0, 0], [0, sy, 0], [0, 0, 1], 1, 1);
  quad([x0 + sx, y0, z0], [-sx, 0, 0], [0, sy, 0], [0, 0, -1], 1, 1);
  quad([x0 + sx, y0, z0 + sz], [0, 0, -sz], [0, sy, 0], [1, 0, 0], 1, 1);
  quad([x0, y0, z0], [0, 0, sz], [0, sy, 0], [-1, 0, 0], 1, 1);
}
const cells = length => Math.round(length / 0.5);
const hx = ROOM.x / 2, hz = ROOM.z / 2;
quad([-hx, 0, hz], [ROOM.x, 0, 0], [0, 0, -ROOM.z], [0, 1, 0], cells(ROOM.x), cells(ROOM.z));            // floor
quad([-hx, ROOM.y, -hz], [ROOM.x, 0, 0], [0, 0, ROOM.z], [0, -1, 0], cells(ROOM.x), cells(ROOM.z));      // ceiling
quad([-hx, 0, -hz], [ROOM.x, 0, 0], [0, ROOM.y, 0], [0, 0, 1], cells(ROOM.x), cells(ROOM.y));            // back wall
quad([hx, 0, hz], [-ROOM.x, 0, 0], [0, ROOM.y, 0], [0, 0, -1], cells(ROOM.x), cells(ROOM.y));            // front wall
quad([-hx, 0, hz], [0, 0, -ROOM.z], [0, ROOM.y, 0], [1, 0, 0], cells(ROOM.z), cells(ROOM.y));            // left wall
quad([hx, 0, -hz], [0, 0, ROOM.z], [0, ROOM.y, 0], [-1, 0, 0], cells(ROOM.z), cells(ROOM.y));            // right wall
for (let index = 0; index < 40; index++) {
  const sx = 0.4 + random() * 1.2, sy = 0.4 + random() * 1.4, sz = 0.4 + random() * 1.0;
  box((random() * 2 - 1) * (hx - 1), sy / 2, (random() * 2 - 1) * (hz - 1), sx, sy, sz);
}
const count = soup.position.length / 3;

// Light of one lamp at one vertex: Lambert × bounded falloff (1 − d²/r²)², no square root needed
// for the falloff itself. No occlusion here: the cost of a baked pixel does not depend on it.
function lampAt(lamp, index) {
  const px = soup.position[index * 3], py = soup.position[index * 3 + 1], pz = soup.position[index * 3 + 2];
  const dx = lamp.position[0] - px, dy = lamp.position[1] - py, dz = lamp.position[2] - pz;
  const d2 = dx * dx + dy * dy + dz * dz;
  const window = Math.max(1 - d2 / (lamp.range * lamp.range), 0);
  const cosine = Math.max((dx * soup.normal[index * 3] + dy * soup.normal[index * 3 + 1] + dz * soup.normal[index * 3 + 2]) / Math.sqrt(d2 || 1), 0);
  return cosine * window * window * 1.6;
}
const hemisphere = index => { const w = 0.5 * soup.normal[index * 3 + 1] + 0.5; return [0.10 + 0.16 * w, 0.11 + 0.17 * w, 0.13 + 0.19 * w]; };
const byte = value => Math.max(0, Math.min(255, Math.round(value * 255)));

/** Baked colours: the ambient term alone, or with the lamps listed added. Stored on 8 bits, half scale (light up to 2). */
function baked(lamps) {
  const data = new Uint8Array(count * 3);
  for (let index = 0; index < count; index++) {
    const light = hemisphere(index);
    for (const lamp of lamps) { const k = lampAt(lamp, index); light[0] += k * lamp.color[0]; light[1] += k * lamp.color[1]; light[2] += k * lamp.color[2]; }
    data[index * 3] = byte(light[0] / 2); data[index * 3 + 1] = byte(light[1] / 2); data[index * 3 + 2] = byte(light[2] / 2);
  }
  return new T.BufferAttribute(data, 3, true);
}
function style(lamp) {
  const data = new Uint8Array(count * 3);
  for (let index = 0; index < count; index++) { const k = lampAt(lamp, index); data[index * 3] = byte(k * lamp.color[0] / 2); data[index * 3 + 1] = byte(k * lamp.color[1] / 2); data[index * 3 + 2] = byte(k * lamp.color[2] / 2); }
  return new T.BufferAttribute(data, 3, true);
}

function geometry(extra) {
  const result = new T.BufferGeometry();
  result.setAttribute('position', new T.Float32BufferAttribute(soup.position, 3));
  result.setAttribute('normal', new T.Float32BufferAttribute(soup.normal, 3));
  result.setAttribute('uv', new T.Float32BufferAttribute(soup.uv, 2));
  for (const [name, attribute] of Object.entries(extra ?? {})) result.setAttribute(name, attribute);
  return result;
}

// A 256² albedo, as the engine's procedural surfaces: a tiled pattern with joints.
const albedo = (() => {
  const size = 256, paint = document.createElement('canvas');
  paint.width = paint.height = size;
  const context = paint.getContext('2d');
  context.fillStyle = '#b9b3a6'; context.fillRect(0, 0, size, size);
  for (let index = 0; index < 900; index++) { context.fillStyle = 'rgba(' + (120 + random() * 90 | 0) + ',' + (115 + random() * 90 | 0) + ',' + (105 + random() * 90 | 0) + ',0.22)'; context.fillRect(random() * size, random() * size, 2 + random() * 6, 2 + random() * 6); }
  context.strokeStyle = '#6f6a60'; context.lineWidth = 3;
  for (let line = 0; line <= size; line += 64) { context.beginPath(); context.moveTo(line, 0); context.lineTo(line, size); context.moveTo(0, line); context.lineTo(size, line); context.stroke(); }
  const texture = new T.CanvasTexture(paint);
  texture.wrapS = texture.wrapT = T.RepeatWrapping; texture.colorSpace = T.SRGBColorSpace;
  return texture;
})();

/** Adds the baked light as radiance: albedo × baked, beside what the real lights give. */
function hybrid(material, weights) {
  material.onBeforeCompile = shader => {
    shader.uniforms.agiWeights = weights;
    shader.vertexShader = 'attribute vec3 agiBase;\\nattribute vec3 agiS0;\\nattribute vec3 agiS1;\\nattribute vec3 agiS2;\\nuniform vec4 agiWeights;\\nvarying vec3 vAgiBaked;\\n' + shader.vertexShader
      .replace('#include <begin_vertex>', '#include <begin_vertex>\\n vAgiBaked = 2.0 * (agiBase + agiWeights.x * agiS0 + agiWeights.y * agiS1 + agiWeights.z * agiS2);');
    shader.fragmentShader = 'varying vec3 vAgiBaked;\\n' + shader.fragmentShader
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\\n totalEmissiveRadiance += diffuseColor.rgb * vAgiBaked;');
  };
  material.customProgramCacheKey = () => 'agi-hybrid';
  return material;
}

function lit(Material, lights, options = {}) {
  const scene = new T.Scene();
  scene.add(new T.HemisphereLight(0x9fb4d0, 0x40382e, 0.9));
  const probe = new T.LightProbe();
  probe.sh.coefficients[0].set(0.35, 0.36, 0.4); probe.sh.coefficients[1].set(0.05, 0.05, 0.06); probe.sh.coefficients[3].set(0.04, 0.03, 0.02);
  scene.add(probe);
  for (const lamp of LAMPS.slice(0, lights)) {
    const light = new T.PointLight(new T.Color(...lamp.color), 14, lamp.range, 2);
    light.position.set(...lamp.position);
    scene.add(light);
  }
  scene.add(new T.Mesh(geometry(), new Material({ map: albedo, ...options })));
  return { scene };
}

const VARIANTS = {
  'standard-L0': () => lit(T.MeshStandardMaterial, 0, { roughness: 0.85, metalness: 0 }),
  'standard-L2': () => lit(T.MeshStandardMaterial, 2, { roughness: 0.85, metalness: 0 }),
  'standard-L3': () => lit(T.MeshStandardMaterial, 3, { roughness: 0.85, metalness: 0 }),
  'standard-L6': () => lit(T.MeshStandardMaterial, 6, { roughness: 0.85, metalness: 0 }),
  'lambert-L3': () => lit(T.MeshLambertMaterial, 3),
  'phong-L3': () => lit(T.MeshPhongMaterial, 3, { shininess: 20 }),
  'basic-baked': () => {
    const scene = new T.Scene();
    scene.add(new T.Mesh(geometry({ color: baked(LAMPS.slice(0, 3)) }), new T.MeshBasicMaterial({ map: albedo, vertexColors: true })));
    return { scene };
  },
  'basic-styles4': () => {
    const scene = new T.Scene();
    const weights = { value: new T.Vector4(1, 1, 1, 0) };
    const material = new T.MeshBasicMaterial({ map: albedo, vertexColors: true });
    material.onBeforeCompile = shader => {
      shader.uniforms.agiWeights = weights;
      shader.vertexShader = 'attribute vec3 agiS0;\\nattribute vec3 agiS1;\\nattribute vec3 agiS2;\\nattribute vec3 agiS3;\\nuniform vec4 agiWeights;\\n' + shader.vertexShader
        .replace('#include <color_vertex>', '#include <color_vertex>\\n vColor.rgb = 2.0 * (color.rgb + agiWeights.x * agiS0 + agiWeights.y * agiS1 + agiWeights.z * agiS2 + agiWeights.w * agiS3);');
    };
    material.customProgramCacheKey = () => 'agi-styles4';
    scene.add(new T.Mesh(geometry({ color: baked([]), agiS0: style(LAMPS[0]), agiS1: style(LAMPS[1]), agiS2: style(LAMPS[2]), agiS3: style(LAMPS[3]) }), material));
    // A lamp switched every frame: the switch is one uniform, never a new program.
    return { scene, tick: frame => { weights.value.w = frame & 1; } };
  },
  'lambert-hybrid-L1': () => {
    const weights = { value: new T.Vector4(1, 1, 1, 0) };
    const scene = new T.Scene();
    const light = new T.PointLight(0xffffff, 10, 5, 2); light.position.set(0, 1.2, 1); scene.add(light);
    scene.add(new T.Mesh(geometry({ agiBase: baked([]), agiS0: style(LAMPS[0]), agiS1: style(LAMPS[1]), agiS2: style(LAMPS[2]) }), hybrid(new T.MeshLambertMaterial({ map: albedo }), weights)));
    return { scene };
  },
  'standard-hybrid-L1': () => {
    const weights = { value: new T.Vector4(1, 1, 1, 0) };
    const scene = new T.Scene();
    const light = new T.PointLight(0xffffff, 10, 5, 2); light.position.set(0, 1.2, 1); scene.add(light);
    scene.add(new T.Mesh(geometry({ agiBase: baked([]), agiS0: style(LAMPS[0]), agiS1: style(LAMPS[1]), agiS2: style(LAMPS[2]) }), hybrid(new T.MeshStandardMaterial({ map: albedo, roughness: 0.85, metalness: 0 }), weights)));
    return { scene };
  },
};

const camera = new T.PerspectiveCamera(60, 16 / 9, 0.1, 50);
const pixel = new Uint8Array(4);
const built = new Map();
function variant(name) {
  if (!built.has(name)) built.set(name, VARIANTS[name]());
  return built.get(name);
}
function frame(entry, index) {
  // A slow turn inside the room: every pixel is covered by a wall, the floor or the ceiling.
  const angle = index * 0.013;
  camera.position.set(Math.cos(angle) * 2.2, 1.45, Math.sin(angle) * 1.6);
  camera.lookAt(Math.cos(angle + 2.4) * 5, 1.1, Math.sin(angle + 2.4) * 3.5);
  entry.tick?.(index);
  renderer.render(entry.scene, camera);
  gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixel);
}

window.agiBench = {
  variants: Object.keys(VARIANTS),
  triangles: count / 3,
  renderer: (() => { const info = gl.getExtension('WEBGL_debug_renderer_info'); return info ? gl.getParameter(info.UNMASKED_RENDERER_WEBGL) : 'inconnu'; })(),
  /** Frame times (ms) of one variant for \`seconds\`, after a warm-up of \`warm\` seconds. */
  run(name, width, height, seconds, warm) {
    renderer.setSize(width, height, false);
    camera.aspect = width / height; camera.updateProjectionMatrix();
    const entry = variant(name);
    let index = 0;
    for (const until = performance.now() + warm * 1000; performance.now() < until;) frame(entry, index++);
    const times = [];
    for (const until = performance.now() + seconds * 1000; performance.now() < until;) {
      const started = performance.now();
      frame(entry, index++);
      times.push(performance.now() - started);
    }
    const info = renderer.info;
    return { times, calls: info.render.calls, triangles: info.render.triangles, programs: info.programs.length };
  },
};
if (new URLSearchParams(location.search).has('manual')) {
  // On real hardware: each variant for 5 s after 1 s, in the page, results in the page.
  const out = document.getElementById('out');
  const rows = [];
  for (const name of Object.keys(VARIANTS)) {
    const { times } = window.agiBench.run(name, 1280, 720, 5, 1);
    times.sort((a, b) => a - b);
    rows.push(name.padEnd(22) + ' médiane ' + times[times.length >> 1].toFixed(2) + ' ms · p95 ' + times[Math.floor(times.length * 0.95)].toFixed(2) + ' ms');
    out.textContent = window.agiBench.renderer + '\\n' + rows.join('\\n');
    await new Promise(resolve => setTimeout(resolve, 50));
  }
}
</script>`;

const server = createServer((request, response) => {
  const url = new URL(request.url, 'http://localhost');
  if (url.pathname === '/') return response.writeHead(200, { 'content-type': 'text/html; charset=utf-8' }).end(PAGE);
  const match = /^\/three\/(three\.(?:module|core)\.js)$/.exec(url.pathname);
  if (match) return response.writeHead(200, { 'content-type': 'text/javascript' }).end(readFileSync(`node_modules/three/build/${match[1]}`));
  response.writeHead(404).end();
});
await new Promise(resolve => server.listen(port, '127.0.0.1', resolve));
if (args.includes('--serve')) {
  console.log(`Banc servi sur http://127.0.0.1:${port}/?manual=1 (Ctrl+C pour arrêter).`);
  await new Promise(() => {});
}

const browser = await chromium.launch({
  executablePath: process.env.AGI_R_CHROMIUM || undefined,
  args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
});
const quantile = (sorted, share) => sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * share))];
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  page.on('pageerror', error => { console.error(`Erreur de page : ${error.message}`); process.exit(1); });
  await page.goto(`http://127.0.0.1:${port}/`);
  await page.waitForFunction(() => window.agiBench);
  const { variants, triangles, renderer } = await page.evaluate(() => ({ variants: window.agiBench.variants, triangles: window.agiBench.triangles, renderer: window.agiBench.renderer }));
  const rows = [];
  for (const [width, height] of sizes) {
    const samples = Object.fromEntries(variants.map(name => [name, []]));
    let counters = {};
    for (let pass = 0; pass < passes; pass++) {
      // Alternated order: a drift of the machine during the run spreads over every variant.
      const order = pass % 2 ? [...variants].reverse() : variants;
      for (const name of order) {
        const result = await page.evaluate(([variant, w, h, s]) => window.agiBench.run(variant, w, h, s, 1), [name, width, height, seconds]);
        const sorted = result.times.sort((a, b) => a - b);
        samples[name].push({ frames: sorted.length, p50: quantile(sorted, 0.5), p95: quantile(sorted, 0.95), p99: quantile(sorted, 0.99), over50: sorted.filter(time => time > 50).length });
        counters[name] = { calls: result.calls, triangles: result.triangles, programs: result.programs };
      }
    }
    const reference = samples['standard-L3'].map(sample => sample.p50).sort((a, b) => a - b)[passes >> 1];
    for (const name of variants) {
      const medians = samples[name].map(sample => sample.p50).sort((a, b) => a - b);
      const p50 = medians[passes >> 1];
      rows.push({
        size: `${width}x${height}`, variant: name, p50: Number(p50.toFixed(2)),
        spread: Number(((medians[medians.length - 1] - medians[0]) / p50 * 100).toFixed(1)),
        p95: Number(Math.max(...samples[name].map(sample => sample.p95)).toFixed(2)),
        p99: Number(Math.max(...samples[name].map(sample => sample.p99)).toFixed(2)),
        over50: samples[name].reduce((sum, sample) => sum + sample.over50, 0),
        frames: samples[name].reduce((sum, sample) => sum + sample.frames, 0),
        relative: Number((p50 / reference).toFixed(3)), ...counters[name],
      });
    }
  }
  let commit = 'inconnu';
  try { commit = execSync('git rev-parse --short HEAD').toString().trim(); } catch { /* not a checkout */ }
  mkdirSync('docs/engine/low-resource/data', { recursive: true });
  const file = `docs/engine/low-resource/data/shading-bench${label === 'courant' ? '' : `-${label}`}.json`;
  writeFileSync(file, JSON.stringify({
    label, date: new Date().toISOString(), commit, renderer, seconds, passes, triangles,
    qualification: 'NON QUALIFIÉ (rendu logiciel, sans tête) : rapports entre chemins, pas des cadences',
    note: 'p50 = médiane des médianes de passe (ms par image, attente de l’image comprise) ; spread = écart entre passes en % ; relative = p50 / p50 de standard-L3 à la même taille.',
    rows,
  }, null, 1) + '\n');
  console.log(`${renderer} · ${triangles} triangles · ${passes} passes de ${seconds} s`);
  for (const row of rows) console.log(`${row.size.padEnd(9)} ${row.variant.padEnd(20)} p50 ${String(row.p50).padStart(7)} ms  ±${String(row.spread).padStart(5)} %  p95 ${String(row.p95).padStart(7)}  ×${row.relative}  >50 ms : ${row.over50}/${row.frames}`);
  console.log(`→ ${file}`);
} finally {
  await browser.close();
  server.close();
}
