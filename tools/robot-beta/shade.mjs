/**
 * Paints the soft shade of R-01 into the vertex colours of its GLB (GRAPHISME-1, docs/257): what a
 * lamp cannot reach between its parts, its lower faces and the foot of each part are darker, the
 * tops lighter. Like the relief of the kit (rendering/kit/relief.ts), it is worked out once: not a
 * vertex, a texture nor an operation more per image.
 *
 *   node tools/robot-beta/shade.mjs [tools/robot-beta/r01-beta.plain.glb] [public/robot/r01-beta.glb]
 *
 * convert.mjs runs it on each new export. The plain model stays in tools/: copying it over the
 * public one undoes the shade. A file already shaded is refused (it would darken twice).
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

/** Seen apart from the rest (they move, or are painted by their own material): left alone. */
const PLAIN = /^(track_|chassis_battery)/;
/** Parts that always stay together shade one another. */
const GROUPS = [/^chassis_hull/, /^head_/, /^neck_cylinder/, /^neck_piston/, /^leg_L/, /^leg_R/, /^arm_L/, /^arm_R/, /^hand_L|^finger_L/, /^hand_R|^finger_R/];
const RAYS = 128;
/** A wall farther than this hides nothing (m). */
const REACH = 0.14;
const DARKEST = 0.45;
const DOWN = 0.72;
const PART = { foot: 0.74, head: 1.1 };

const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const unit = a => { const l = Math.hypot(...a) || 1; return a.map(v => v / l); };

/** Distance along a ray to a triangle (Möller–Trumbore), both sides; Infinity when missed. */
function hit(origin, ray, [a, b, c]) {
  const u = sub(b, a), v = sub(c, a), p = cross(ray, v), det = dot(u, p);
  if (Math.abs(det) < 1e-12) return Infinity;
  const t = sub(origin, a), x = dot(t, p) / det;
  if (x < 0 || x > 1) return Infinity;
  const q = cross(t, u), y = dot(ray, q) / det;
  if (y < 0 || x + y > 1) return Infinity;
  const far = dot(v, q) / det;
  return far > 1e-5 ? far : Infinity;
}

/** Cosine-weighted directions about `normal` (a fixed spiral: the same file each time). */
function directions(normal) {
  const side = unit(cross(Math.abs(normal[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0], normal)), up = cross(normal, side);
  return Array.from({ length: RAYS }, (_, i) => {
    const r = Math.sqrt((i + 0.5) / RAYS), angle = i * 2.399963, z = Math.sqrt(1 - r * r);
    return [0, 1, 2].map(k => side[k] * r * Math.cos(angle) + up[k] * r * Math.sin(angle) + normal[k] * z);
  });
}

const identity = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];
const times = (a, b) => Array.from({ length: 16 }, (_, i) => [0, 1, 2, 3].reduce((sum, k) => sum + a[k * 4 + i % 4] * b[(i >> 2) * 4 + k], 0));
function local({ matrix, translation: t = [0, 0, 0], rotation: [x, y, z, w] = [0, 0, 0, 1], scale: s = [1, 1, 1] }) {
  if (matrix) return matrix;
  return [
    (1 - 2 * (y * y + z * z)) * s[0], 2 * (x * y + z * w) * s[0], 2 * (x * z - y * w) * s[0], 0,
    2 * (x * y - z * w) * s[1], (1 - 2 * (x * x + z * z)) * s[1], 2 * (y * z + x * w) * s[1], 0,
    2 * (x * z + y * w) * s[2], 2 * (y * z - x * w) * s[2], (1 - 2 * (x * x + y * y)) * s[2], 0, ...t, 1];
}

