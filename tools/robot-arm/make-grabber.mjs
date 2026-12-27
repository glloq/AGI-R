#!/usr/bin/env node
/**
 * Bras de déshabillage (SORTIE-4, docs/189) : le bras jaune du jeu avec un outil à la taille de la
 * camisole de R-01, au lieu de ses deux petits doigts.
 *
 *   node tools/robot-arm/make-grabber.mjs [public/robot/agi-r-bras.glb] [public/robot/agi-r-bras-pince.glb]
 *
 * Le corps du bras est repris tel quel (mêmes nœuds, mêmes liaisons). Au poignet, `pivot_outil`
 * tourne sur lui-même (axe y) et porte une traverse ; deux mâchoires y coulissent l'une vers
 * l'autre (axe z). Cotes en mètres du fichier : « Retrait de la camisole » pose le bras
 * à l'échelle 0,5, où les mâchoires fermées laissent les 27,7 cm de la camisole.
 * Affiche l'identifiant à écrire dans src/content/bundled-models.ts.
 */
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';

const [source = 'public/robot/agi-r-bras.glb', output = 'public/robot/agi-r-bras-pince.glb'] = process.argv.slice(2);
const file = readFileSync(source);
const length = file.readUInt32LE(12);
const gltf = JSON.parse(file.subarray(20, 20 + length).toString('utf8'));
const old = file.subarray(28 + length, 28 + length + file.readUInt32LE(20 + length));
const named = name => gltf.nodes.findIndex(node => node.name === name);
const material = name => gltf.materials.findIndex(item => item.name === name);
const YELLOW = material('Jaune');
const DARK = material('Anthracite');

// The kept meshes: everything but the two fingers. Their buffer views are copied one by one.
const chunks = [];
let size = 0;
const views = [];
const accessors = [];
const push = (bytes, target) => {
  views.push({ buffer: 0, byteOffset: size, byteLength: bytes.length, target });
  const padded = Buffer.concat([bytes, Buffer.alloc((4 - bytes.length % 4) % 4)]);
  chunks.push(padded);
  size += padded.length;
  return views.length - 1;
};
const WIDTH = { 5126: 4, 5125: 4, 5123: 2, 5121: 1 };
const COUNT = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 };
const keep = (index, target) => {
  const accessor = gltf.accessors[index];
  const view = gltf.bufferViews[accessor.bufferView];
  if (view.byteStride && view.byteStride !== WIDTH[accessor.componentType] * COUNT[accessor.type]) throw new Error('Données entrelacées : non prévu.');
  const from = (view.byteOffset ?? 0) + (accessor.byteOffset ?? 0);
  const rest = { ...accessor };
  delete rest.byteOffset;
  accessors.push({ ...rest, bufferView: push(old.subarray(from, from + accessor.count * WIDTH[accessor.componentType] * COUNT[accessor.type]), target) });
  return accessors.length - 1;
};

/**
 * A box from `low` to `high`; `taper` narrows its upper end (share kept in x and z), `bevel` cuts its
 * four edges along y: enough to catch the light as the arm's own parts do.
 */
function box(low, high, { taper = 1, bevel = 0.02 } = {}) {
  const [cx, cz] = [(low[0] + high[0]) / 2, (low[2] + high[2]) / 2];
  const [hx, hz] = [(high[0] - low[0]) / 2, (high[2] - low[2]) / 2];
  const cut = Math.min(bevel, hx * 0.6, hz * 0.6);
  const ring = [[hx, hz - cut], [hx - cut, hz], [cut - hx, hz], [-hx, hz - cut], [-hx, cut - hz], [cut - hx, -hz], [hx - cut, -hz], [hx, cut - hz]];
  const at = (k, top) => [cx + ring[k][0] * (top ? taper : 1), top ? high[1] : low[1], cz + ring[k][1] * (top ? taper : 1)];
  const faces = ring.map((_, k) => [at(k, false), at(k, true), at((k + 1) % 8, true), at((k + 1) % 8, false)]);
  return [...faces, ring.map((_, k) => at(7 - k, true)), ring.map((_, k) => at(k, false))];
}
/** Flat-shaded primitive from convex faces, wound so that their normals leave `inside`. */
function primitive(solids, materialIndex) {
  const position = [];
  const normal = [];
  const index = [];
  for (const faces of solids) {
    const all = faces.flat();
    const inside = [0, 1, 2].map(k => all.reduce((sum, point) => sum + point[k], 0) / all.length);
    for (const face of faces) {
      const edge = (a, b) => [0, 1, 2].map(k => face[b][k] - face[a][k]);
      const [u, v] = [edge(0, 1), edge(0, 2)];
      let n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
      const norm = Math.hypot(...n);
      n = n.map(value => value / norm);
      const flip = n.reduce((sum, value, k) => sum + value * (face[0][k] - inside[k]), 0) < 0;
      const first = position.length / 3;
      for (const point of face) { position.push(...point); normal.push(...(flip ? n.map(value => -value) : n)); }
      for (let k = 1; k + 1 < face.length; k++) index.push(first, first + (flip ? k + 1 : k), first + (flip ? k : k + 1));
    }
  }
  const bounds = pick => [0, 1, 2].map(k => pick(...position.filter((_, i) => i % 3 === k)));
  const floats = values => push(Buffer.from(new Float32Array(values).buffer), 34962);
  accessors.push({ bufferView: floats(position), componentType: 5126, count: position.length / 3, type: 'VEC3', min: bounds(Math.min).map(Math.fround), max: bounds(Math.max).map(Math.fround) });
  accessors.push({ bufferView: floats(normal), componentType: 5126, count: normal.length / 3, type: 'VEC3' });
  accessors.push({ bufferView: push(Buffer.from(new Uint16Array(index).buffer), 34963), componentType: 5123, count: index.length, type: 'SCALAR' });
  const last = accessors.length - 1;
  return { attributes: { POSITION: last - 2, NORMAL: last - 1 }, indices: last, material: materialIndex };
}

