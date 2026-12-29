#!/usr/bin/env node
/**
 * R-01 stagiaire (ROBOT-3b) : convertit la camisole de greg (export Blender) en GLB pour le jeu.
 *
 *   node tools/robot-beta/convert-vest.mjs <camisole.glb> <export-robot.glb> [public/robot/r01-vest.glb]
 *
 * La camisole (AGIR_R4_traineeVest.glb, 2026-12-19) a la même origine et la même orientation que
 * le châssis de l'export du robot (AGIR_R3.glb) : elle reçoit exactement le repère que
 * convert.mjs donne au robot (échelle des chenilles, avant vers −Z, sol à 0), puis elle est
 * exprimée dans le repère de la charnière CHASSIS. Le jeu l'accroche à cette charnière et la
 * charge seulement quand un niveau a un R-01 stagiaire.
 */
import { readFileSync, writeFileSync } from 'node:fs';

/** Même longueur de chenilles que convert.mjs. */
const TRACK_LENGTH = 0.41;
/** La charnière CHASSIS de convert.mjs (repère du jeu, m). */
const CHASSIS_AT = [0, 0.1, 0];

const [vestFile, robotFile, output = 'public/robot/r01-vest.glb'] = process.argv.slice(2);
if (!vestFile || !robotFile) throw new Error('Usage : node tools/robot-beta/convert-vest.mjs <camisole.glb> <export-robot.glb> [sortie.glb]');

const COMPONENTS = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 };
const TYPES = { 5126: Float32Array, 5125: Uint32Array, 5123: Uint16Array, 5121: Uint8Array };
function open(path) {
  const file = readFileSync(path);
  if (file.readUInt32LE(0) !== 0x46546c67) throw new Error(`${path} : pas un GLB.`);
  const jsonLength = file.readUInt32LE(12);
  const gltf = JSON.parse(file.subarray(20, 20 + jsonLength).toString('utf8'));
  const bin = file.subarray(20 + jsonLength + 8);
  const read = index => {
    const accessor = gltf.accessors[index];
    const view = gltf.bufferViews[accessor.bufferView];
    const Type = TYPES[accessor.componentType];
    const count = accessor.count * COMPONENTS[accessor.type];
    const offset = bin.byteOffset + (view.byteOffset ?? 0) + (accessor.byteOffset ?? 0);
    return Array.from(new Type(bin.buffer.slice(offset, offset + count * Type.BYTES_PER_ELEMENT)));
  };
  const pieces = [];
  const walk = (index, parent) => {
    const node = gltf.nodes[index];
    const world = multiply(parent, compose(node));
    if (node.mesh !== undefined) pieces.push({ name: (node.name ?? '').trim().toLowerCase().replace(/[^a-z0-9]+/g, '_'), world, mesh: gltf.meshes[node.mesh] });
    for (const child of node.children ?? []) walk(child, world);
  };
  for (const root of gltf.scenes[gltf.scene ?? 0].nodes) walk(root, IDENTITY);
  return { pieces, read };
}

const multiply = (a, b) => {
  const out = new Array(16).fill(0);
  for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) for (let k = 0; k < 4; k++) out[c * 4 + r] += a[k * 4 + r] * b[c * 4 + k];
  return out;
};
function compose(node) {
  if (node.matrix) return node.matrix;
  const [x, y, z, w] = node.rotation ?? [0, 0, 0, 1];
  const [sx, sy, sz] = node.scale ?? [1, 1, 1];
  const [tx, ty, tz] = node.translation ?? [0, 0, 0];
  return [
    (1 - 2 * (y * y + z * z)) * sx, (2 * (x * y + z * w)) * sx, (2 * (x * z - y * w)) * sx, 0,
    (2 * (x * y - z * w)) * sy, (1 - 2 * (x * x + z * z)) * sy, (2 * (y * z + x * w)) * sy, 0,
    (2 * (x * z + y * w)) * sz, (2 * (y * z - x * w)) * sz, (1 - 2 * (x * x + y * y)) * sz, 0,
    tx, ty, tz, 1,
  ];
}
const IDENTITY = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];
const apply = (m, [x, y, z], w = 1) => [m[0] * x + m[4] * y + m[8] * z + m[12] * w, m[1] * x + m[5] * y + m[9] * z + m[13] * w, m[2] * x + m[6] * y + m[10] * z + m[14] * w];
const det3 = m => m[0] * (m[5] * m[10] - m[9] * m[6]) - m[4] * (m[1] * m[10] - m[9] * m[2]) + m[8] * (m[1] * m[6] - m[5] * m[2]);
function normalMatrix(m) {
  const [a, b, c, , d, e, f, , g, h, i] = m;
  // Une pièce en miroir (déterminant négatif) garde ses normales vers l'extérieur : sans ce signe,
  // tout le côté droit de R-01 était éclairé à l'envers.
  const sign = a * (e * i - f * h) - b * (d * i - f * g) + c * (d * h - e * g) < 0 ? -1 : 1;
  return [e * i - f * h, f * g - d * i, d * h - e * g, 0, c * h - b * i, a * i - c * g, b * g - a * h, 0, b * f - c * e, c * d - a * f, a * e - b * d, 0, 0, 0, 0, 1].map((value, index) => (index < 12 ? value * sign : value));
}

