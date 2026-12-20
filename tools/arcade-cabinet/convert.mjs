#!/usr/bin/env node
/**
 * Borne d'arcade : convertit l'export Blender de greg (arcades.glb, 2026-12-14) en données du kit
 * (src/content/arcade-cabinet-model.ts). Voir docs/status/2026-12-14-borne-arcade-glb.md.
 *
 *   node tools/arcade-cabinet/convert.mjs [tools/arcade-cabinet/arcades.glb] [src/content/arcade-cabinet-model.ts]
 *
 * L'export a 4 maillages à la racine (Cube.002 caisse, Cube.001 manette, Cube.003 et Cube.004
 * boutons), une échelle 0,069 et une rotation de 20° sur les nœuds, pas de matériaux, une lampe.
 * Le script applique les transformations, ignore la lampe, ramène la caisse dans la boîte unité
 * (−0,5..0,5 sur chaque axe, avant vers +Z, bas à −0,5), retourne les faces à l'envers (boutons
 * et pastilles du pupitre) et range chaque triangle dans un groupe de couleur (côtés, dessus,
 * fronton, écran, sombre, pupitre, manette, boutons). Le kit met ensuite la borne à la taille de
 * l'entité et peint les groupes aux couleurs du jeu choisi.
 */
import { readFileSync, writeFileSync } from 'node:fs';

const [input = 'tools/arcade-cabinet/arcades.glb', output = 'src/content/arcade-cabinet-model.ts'] = process.argv.slice(2);
const file = readFileSync(input);
const json = JSON.parse(file.subarray(20, 20 + file.readUInt32LE(12)).toString());
const bin = file.subarray(28 + file.readUInt32LE(12));
const read = index => {
  const a = json.accessors[index];
  const view = json.bufferViews[a.bufferView];
  const n = { VEC3: 3, SCALAR: 1 }[a.type];
  const Type = { 5126: Float32Array, 5123: Uint16Array, 5125: Uint32Array }[a.componentType];
  const start = bin.byteOffset + (view.byteOffset ?? 0) + (a.byteOffset ?? 0);
  return Array.from(new Type(bin.buffer.slice(start, start + a.count * n * Type.BYTES_PER_ELEMENT)));
};
const rotate = ([x, y, z, w], [px, py, pz]) => {
  const ix = w * px + y * pz - z * py, iy = w * py + z * px - x * pz, iz = w * pz + x * py - y * px, iw = -x * px - y * py - z * pz;
  return [ix * w - iw * x - iy * z + iz * y, iy * w - iw * y - iz * x + ix * z, iz * w - iw * z - ix * y + iy * x];
};
const sub = (a, b) => a.map((v, i) => v - b[i]);
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const unit = a => { const l = Math.hypot(...a); return a.map(v => v / l); };

/** Maillage de l'export → rôle. Un maillage inconnu arrête le script. */
const ROLES = { 'Cube.002': 'hull', 'Cube.003': 'stick', 'Cube.004': 'button', 'Cube.005': 'button' };
const triangles = [];
for (const node of json.nodes) {
  if (node.mesh === undefined) continue;
  const mesh = json.meshes[node.mesh];
  const role = ROLES[mesh.name];
  if (!role) throw new Error(`Maillage « ${mesh.name} » inconnu : le ranger dans ROLES.`);
  const prim = mesh.primitives[0];
  const P = read(prim.attributes.POSITION), I = read(prim.indices);
  const s = node.scale ?? [1, 1, 1], q = node.rotation ?? [0, 0, 0, 1], t = node.translation ?? [0, 0, 0];
  const vertex = i => rotate(q, [P[3 * i] * s[0], P[3 * i + 1] * s[1], P[3 * i + 2] * s[2]]).map((v, k) => v + t[k]);
  const tris = [];
  for (let k = 0; k < I.length; k += 3) tris.push([vertex(I[k]), vertex(I[k + 1]), vertex(I[k + 2])]);
  // Boutons : prismes convexes exportés à l'envers. Leurs faces regardent hors de leur centre.
  if (role === 'button') {
    const all = tris.flat();
    const centre = [0, 1, 2].map(k => all.reduce((sum, p) => sum + p[k], 0) / all.length);
    for (const tri of tris) {
      const mid = [0, 1, 2].map(k => (tri[0][k] + tri[1][k] + tri[2][k]) / 3);
      if (dot(cross(sub(tri[1], tri[0]), sub(tri[2], tri[0])), sub(mid, centre)) < 0) [tri[1], tri[2]] = [tri[2], tri[1]];
    }
  }
  for (const tri of tris) triangles.push({ role, tri });
}