/** The shaded copy of a GLB. */
export function shade(source) {
  const bytes = Buffer.from(source);
  const size = bytes.readUInt32LE(12);
  const gltf = JSON.parse(bytes.toString('utf8', 20, 20 + size));
  if (gltf.asset.extras?.agirShaded) throw new Error('Modèle déjà ombré : repartir de la sortie de convert.mjs.');
  const bin = bytes.subarray(20 + size + 8);
  const KINDS = { 5120: ['readInt8', 1, 127], 5121: ['readUInt8', 1, 255], 5122: ['readInt16LE', 2, 32767], 5123: ['readUInt16LE', 2, 65535], 5125: ['readUInt32LE', 4, 1], 5126: ['readFloatLE', 4, 1] };
  const place = index => {
    const accessor = gltf.accessors[index], view = gltf.bufferViews[accessor.bufferView];
    const [read, width, top] = KINDS[accessor.componentType], items = { SCALAR: 1, VEC3: 3, VEC4: 4 }[accessor.type];
    const stride = view.byteStride ?? width * items, start = (view.byteOffset ?? 0) + (accessor.byteOffset ?? 0);
    return { count: accessor.count, at: (i, k) => start + i * stride + k * width, get: (i, k) => bin[read](start + i * stride + k * width) / (accessor.normalized ? top : 1) };
  };
  const pieces = [];
  const walk = (index, parent) => {
    const node = gltf.nodes[index], world = times(parent, local(node));
    for (const { attributes, indices } of node.mesh === undefined ? [] : gltf.meshes[node.mesh].primitives) {
      const name = gltf.meshes[node.mesh].name;
      const position = place(attributes.POSITION), list = place(indices);
      const vertices = Array.from({ length: position.count }, (_, i) => {
        const p = [0, 1, 2].map(k => position.get(i, k));
        return [0, 1, 2].map(k => world[k] * p[0] + world[4 + k] * p[1] + world[8 + k] * p[2] + world[12 + k]);
      });
      const triangles = Array.from({ length: list.count / 3 }, (_, i) => [0, 1, 2].map(k => list.get(i * 3 + k, 0)));
      pieces.push({ name, vertices, triangles, color: attributes.COLOR_0 === undefined ? undefined : place(attributes.COLOR_0) });
    }
    for (const child of node.children ?? []) walk(child, world);
  };
  for (const root of gltf.scenes[gltf.scene ?? 0].nodes) walk(root, identity);
  const groupOf = name => GROUPS.findIndex(pattern => pattern.test(name));
  for (const piece of pieces) {
    const { name, vertices, triangles, color } = piece;
    const group = groupOf(name);
    if (!color || PLAIN.test(name) || group < 0) continue;
    const walls = pieces.filter(other => groupOf(other.name) === group).flatMap(other => other.triangles.map(triangle => triangle.map(index => other.vertices[index])));
    const heights = vertices.map(vertex => vertex[1]);
    const low = Math.min(...heights), tall = Math.max(...heights) - low || 1;
    // Each vertex is seen from inside its faces: a point on the edge itself sees through the next face.
    const own = vertices.map(() => ({ normal: [0, 0, 0], centre: [0, 0, 0], area: 0 }));
    for (const triangle of triangles) {
      const [a, b, c] = triangle.map(index => vertices[index]);
      const normal = cross(sub(b, a), sub(c, a)), area = Math.hypot(...normal);
      for (const index of triangle) for (let k = 0; k < 3; k++) {
        own[index].normal[k] += normal[k];
        own[index].centre[k] += (a[k] + b[k] + c[k]) / 3 * area;
        if (!k) own[index].area += area;
      }
    }
    vertices.forEach((vertex, i) => {
      if (!own[i].area) return;
      const normal = unit(own[i].normal);
      const origin = vertex.map((value, k) => value + (own[i].centre[k] / own[i].area - value) * 0.15 + normal[k] * 1e-3);
      let hidden = 0;
      for (const ray of directions(normal)) {
        let near = Infinity;
        for (const wall of walls) near = Math.min(near, hit(origin, ray, wall));
        if (near < REACH) hidden += 1 - near / REACH;
      }
      const open = 1 - (1 - DARKEST) * Math.min(1, hidden / RAYS * 1.6);
      const facing = normal[1] < 0 ? 1 + (1 - DOWN) * normal[1] : 1;
      const factor = Math.max(DARKEST, open * facing * (PART.foot + (PART.head - PART.foot) * (vertex[1] - low) / tall));
      for (let k = 0; k < 3; k++) bin.writeUInt8(Math.min(255, Math.round(color.get(i, k) * 255 * factor)), color.at(i, k));
    });
  }
  gltf.asset.extras = { ...gltf.asset.extras, agirShaded: true };
  let text = JSON.stringify(gltf);
  while (Buffer.byteLength(text) % 4) text += ' ';
  const json = Buffer.from(text);
  const head = Buffer.alloc(20), tail = bytes.subarray(20 + size);
  bytes.copy(head, 0, 0, 20);
  head.writeUInt32LE(20 + json.length + tail.length, 8);
  head.writeUInt32LE(json.length, 12);
  return Buffer.concat([head, json, tail]);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const [input = 'tools/robot-beta/r01-beta.plain.glb', output = 'public/robot/r01-beta.glb'] = process.argv.slice(2);
  writeFileSync(output, shade(readFileSync(input)));
}