// --- Le repère du robot, mesuré sur ses chenilles comme dans convert.mjs ------------------------
const robot = open(robotFile);
function bounds(piece) {
  const min = [Infinity, Infinity, Infinity];
  const max = [-Infinity, -Infinity, -Infinity];
  for (const primitive of piece.mesh.primitives) {
    const positions = robot.read(primitive.attributes.POSITION);
    for (let k = 0; k < positions.length; k += 3) {
      const p = apply(piece.world, positions.slice(k, k + 3));
      for (let axis = 0; axis < 3; axis++) { min[axis] = Math.min(min[axis], p[axis]); max[axis] = Math.max(max[axis], p[axis]); }
    }
  }
  return { min, max };
}
const track = name => {
  const piece = robot.pieces.find(candidate => candidate.name === name);
  if (!piece) throw new Error(`${robotFile} : pièce « ${name} » absente (est-ce bien l'export du robot ?).`);
  return bounds(piece);
};
const left = track('track_l');
const right = track('track_r');
const ground = Math.min(left.min[1], right.min[1]);
const middle = (left.min[2] + left.max[2]) / 2;
const scale = TRACK_LENGTH / (left.max[2] - left.min[2]);
const NORMALIZE = multiply(
  [-scale, 0, 0, 0, 0, scale, 0, 0, 0, 0, -scale, 0, 0, 0, 0, 1],
  [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, -ground, -middle, 1],
);

// --- La camisole, dans le repère de CHASSIS -----------------------------------------------------
const vest = open(vestFile);
const positions = [];
const normals = [];
const indices = [];
for (const piece of vest.pieces) {
  const matrix = multiply(NORMALIZE, piece.world);
  const normal = normalMatrix(matrix);
  const flip = det3(matrix) < 0;
  for (const primitive of piece.mesh.primitives) {
    const source = vest.read(primitive.attributes.POSITION);
    const sourceNormals = vest.read(primitive.attributes.NORMAL);
    const sourceIndices = primitive.indices === undefined ? source.map((_, k) => k).slice(0, source.length / 3) : vest.read(primitive.indices);
    const base = positions.length / 3;
    for (let k = 0; k < source.length; k += 3) {
      const p = apply(matrix, source.slice(k, k + 3));
      positions.push(...p.map((value, axis) => Math.round((value - CHASSIS_AT[axis]) * 1e5) / 1e5));
      const n = apply(normal, sourceNormals.slice(k, k + 3), 0);
      const length = Math.hypot(...n) || 1;
      normals.push(...n.map(value => Math.round((value / length) * 1e4) / 1e4));
    }
    for (let k = 0; k < sourceIndices.length; k += 3) {
      const [a, b, c] = sourceIndices.slice(k, k + 3);
      indices.push(base + a, base + (flip ? c : b), base + (flip ? b : c));
    }
  }
}
if (!positions.length) throw new Error(`${vestFile} : aucun maillage.`);

// --- Écriture (positions et normales en flottants : 250 sommets, quelques Ko) -------------------
const min = [0, 1, 2].map(axis => Math.min(...positions.filter((_, k) => k % 3 === axis)));
const max = [0, 1, 2].map(axis => Math.max(...positions.filter((_, k) => k % 3 === axis)));
const chunks = [];
let length = 0;
const json = {
  asset: { version: '2.0', generator: 'AGI-R tools/robot-beta/convert-vest.mjs' },
  scene: 0, scenes: [{ name: 'R01_vest', nodes: [0] }],
  nodes: [{ name: 'trainee_vest', mesh: 0 }],
  meshes: [{ name: 'trainee_vest', primitives: [{ attributes: { POSITION: 0, NORMAL: 1 }, indices: 2 }] }],
  accessors: [], bufferViews: [], buffers: [],
};
function accessor(typed, type, componentType, target, extra = {}) {
  const bytes = Buffer.from(typed.buffer, typed.byteOffset, typed.byteLength);
  const padding = (4 - (bytes.length % 4)) % 4;
  chunks.push(bytes, Buffer.alloc(padding));
  json.bufferViews.push({ buffer: 0, byteOffset: length, byteLength: bytes.length, target });
  length += bytes.length + padding;
  json.accessors.push({ bufferView: json.bufferViews.length - 1, componentType, count: typed.length / COMPONENTS[type], type, ...extra });
}
accessor(new Float32Array(positions), 'VEC3', 5126, 34962, { min, max });
accessor(new Float32Array(normals), 'VEC3', 5126, 34962);
accessor(new Uint16Array(indices), 'SCALAR', 5123, 34963);
json.buffers.push({ byteLength: length });
const jsonBytes = Buffer.from(JSON.stringify(json));
const jsonPadded = Buffer.concat([jsonBytes, Buffer.alloc((4 - (jsonBytes.length % 4)) % 4, 0x20)]);
const binBytes = Buffer.concat(chunks);
const header = Buffer.alloc(12);
header.writeUInt32LE(0x46546c67, 0); header.writeUInt32LE(2, 4); header.writeUInt32LE(12 + 8 + jsonPadded.length + 8 + binBytes.length, 8);
const chunk = (bytes, type) => { const head = Buffer.alloc(8); head.writeUInt32LE(bytes.length, 0); head.writeUInt32LE(type, 4); return Buffer.concat([head, bytes]); };
const glb = Buffer.concat([header, chunk(jsonPadded, 0x4e4f534a), chunk(binBytes, 0x004e4942)]);
writeFileSync(output, glb);
console.log(`${output} : ${(glb.length / 1024).toFixed(1)} Ko, ${indices.length / 3} triangles, ${positions.length / 3} sommets ; boîte ${min.map(v => v.toFixed(3))} → ${max.map(v => v.toFixed(3))} (repère CHASSIS)`);