// Boîte de la caisse → boîte unité.
const hull = triangles.filter(t => t.role === 'hull').flatMap(t => t.tri);
const min = [0, 1, 2].map(k => Math.min(...hull.map(p => p[k])));
const max = [0, 1, 2].map(k => Math.max(...hull.map(p => p[k])));
const toUnit = p => p.map((v, k) => (v - min[k]) / (max[k] - min[k]) - 0.5);

const PANEL = unit([0, 0.94, 0.35]);
/** Rôle de couleur d'un triangle de la caisse, d'après sa normale et sa place. */
function group(normal, mid) {
  if (Math.abs(normal[0]) > 0.99 && Math.abs(mid[0]) > 0.49) return 'side';
  if (normal[1] > 0.99) return 'top';
  if (Math.abs(normal[1] + 0.384) < 0.02 && normal[2] > 0.9) return 'marquee';
  if (Math.abs(normal[1] - 0.154) < 0.02 && normal[2] > 0.98) return 'screen';
  if (dot(normal, PANEL) > 0.999) return 'panel';
  return 'dark';
}
const out = {};
for (const { role, tri } of triangles) {
  // Normale et place lues dans le repère de l'export (avant la mise à la boîte unité).
  let p = tri.map(toUnit);
  let normal = unit(cross(sub(tri[1], tri[0]), sub(tri[2], tri[0])));
  const mid = [0, 1, 2].map(k => (p[0][k] + p[1][k] + p[2][k]) / 3);
  // Pastilles du pupitre (sous la manette et les boutons) exportées à l'envers : retournées.
  if (role === 'hull' && dot(normal, PANEL) < -0.999) { p = [p[0], p[2], p[1]]; normal = normal.map(v => -v); }
  const name = role === 'hull' ? group(normal, mid) : role === 'stick' ? (mid[1] > toUnit([0, 0.98, 0])[1] ? 'knob' : 'stick') : 'button';
  (out[name] ??= []).push(...p.flat().map(v => Math.round(v * 1000)));
}
const screen = triangles.filter(t => t.role === 'hull' && group(unit(cross(sub(t.tri[1], t.tri[0]), sub(t.tri[2], t.tri[0]))), [0, 0, 0]) === 'screen').flatMap(t => t.tri.map(toUnit));
const bottom = screen.reduce((a, p) => (p[1] < a[1] ? p : a));
const top = screen.reduce((a, p) => (p[1] > a[1] ? p : a));
const r = v => Math.round(v * 1000) / 1000;
const lines = Object.entries(out).map(([name, list]) => `  ${name}: [${list.join(',')}],`);
writeFileSync(output, `// Généré par tools/arcade-cabinet/convert.mjs depuis arcades.glb (greg, 2026-12-14) : ne pas éditer.
/**
 * Borne d'arcade du kit (MJ-12, docs/86 § 11) : triangles de l'export Blender ramenés dans la
 * boîte unité (−0,5..0,5, avant +Z), en millièmes, 9 nombres par triangle, par groupe de couleur.
 */
export const ARCADE_CABINET_TRIANGLES = {
${lines.join('\n')}
} as const;
`);
// The faces live apart (src/content/arcade-cabinet-faces.ts, OPTIM-2b): the game needs them at once, the triangles on demand.
console.log(`ARCADE_SCREEN_FACE (src/content/arcade-cabinet-faces.ts) : { bottom: [${r(bottom[1])}, ${r(bottom[2])}], top: [${r(top[1])}, ${r(top[2])}] }`);
const count = Object.values(out).reduce((s, l) => s + l.length / 9, 0);
console.log(`${output} : ${count} triangles`, Object.fromEntries(Object.entries(out).map(([k, l]) => [k, l.length / 9])));
