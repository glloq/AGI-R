#!/usr/bin/env node
/**
 * Épaves de R-01 : des GLB de greg (2027-01-02) aux objets du kit (src/rendering/kit/wrecks/*.ts).
 * Voir docs/258.
 *
 *   node tools/r01-epaves/convert.mjs
 *
 * 1. L'avant passe de −Z à +Z (règle du kit).
 * 2. Le kit ne dessine qu'un côté des faces, les GLB les deux : l'épave est regardée d'un grand nombre
 *    de directions ; une face jamais vue s'en va, une face vue de dos est retournée, une tôle vue des
 *    deux côtés est doublée.
 * 3. Les triangles sont ramenés au budget de `MODELS`, les arêtes de couleur gardées.
 * 4. Points en entiers dans la boîte du modèle, une couleur par triangle ; le jaune de R-01 est à part :
 *    il prend la couleur de l'objet.
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { MeshoptSimplifier } from 'meshoptimizer';

/** Fichier, nom du module, triangles au plus. */
const MODELS = [
  ['R01-01-decapite', 'headless', 2000], ['R01-02-renverse', 'tipped', 2000], ['R01-03-eventre', 'gutted', 2000],
  ['R01-04-ecrase', 'crushed', 2000], ['R01-05-demembre', 'scattered', 2000],
  ['R01-06-tete', 'head', 600], ['R01-07-chenille', 'track', 500], ['R01-08-bras', 'arm', 400],
  ['R01-09-chassis', 'chassis', 900], ['R01-10-batterie', 'battery', 72],
  ['R01-11-retourne', 'overturned', 2000], ['R01-12-dechenille', 'trackless', 2000], ['R01-13-calcine', 'burnt', 2000],
  ['R01-14-corrosion', 'rusted', 2000], ['R01-15-sectionne', 'halved', 2000], ['R01-16-levage-bloque', 'raised', 2000],
  ['R01-17-capot-ouvert', 'opened', 2000], ['R01-18-impact-lateral', 'side-hit', 2000], ['R01-19-avant-enfonce', 'front-hit', 2000],
  ['R01-20-amas-rebut', 'heap', 2400],
];
const OUT = 'src/rendering/kit/wrecks';
const VIEWS = 400, PIXELS = 300;
/** Une face compte à partir de ce nombre de points vus, toutes vues confondues. */
const SEEN = 6;

const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const unit = a => { const l = Math.hypot(...a) || 1; return a.map(v => v / l); };

function read(name) {
  const file = readFileSync(`tools/r01-epaves/${name}.glb`);
  const length = file.readUInt32LE(12);
  const json = JSON.parse(file.subarray(20, 20 + length).toString());
  const bin = file.subarray(28 + length);
  const scale = json.nodes[0].scale[0];
  const { attributes, indices } = json.meshes[0].primitives[0];
  const accessor = (index, size, width, get, max) => {
    const a = json.accessors[index], view = json.bufferViews[a.bufferView];
    const stride = view.byteStride ?? size * width;
    return Array.from({ length: a.count }, (_, i) => Array.from({ length: size }, (_, k) => get.call(bin, (view.byteOffset ?? 0) + i * stride + k * width) / max));
  };
  const position = accessor(attributes.POSITION, 3, 2, bin.readInt16LE, 32767).map(([x, y, z]) => [-x * scale, y * scale, -z * scale]);
  const color = accessor(attributes.COLOR_0, 4, 1, bin.readUInt8, 255).map(c => c.slice(0, 3));
  const index = accessor(indices, 1, 2, bin.readUInt16LE, 1).flat();
  const triangles = [];
  for (let i = 0; i < index.length; i += 3) {
    const [a, b, c] = index.slice(i, i + 3);
    triangles.push({ p: [position[a], position[b], position[c]], c: [0, 1, 2].map(k => (color[a][k] + color[b][k] + color[c][k]) / 3) });
  }
  return triangles;
}

/** Points de chaque face vus de face et de dos, l'objet regardé de tout autour (jusqu'à 35° par-dessous). */
function look(triangles) {
  const front = new Uint32Array(triangles.length), back = new Uint32Array(triangles.length);
  const radius = Math.max(...triangles.flatMap(t => t.p.map(p => Math.hypot(...p))));
  for (let v = 0; v < VIEWS; v++) {
    const up = 1 - (v + 0.5) / VIEWS * 1.57, turn = v * 2.399963;
    const flat = Math.sqrt(1 - up * up);
    const w = [flat * Math.cos(turn), up, flat * Math.sin(turn)];
    const u = unit(cross([0, 1, 0], w)), h = cross(w, u);
    const depth = new Float32Array(PIXELS * PIXELS).fill(-Infinity), id = new Int32Array(PIXELS * PIXELS).fill(-1);
    triangles.forEach(({ p }, t) => {
      const [a, b, c] = p.map(q => [(dot(q, u) / radius + 1) * PIXELS / 2, (dot(q, h) / radius + 1) * PIXELS / 2, dot(q, w)]);
      const area = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
      if (Math.abs(area) < 1e-9) return;
      const range = k => [Math.max(0, Math.ceil(Math.min(a[k], b[k], c[k]) - 0.5)), Math.min(PIXELS - 1, Math.floor(Math.max(a[k], b[k], c[k]) - 0.5))];
      const [x0, x1] = range(0), [y0, y1] = range(1);
      for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
        const px = x + 0.5, py = y + 0.5;
        const wb = ((px - a[0]) * (c[1] - a[1]) - (py - a[1]) * (c[0] - a[0])) / area;
        const wc = ((b[0] - a[0]) * (py - a[1]) - (b[1] - a[1]) * (px - a[0])) / area;
        if (wb < 0 || wc < 0 || wb + wc > 1) continue;
        const z = a[2] + wb * (b[2] - a[2]) + wc * (c[2] - a[2]), at = y * PIXELS + x;
        if (z > depth[at]) { depth[at] = z; id[at] = area > 0 ? t : t + triangles.length; }
      }
    });
    for (const t of id) if (t >= 0) { if (t < triangles.length) front[t]++; else back[t - triangles.length]++; }
  }
  return { front, back };
}