const kept = gltf.meshes.filter(mesh => !mesh.name.startsWith('pince_')).map(mesh => ({
  name: mesh.name,
  primitives: mesh.primitives.map(item => ({ attributes: { POSITION: keep(item.attributes.POSITION, 34962), NORMAL: keep(item.attributes.NORMAL, 34962) }, indices: keep(item.indices, 34963), material: item.material })),
}));

// The tool, from the wrist (y goes out of the arm). Inner faces of the jaws at rest: z = ±0,275.
const INNER = 0.275;
const jaw = side => {
  const across = (from, to) => (side > 0 ? [from, to] : [-to, -from]);
  const slab = (y0, y1, z0, z1, x, more) => { const [a, b] = across(z0, z1); return box([-x, y0, a], [x, y1, b], more); };
  return { name: side > 0 ? 'machoire_droite' : 'machoire_gauche', primitives: [
    // The carriage on the beam and its blade, then the rubber that touches the cloth.
    primitive([slab(-0.02, 0.17, INNER + 0.015, INNER + 0.13, 0.12), slab(0.16, 0.44, INNER + 0.015, INNER + 0.06, 0.11, { taper: 0.82, bevel: 0.012 })], DARK),
    primitive([slab(0.18, 0.42, INNER, INNER + 0.02, 0.09, { taper: 0.85, bevel: 0.006 })], YELLOW),
  ] };
};
const tool = { name: 'pivot_outil', primitives: [
  primitive([box([-0.11, 0, -0.11], [0.11, 0.07, 0.11], { bevel: 0.05 }), box([-0.045, 0.05, -0.4], [0.045, 0.1, 0.4])], DARK),
  primitive([box([-0.085, 0.06, -0.2], [0.085, 0.13, 0.2])], YELLOW),
] };
const meshes = [...kept, tool, jaw(-1), jaw(1)];
const mesh = name => meshes.findIndex(item => item.name === name);

const wrist = named('pivot_poignet');
const nodes = gltf.nodes.slice(0, wrist + 1).map(node => ({ ...node, mesh: mesh(node.name) }));
nodes[wrist].children = [wrist + 1];
nodes.push(
  { name: 'pivot_outil', translation: [0, 0.315, 0], mesh: mesh('pivot_outil'), children: [wrist + 2, wrist + 3] },
  { name: 'machoire_gauche', translation: [0, 0.06, 0], mesh: mesh('machoire_gauche') },
  { name: 'machoire_droite', translation: [0, 0.06, 0], mesh: mesh('machoire_droite') },
);

const json = JSON.stringify({ asset: { version: '2.0', generator: 'AGI-R tools/robot-arm/make-grabber.mjs' }, scene: 0, scenes: gltf.scenes, nodes, meshes, materials: gltf.materials, accessors, bufferViews: views, buffers: [{ byteLength: size }] });
const text = Buffer.from(json + ' '.repeat((4 - Buffer.byteLength(json) % 4) % 4));
const head = Buffer.alloc(20);
head.writeUInt32LE(0x46546c67, 0);
head.writeUInt32LE(2, 4);
head.writeUInt32LE(28 + text.length + size, 8);
head.writeUInt32LE(text.length, 12);
head.writeUInt32LE(0x4e4f534a, 16);
const body = Buffer.alloc(8);
body.writeUInt32LE(size, 0);
body.writeUInt32LE(0x004e4942, 4);
const glb = Buffer.concat([head, text, body, ...chunks]);
writeFileSync(output, glb);
console.log(`${output} : ${(glb.length / 1024).toFixed(1)} Ko, mdl-${createHash('sha256').update(glb).digest('hex').slice(0, 16)}`);