/** Une tôle doublée est séparée de ce nombre de mètres : sans cela, la simplification mêle ses deux côtés. */
const SHEET = 0.0008;

function oneSided(triangles) {
  const { front, back } = look(triangles);
  const sides = triangles.map((_, t) => [front[t], back[t]].map(seen => seen >= SEEN && seen > 0.06 * (front[t] + back[t])));
  const key = p => p.map(v => Math.round(v * 2e4)).join();
  const normals = new Map();
  triangles.forEach(({ p }, t) => {
    if (!sides[t][0] || !sides[t][1]) return;
    const n = cross(p[1].map((v, k) => v - p[0][k]), p[2].map((v, k) => v - p[0][k]));
    for (const q of p) normals.set(key(q), (normals.get(key(q)) ?? [0, 0, 0]).map((v, k) => v + n[k]));
  });
  const behind = q => { const n = unit(normals.get(key(q))); return q.map((v, k) => v - n[k] * SHEET); };
  return triangles.flatMap(({ p: [a, b, c], c: color }, t) => {
    const [seen, turned] = sides[t];
    if (seen && turned) return [{ p: [a, b, c], c: color }, { p: [a, c, b].map(behind), c: color }];
    return seen ? [{ p: [a, b, c], c: color }] : turned ? [{ p: [a, c, b], c: color }] : [];
  });
}

/** sRGB `#rrggbb` d'une couleur linéaire, sur une grille assez fine pour que l'œil ne voie rien. */
const toHex = c => '#' + c.map(v => Math.round(Math.round((v <= 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055) * 42) / 42 * 255).toString(16).padStart(2, '0')).join('');
/** Le jaune de la carrosserie, propre ou terni. */
const isPaint = ([r, g, b]) => r > 0.2 && g > 0.35 * r && g < 0.8 * r && b < 0.25 * r;

function simplify(triangles, most) {
  if (triangles.length <= most) return triangles;
  const points = new Map(), position = [], color = [], index = [];
  for (const { p, c } of triangles) for (const q of p) {
    const key = [...q.map(v => Math.round(v * 2e4)), toHex(c)].join();
    let at = points.get(key);
    if (at === undefined) { points.set(key, at = position.length / 3); position.push(...q); color.push(...c); }
    index.push(at);
  }
  const [kept, error] = MeshoptSimplifier.simplifyWithAttributes(new Uint32Array(index), new Float32Array(position), 3, new Float32Array(color), 3, [0.1, 0.1, 0.1], null, most * 3, 1, ['Permissive']);
  console.log(`  écart ${(error * 100).toFixed(1)} % de la taille`);
  const at = i => position.slice(i * 3, i * 3 + 3);
  const out = [];
  for (let i = 0; i < kept.length; i += 3) out.push({ p: [at(kept[i]), at(kept[i + 1]), at(kept[i + 2])], c: color.slice(kept[i] * 3, kept[i] * 3 + 3) });
  return out;
}

await MeshoptSimplifier.ready;
mkdirSync(OUT, { recursive: true });
for (const [file, name, most] of MODELS) {
  const source = read(file);
  const seen = oneSided(source);
  const triangles = simplify(seen, most);
  const all = triangles.flatMap(t => t.p);
  const min = [0, 1, 2].map(k => Math.min(...all.map(p => p[k]))), max = [0, 1, 2].map(k => Math.max(...all.map(p => p[k])));
  const size = max.map((v, k) => v - min[k]);
  const paints = triangles.filter(t => isPaint(t.c)).map(t => dot(t.c, [0.3, 0.6, 0.1])).sort((a, b) => a - b);
  const clean = paints[Math.floor(paints.length * 0.9)] ?? 1;
  const groups = new Map();
  for (const { p, c } of triangles) {
    // La peinture : une part de la couleur de l'objet, pour garder les taches et les creux.
    const key = isPaint(c) ? `paint${Math.min(10, Math.max(1, Math.round(dot(c, [0.3, 0.6, 0.1]) / clean * 10)))}` : toHex(c);
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(...p.flatMap(q => q.map((v, k) => Math.round((v - min[k]) / size[k] * 1000) - 500)));
  }
  const lines = [...groups].sort((a, b) => b[1].length - a[1].length).map(([key, list]) => `  '${key}': [${list.join(',')}],`);
  writeFileSync(`${OUT}/${name}.ts`, `// Généré par tools/r01-epaves/convert.mjs depuis ${file}.glb : ne pas éditer.
/** ${triangles.length} triangles (${source.length} dans le GLB), en millièmes de la boîte, 9 nombres par triangle, par couleur ; \`paintN\` : N dixièmes de la couleur de l'objet. */
export const size = [${size.map(v => v.toFixed(3)).join(', ')}] as const;
export const facets: Readonly<Record<string, readonly number[]>> = {
${lines.join('\n')}
};
`);
  console.log(name, source.length, '→ vus', seen.length, '→', triangles.length, 'taille', size.map(v => v.toFixed(3)).join(' × '), groups.size, 'couleurs');
}
