#!/usr/bin/env node
/**
 * R-01 bêta : convertit l'export Blender de greg en GLB prêt pour le jeu (docs/status/2026-12-14-rb-beta.md).
 *
 *   node tools/robot-beta/convert.mjs <export.glb> [public/robot/r01-beta.glb]
 *
 * L'export d'origine (AGIR_R3.glb, 2026-12-14) a ses 36 pièces à la racine, une échelle de Blender
 * (12 m de long), le côté droit en échelle −1, l'avant vers −Y de Blender et 5 matériaux sans
 * couleur. Ce script fait ce que la fiche robot-beta/blender-export-r01.md demande à l'export :
 * - pose chaque pièce sous sa charnière (arbre de la fiche, noms PIVOT_/SLIDE_/EMPTY_),
 * - applique échelle et rotations (chaque charnière a les axes du robot au repos),
 * - met l'avant vers −Z du jeu, l'origine au sol au centre des chenilles, 1 unité = 1 m,
 * - remplace les matériaux par des couleurs de sommets (corps) et un matériau émissif (yeux),
 * - retire les UV, quantifie les normales (KHR_mesh_quantization) et fusionne les sommets égaux.
 * Une pièce de l'export absente de PARTS arrête le script : un nouvel export se range d'abord ici.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { shade } from './shade.mjs';

/** Longueur visée des chenilles (m) : le robot tient dans sa collision (0,40 × 0,38 × 0,42 m). */
const TRACK_LENGTH = 0.41;

/** Couleurs (sRGB) des matériaux de l'export, à défaut de couleurs dans le fichier. */
const MATERIALS = {
  Material: { color: '#f2b632' },           // carrosserie jaune
  'Material.001': { color: '#5b666d' },     // panneaux gris
  'Material.002': { color: '#22292e' },     // structure sombre, chenilles
  'Material.003': { color: '#7fe8ff', glow: true }, // optique (yeux)
  'Material.004': { color: '#aab4ba' },     // articulations acier
  mat_body: { color: '#f2b632' }, mat_dark: { color: '#22292e' }, mat_tread: { color: '#1b2125' },
  mat_glow: { color: '#7fe8ff', glow: true },
};

/**
 * Charnières du robot, des parents aux enfants. `at` : le nom de la pièce de l'export dont
 * l'origine est la charnière, ou une position (m, repère du jeu). `side` : construite à gauche
 * (_L) puis en miroir à droite (_R).
 */
const PIVOTS = [
  { name: 'R01', at: [0, 0, 0] },
  { name: 'PIVOT_track_L', parent: 'R01', at: 'track_l', axis: 'x', min: -20, max: 20, side: true },
  { name: 'CHASSIS', parent: 'R01', at: [0, 0.1, 0] },
  { name: 'PIVOT_hip_L', parent: 'CHASSIS', at: 'thigh_l', axis: 'x', min: -100, max: 10, side: true },
  { name: 'PIVOT_shin_L', parent: 'PIVOT_track_L', at: 'foot_l', axis: 'x', min: -20, max: 20, side: true },
  // RIG-8 (greg 2026-12-20 7 h 24) : le pied (cube tourné, caché dans la chenille) est la base du
  // vérin du tibia ; la cheville est en son centre, le tibia tourne autour avec lui.
  { name: 'PIVOT_ankle_L', parent: 'PIVOT_track_L', at: { center: 'foot_l' }, axis: 'x', min: -20, max: 20, side: true },
  { name: 'SLIDE_knee_L', parent: 'PIVOT_shin_L', at: 'knees_slider_l', axis: 'y', min: 0, max: 0.12, side: true },
  { name: 'PIVOT_neck_lift', parent: 'CHASSIS', at: 'pivot_cylinder_head', axis: 'x', min: 0, max: 90 },
  { name: 'SLIDE_neck', parent: 'PIVOT_neck_lift', at: 'piston_head_pivot', axis: 'z', min: -0.1, max: 0.14 },
  { name: 'PIVOT_head_yaw', parent: 'SLIDE_neck', at: 'head_yaw_pitch', axis: 'y', min: -90, max: 90 },
  { name: 'PIVOT_head_pitch', parent: 'PIVOT_head_yaw', at: 'head_yaw_pitch', axis: 'x', min: -30, max: 85 },
  // Bras (RIG-5, greg 2026-12-20) : plaque ronde sur l'axe X du flanc ; l'épaule tourne le bras
  // autour de son long axe (Z, axe vertical quand le bras est levé) ; la tige du vérin d'épaule
  // (avec le demi-cylindre du haut) sort du bras ; le coude plie au milieu des deux
  // demi-cylindres ; l'avant-bras coulisse sur son vérin ; le poignet tourne au bout.
  { name: 'PIVOT_shoulder_L_yaw', parent: 'CHASSIS', at: 'shoulder_pitch_yaw_l', axis: 'x', min: -190, max: 190, side: true },
  { name: 'PIVOT_shoulder_L_pitch', parent: 'PIVOT_shoulder_L_yaw', at: 'arm_upper_l', axis: 'y', min: 0, max: 180, side: true },
  { name: 'SLIDE_reach_L', parent: 'PIVOT_shoulder_L_pitch', at: 'pivot_elbow_l', axis: 'z', min: 0, max: 0.06, side: true },
  // Milieu des deux demi-cylindres du coude (repère de l'export, mesuré sur AGIR_R3).
  { name: 'PIVOT_elbow_L', parent: 'SLIDE_reach_L', at: { source: [2.7447, 1.1939, -3.5939] }, axis: 'x', min: 0, max: 90, side: true },
  { name: 'SLIDE_ram_L', parent: 'PIVOT_elbow_L', at: 'slide_arm_l', axis: 'z', min: -0.06, max: 0, side: true },
  { name: 'PIVOT_wrist_L', parent: 'SLIDE_ram_L', at: 'pivot_wrist_l', axis: 'z', min: -180, max: 180, side: true },
  { name: 'PIVOT_finger_L_A1', parent: 'PIVOT_wrist_L', at: 'finger_a1_l', axis: 'x', min: -10, max: 60, side: true },
  { name: 'PIVOT_finger_L_A2', parent: 'PIVOT_finger_L_A1', at: 'finger_a2_l', axis: 'x', min: 0, max: 80, side: true },
  { name: 'PIVOT_finger_L_B1', parent: 'PIVOT_wrist_L', at: 'finger_b1_l', axis: 'x', min: -60, max: 10, side: true },
  { name: 'PIVOT_finger_L_B2', parent: 'PIVOT_finger_L_B1', at: 'finger_b2_l', axis: 'x', min: -80, max: 0, side: true },
];

/** Pièce de l'export (nom simplifié) → charnière qui la porte et nom de la pièce dans le jeu. */
const PARTS = {
  chassis: ['CHASSIS', 'chassis_hull'],
  chassis_battery: ['CHASSIS', 'chassis_battery'],
  track_l: ['PIVOT_track_L', 'track_L_belt'],
  thigh_l: ['PIVOT_hip_L', 'leg_L_thigh'],
  // Tibia télescopique (greg, 2026-12-15) : le cube gris du pied reste en bas, le haut du tibia
  // (knees_slider) monte avec le genou ; les deux penchent ensemble autour du pied.
  knees_slider_l: ['SLIDE_knee_L', 'leg_L_shin_upper'],
  foot_l: ['PIVOT_ankle_L', 'leg_L_foot'],
  pivot_cylinder_head: ['PIVOT_neck_lift', 'neck_cylinder'],
  piston_head_pivot: ['SLIDE_neck', 'neck_piston'],
  head_yaw_pitch: ['PIVOT_head_pitch', 'head_shell'],
  head_light: ['PIVOT_head_pitch', 'head_shell'],
  head_light_glow_front: ['PIVOT_head_pitch', 'head_shell'],
  shoulder_pitch_yaw_l: ['PIVOT_shoulder_L_yaw', 'arm_L_shoulder'],
  arm_upper_l: ['PIVOT_shoulder_L_pitch', 'arm_L_upper'],
  // La tige du vérin d'épaule et le demi-cylindre du haut du coude : une pièce, qui sort du bras.
  pivot_elbow_l: ['SLIDE_reach_L', 'arm_L_rod'],
  // Le demi-cylindre du bas et la base de l'avant-bras : ils plient au coude.
  arm_fore_l: ['PIVOT_elbow_L', 'arm_L_fore'],
  slide_arm_l: ['SLIDE_ram_L', 'arm_L_ram'],
  pivot_wrist_l: ['PIVOT_wrist_L', 'hand_L_palm'],
  finger_a1_l: ['PIVOT_finger_L_A1', 'finger_L_A1'],
  finger_a2_l: ['PIVOT_finger_L_A2', 'finger_L_A2'],
  finger_b1_l: ['PIVOT_finger_L_B1', 'finger_L_B1'],
  finger_b2_l: ['PIVOT_finger_L_B2', 'finger_L_B2'],
  track_grouser: ['PIVOT_track_L', 'track_grouser'],
};

/** Pièces de l'export dont un matériau appartient à une autre charnière : { pièce: { matériau: [charnière, pièce] } }. */
const SPLIT = {
  foot_l: { 'Material.001': ['PIVOT_shin_L', 'leg_L_shin_sleeve'] },
};

/**
 * Pièces modelées d'un seul côté, à compléter par leur miroir sur X (greg, 2026-12-22 : les trois
 * voyants de batterie du dos, six en tout). Elles restent un maillage à part (nom de PARTS) : le jeu
 * les allume une à une (src/rendering/battery-cells.ts).
 */
const MIRROR = new Set(['chassis_battery']);

const simple = name => name.trim().toLowerCase().replace(/[^a-z0-9]+/g, '_');
/** Nom simplifié côté gauche (le côté droit se range comme son miroir). */
const leftOf = name => name.replace(/_r$/, '_l');
/**
 * Couleurs propres à une pièce (RIG-9, greg 2026-12-20 15 h 21) : le châssis passe du gris au jaune,
 * ses deux flancs (faces tournées vers la gauche ou la droite) en noir. RIG-14 (greg 2026-12-22) :
 * seulement les flancs extérieurs ; le ventre et le logement du cou, plus près de l'axe, sont jaunes.
 * `aside` : distance à l'axe du robot, en part de la demi-largeur du châssis.
 */
const RECOLOR = {
  chassis: { 'Material.001': (normal, aside) => (Math.abs(normal[0]) > 0.7 && aside > 0.7 ? '#22292e' : '#f2b632') },
};

// --- Lecture du GLB ---------------------------------------------------------------------------
const [input, output = 'public/robot/r01-beta.glb'] = process.argv.slice(2);
if (!input) throw new Error('Usage : node tools/robot-beta/convert.mjs <export.glb> [sortie.glb]');
const file = readFileSync(input);
if (file.readUInt32LE(0) !== 0x46546c67) throw new Error('Pas un GLB.');
const jsonLength = file.readUInt32LE(12);
const gltf = JSON.parse(file.subarray(20, 20 + jsonLength).toString('utf8'));
const bin = file.subarray(20 + jsonLength + 8);
const COMPONENTS = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 };
const TYPES = { 5126: Float32Array, 5125: Uint32Array, 5123: Uint16Array, 5121: Uint8Array };
function read(index) {
  const accessor = gltf.accessors[index];
  const view = gltf.bufferViews[accessor.bufferView];
  const Type = TYPES[accessor.componentType];
  const count = accessor.count * COMPONENTS[accessor.type];
  const offset = bin.byteOffset + (view.byteOffset ?? 0) + (accessor.byteOffset ?? 0);
  if (view.byteStride && view.byteStride !== COMPONENTS[accessor.type] * Type.BYTES_PER_ELEMENT) throw new Error('Données entrelacées non prises en charge.');
  return Array.from(new Type(bin.buffer.slice(offset, offset + count * Type.BYTES_PER_ELEMENT)));
}

// --- Matrices 4×4 (colonnes, comme glTF) -------------------------------------------------------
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
const apply = (m, [x, y, z], w = 1) => [m[0] * x + m[4] * y + m[8] * z + m[12] * w, m[1] * x + m[5] * y + m[9] * z + m[13] * w, m[2] * x + m[6] * y + m[10] * z + m[14] * w];
const det3 = m => m[0] * (m[5] * m[10] - m[9] * m[6]) - m[4] * (m[1] * m[10] - m[9] * m[2]) + m[8] * (m[1] * m[6] - m[5] * m[2]);
function normalMatrix(m) {
  // Inverse transposée du bloc 3×3 (cofacteurs) : les normales restent perpendiculaires aux faces.
  const [a, b, c, , d, e, f, , g, h, i] = m;
  // Une pièce en miroir (déterminant négatif) garde ses normales vers l'extérieur : sans ce signe,
  // tout le côté droit de R-01 était éclairé à l'envers.
  const sign = a * (e * i - f * h) - b * (d * i - f * g) + c * (d * h - e * g) < 0 ? -1 : 1;
  return [e * i - f * h, f * g - d * i, d * h - e * g, 0, c * h - b * i, a * i - c * g, b * g - a * h, 0, b * f - c * e, c * d - a * f, a * e - b * d, 0, 0, 0, 0, 1].map((value, index) => (index < 12 ? value * sign : value));
}

// --- Pièces de l'export, dans le repère du monde de Blender -------------------------------------
const pieces = [];
function walk(index, parent) {
  const node = gltf.nodes[index];
  const world = multiply(parent, compose(node));
  if (node.mesh !== undefined) pieces.push({ name: simple(node.name ?? ''), world, mesh: gltf.meshes[node.mesh] });
  else if (node.name) pieces.push({ name: simple(node.name), world });
  for (const child of node.children ?? []) walk(child, world);
}
const IDENTITY = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];
for (const root of gltf.scenes[gltf.scene ?? 0].nodes) walk(root, IDENTITY);
const byName = new Map(pieces.map(piece => [piece.name, piece]));
// Toutes les pièces inconnues d'un coup : un nouvel export se range en une fois (docs/120 § RIG-4).
const unknown = pieces.filter(piece => piece.mesh && !PARTS[leftOf(piece.name)]).map(piece => piece.name);
if (unknown.length) throw new Error(`Pièces inconnues (${unknown.length}) : ${unknown.map(name => `« ${name} »`).join(', ')}. Les ajouter à PARTS (pièce → charnière qui la porte).`);
const missing = Object.keys(PARTS).filter(name => !byName.has(name) && !byName.has(name.replace(/_l$/, '_r')));
if (missing.length) console.warn(`Pièces de PARTS absentes de l'export : ${missing.join(', ')} (le jeu fera sans).`);

/**
 * Faces à l'envers d'une maille fermée (elles paraissent transparentes en jeu) : un rayon qui part de
 * la face, du côté de sa normale, traverse la maille un nombre impair de fois s'il part de
 * l'intérieur. Une face n'est retournée que si tous les essais le disent (des volumes qui se
 * croisent laissent un doute). Remplace la règle de RIG-6, qui ne voyait que les pièces entières.
 */
const TRIES = [[1, 1, 1], [4, 1, 1], [1, 4, 1], [1, 1, 4], [3, 3, 1], [1, 3, 3], [3, 1, 3]].map((w, k) => {
  const sum = w[0] + w[1] + w[2];
  return { at: w.map(value => value / sum), aim: [0, 1, 2].map(axis => 0.3 * Math.sin(1 + k * 2.4 + axis * 2.1)) };
});
const minus = (a, b) => a.map((value, k) => value - b[k]);
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
function reversedFaces(positions, indices) {
  const faces = [];
  for (let k = 0; k < indices.length; k += 3) {
    const [a, b, c] = indices.slice(k, k + 3).map(i => positions.slice(i * 3, i * 3 + 3));
    const ab = minus(b, a), ac = minus(c, a), n = cross(ab, ac), length = Math.hypot(...n);
    faces.push({ a, b, c, ab, ac, normal: n.map(value => value / (length || 1)), flat: length < 1e-12 });
  }
  const size = Math.max(...positions.map(Math.abs));
  const crosses = (from, aim, { a, ab, ac }) => {
    const h = cross(aim, ac), d = dot(ab, h);
    if (Math.abs(d) < 1e-12) return false;
    const s = minus(from, a), u = dot(s, h) / d, q = cross(s, ab), v = dot(aim, q) / d;
    return u >= 0 && v >= 0 && u + v <= 1 && dot(ac, q) / d > 0;
  };
  return faces.map(face => !face.flat && TRIES.every(({ at, aim }) => {
    const from = [0, 1, 2].map(axis => face.a[axis] * at[0] + face.b[axis] * at[1] + face.c[axis] * at[2] + face.normal[axis] * size * 1e-5);
    const way = face.normal.map((value, axis) => value + aim[axis]);
    return faces.filter(other => other !== face && crosses(from, way, other)).length % 2 === 1;
  }));
}

// --- Repère du jeu : chenilles au sol et centrées, avant vers −Z, en mètres ----------------------
function bounds(piece) {
  const min = [Infinity, Infinity, Infinity];
  const max = [-Infinity, -Infinity, -Infinity];
  for (const primitive of piece.mesh.primitives) {
    const positions = read(primitive.attributes.POSITION);
    for (let k = 0; k < positions.length; k += 3) {
      const p = apply(piece.world, positions.slice(k, k + 3));
      for (let axis = 0; axis < 3; axis++) { min[axis] = Math.min(min[axis], p[axis]); max[axis] = Math.max(max[axis], p[axis]); }
    }
  }
  return { min, max };
}
const left = bounds(byName.get('track_l'));
const right = bounds(byName.get('track_r'));
const ground = Math.min(left.min[1], right.min[1]);
const middle = (left.min[2] + left.max[2]) / 2;
const scale = TRACK_LENGTH / (left.max[2] - left.min[2]);
// La tête de l'export regarde vers +Z (−Y de Blender) : demi-tour autour de Y pour qu'elle regarde −Z.
const NORMALIZE = multiply(
  [-scale, 0, 0, 0, 0, scale, 0, 0, 0, 0, -scale, 0, 0, 0, 0, 1],
  [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, -ground, -middle, 1],
);
const round = value => Math.round(value * 1e5) / 1e5;

// --- Charnières --------------------------------------------------------------------------------
const pivots = new Map();
for (const pivot of PIVOTS) {
  for (const side of pivot.side ? ['L', 'R'] : [undefined]) {
    const name = side ? pivot.name.replace('_L', `_${side}`) : pivot.name;
    const parent = side && pivot.parent?.includes('_L') ? pivot.parent.replace('_L', `_${side}`) : pivot.parent;
    let at = pivot.at;
    if (at.center) {
      // Le centre d'une pièce (sans ses matériaux rangés ailleurs, SPLIT), repère du jeu.
      const piece = byName.get(side === 'R' ? at.center.replace(/_l$/, '_r') : at.center);
      if (!piece) throw new Error(`Charnière ${name} : pièce « ${at.center} » absente de l'export.`);
      const min = [Infinity, Infinity, Infinity];
      const max = [-Infinity, -Infinity, -Infinity];
      const matrix = multiply(NORMALIZE, piece.world);
      for (const primitive of piece.mesh.primitives) {
        if (SPLIT[at.center]?.[gltf.materials?.[primitive.material]?.name]) continue;
        const positions = read(primitive.attributes.POSITION);
        for (let k = 0; k < positions.length; k += 3) {
          const p = apply(matrix, positions.slice(k, k + 3));
          for (let axis = 0; axis < 3; axis++) { min[axis] = Math.min(min[axis], p[axis]); max[axis] = Math.max(max[axis], p[axis]); }
        }
      }
      at = min.map((value, axis) => (value + max[axis]) / 2);
    } else if (at.source) {
      // Un point du repère de l'export (côté gauche ; le droit en miroir sur X).
      const [x, y, z] = at.source;
      at = apply(NORMALIZE, [side === 'R' ? -x : x, y, z]);
    } else if (typeof at === 'string') {
      const source = byName.get(side === 'R' ? at.replace(/_l$/, '_r') : at);
      if (!source) throw new Error(`Charnière ${name} : pièce « ${at} » absente de l'export.`);
      at = apply(NORMALIZE, [source.world[12], source.world[13], source.world[14]]);
      // Les charnières de l'axe du robot sont sur son plan de symétrie.
      if (!pivot.side) at[0] = 0;
    }
    pivots.set(name, { name, parent, at: at.map(round), axis: pivot.axis, min: pivot.min, max: pivot.max, parts: new Map() });
  }
}

// --- Géométrie cuite dans le repère de sa charnière ---------------------------------------------
const linear = hex => [1, 3, 5].map(k => {
  const c = parseInt(hex.slice(k, k + 2), 16) / 255;
  return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
});
let triangles = 0;
for (const piece of pieces) {
  if (!piece.mesh) continue;
  const [pivotName, partName] = PARTS[leftOf(piece.name)];
  const side = /_r$/.test(piece.name) ? 'R' : 'L';
  const piecePivot = pivots.get(pivotName.replace('_L', `_${side}`));
  const piecePart = partName.replace('_L', `_${side}`);
  const matrix = multiply(NORMALIZE, piece.world);
  const normals = normalMatrix(matrix);
  const mirrored = det3(matrix) < 0;
  const half = Math.max(...bounds(piece).max.map((value, axis) => (axis ? 0 : Math.abs(value))));
  // Le crampon unique est répété par le moteur : il est centré sur lui-même et à plat.
  const grouser = piecePart === 'track_grouser';
  const norms = [0, 4, 8].map(k => Math.hypot(piece.world[k], piece.world[k + 1], piece.world[k + 2]));
  // Sans sa rotation : à plat, la crête en travers de la chenille (le moteur l'oriente sur la courroie).
  const pieceMatrix = grouser ? multiply(NORMALIZE, [norms[0], 0, 0, 0, 0, norms[1], 0, 0, 0, 0, norms[2], 0, 0, 0, 0, 1]) : matrix;
  for (const primitive of piece.mesh.primitives) {
    const material = gltf.materials?.[primitive.material]?.name ?? 'Material.002';
    const look = MATERIALS[material] ?? MATERIALS['Material.002'];
    // Une pièce de l'export qui réunit deux pièces du robot : ce matériau va à une autre charnière.
    const split = SPLIT[leftOf(piece.name)]?.[material];
    const pivot = split ? pivots.get(split[0].replace('_L', `_${side}`)) : piecePivot;
    const part = split ? split[1].replace('_L', `_${side}`) : piecePart;
    const alone = grouser || MIRROR.has(piece.name);
    const key = `${alone ? part : 'body'}|${look.glow && !grouser ? 'glow' : 'body'}`;
    const target = pivot.parts.get(key) ?? { name: alone ? part : look.glow ? `${pivot.name}_glow` : pivot.name, glow: Boolean(look.glow) && !grouser, positions: [], normals: [], colors: [], indices: [], parts: new Set() };
    pivot.parts.set(key, target);
    target.parts.add(part);
    const positions = read(primitive.attributes.POSITION);
    const normalData = read(primitive.attributes.NORMAL);
    const indices = primitive.indices === undefined ? positions.map((_, k) => k).slice(0, positions.length / 3) : read(primitive.indices);
    const base = target.positions.length / 3;
    const color = linear(look.color);
    const recolor = RECOLOR[leftOf(piece.name.toLowerCase())]?.[material];
    const scaleOnly = grouser ? normalMatrix(pieceMatrix) : normals;
    const reversed = reversedFaces(positions, indices);
    const count = reversed.filter(Boolean).length;
    if (count) console.warn(`Pièce « ${piece.name} » (${material}) : ${count} face(s) sur ${reversed.length} à l'envers dans l'export, retournées.`);
    // Un sommet par usage : une face retournée ou d'une autre couleur a ses propres sommets.
    const placed = new Map();
    const place = (index, turned, hex) => {
      const key = `${index}|${turned}|${hex}`;
      if (!placed.has(key)) {
        const p = apply(pieceMatrix, positions.slice(index * 3, index * 3 + 3));
        if (!grouser) for (let axis = 0; axis < 3; axis++) p[axis] -= pivot.at[axis];
        const n = apply(scaleOnly, normalData.slice(index * 3, index * 3 + 3), 0).map(value => (turned ? -value : value));
        const length = Math.hypot(...n) || 1;
        placed.set(key, base + placed.size);
        target.positions.push(...p);
        target.normals.push(...n.map(value => value / length));
        target.colors.push(...(hex ? linear(hex) : color));
      }
      return placed.get(key);
    };
    for (let k = 0; k < indices.length; k += 3) {
      const corners = indices.slice(k, k + 3);
      const turned = reversed[k / 3];
      let hex = '';
      if (recolor) {
        const normal = [0, 0, 0];
        let aside = 0;
        for (const index of corners) {
          apply(scaleOnly, normalData.slice(index * 3, index * 3 + 3), 0).forEach((value, axis) => { normal[axis] += value; });
          aside += Math.abs(apply(piece.world, positions.slice(index * 3, index * 3 + 3))[0]) / 3 / half;
        }
        const length = Math.hypot(...normal) || 1;
        hex = recolor(normal.map(value => value / length), aside);
      }
      const [a, b, c] = corners.map(index => place(index, turned, hex));
      const flip = mirrored !== turned;
      target.indices.push(a, flip ? c : b, flip ? b : c);
    }
    if (!grouser) triangles += indices.length / 3;
    // Déjà symétrique dans un futur export : rien à ajouter.
    const xs = positions.filter((_, k) => k % 3 === 0);
    if (MIRROR.has(piece.name) && (Math.min(...xs) >= 0 || Math.max(...xs) <= 0)) {
      const count = placed.size;
      const other = base + count;
      for (let v = base; v < other; v++) {
        // Le miroir passe par X = 0 du robot, comme la charnière qui porte la pièce.
        target.positions.push(-target.positions[v * 3], target.positions[v * 3 + 1], target.positions[v * 3 + 2]);
        target.normals.push(-target.normals[v * 3], target.normals[v * 3 + 1], target.normals[v * 3 + 2]);
        target.colors.push(...target.colors.slice(v * 3, v * 3 + 3));
      }
      for (const [a, b, c] of target.indices.slice(-indices.length).reduce((faces, index, k) => { if (k % 3 === 0) faces.push([]); faces.at(-1).push(index + count); return faces; }, [])) target.indices.push(a, c, b);
      triangles += indices.length / 3;
    }
  }
}
// Crampon : centré sur sa boîte (le moteur le pose sur la courroie).
for (const pivot of pivots.values()) {
  const grouser = pivot.parts.get('track_grouser|body');
  if (!grouser) continue;
  const min = [Infinity, Infinity, Infinity];
  const max = [-Infinity, -Infinity, -Infinity];
  for (let k = 0; k < grouser.positions.length; k++) { min[k % 3] = Math.min(min[k % 3], grouser.positions[k]); max[k % 3] = Math.max(max[k % 3], grouser.positions[k]); }
  for (let k = 0; k < grouser.positions.length; k++) grouser.positions[k] -= k % 3 === 1 ? min[1] : (min[k % 3] + max[k % 3]) / 2;
  console.log(`crampon : ${max.map((v, k) => (v - min[k]).toFixed(3)).join(' × ')} m`);
}

// --- Écriture : sommets fusionnés, normales en octets (KHR_mesh_quantization) -------------------
const chunks = [];
let length = 0;
function view(typed, target) {
  const bytes = Buffer.from(typed.buffer, typed.byteOffset, typed.byteLength);
  const padding = (4 - (bytes.length % 4)) % 4;
  chunks.push(bytes, Buffer.alloc(padding));
  const out = { buffer: 0, byteOffset: length, byteLength: bytes.length, ...(target ? { target } : {}) };
  length += bytes.length + padding;
  return out;
}
const json = {
  asset: { version: '2.0', generator: 'AGI-R tools/robot-beta/convert.mjs' },
  extensionsUsed: ['KHR_mesh_quantization'], extensionsRequired: ['KHR_mesh_quantization'],
  scene: 0, scenes: [{ name: 'R01', nodes: [0] }], nodes: [], meshes: [], materials: [
    { name: 'mat_body', pbrMetallicRoughness: { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.25, roughnessFactor: 0.45 } },
    { name: 'mat_glow', emissiveFactor: [0.5, 0.91, 1], pbrMetallicRoughness: { baseColorFactor: [0.004, 0.024, 0.033, 1], metallicFactor: 0, roughnessFactor: 0.3 } },
  ], accessors: [], bufferViews: [], buffers: [],
};
function accessor(typed, type, componentType, target, extra = {}) {
  json.bufferViews.push(view(typed, target));
  json.accessors.push({ bufferView: json.bufferViews.length - 1, componentType, count: typed.length / COMPONENTS[type], type, ...extra });
  return json.accessors.length - 1;
}
function primitiveOf(target) {
  // Sommets égaux (position, normale, couleur) fusionnés : l'export les répète par face.
  const keys = new Map();
  const positions = [], normals = [], colors = [], remap = [];
  for (let v = 0; v < target.positions.length / 3; v++) {
    const p = target.positions.slice(v * 3, v * 3 + 3).map(value => Math.round(value * 1e5) / 1e5);
    const n = target.normals.slice(v * 3, v * 3 + 3).map(value => Math.max(-127, Math.min(127, Math.round(value * 127))));
    const c = target.colors.slice(v * 3, v * 3 + 3).map(value => Math.round(value * 255));
    const key = `${p}|${n}|${c}`;
    let index = keys.get(key);
    if (index === undefined) {
      index = positions.length / 3;
      keys.set(key, index);
      positions.push(...p);
      normals.push(...n, 0);
      colors.push(...c, 255);
    }
    remap.push(index);
  }
  // Positions en entiers 16 bits : le nœud du maillage porte le décalage et l'échelle (KHR_mesh_quantization).
  const low = [0, 1, 2].map(axis => Math.min(...positions.filter((_, k) => k % 3 === axis)));
  const high = [0, 1, 2].map(axis => Math.max(...positions.filter((_, k) => k % 3 === axis)));
  const offset = low.map((value, axis) => (value + high[axis]) / 2);
  const extent = low.map((value, axis) => Math.max(1e-6, (high[axis] - value) / 2));
  // RIG-9 : le nœud étire les positions (échelle inégale par axe) ; Three.js tourne les normales par
  // l'inverse de cette échelle. On les écrit donc déjà multipliées par l'échelle : sinon un maillage
  // plat et long (le châssis) a ses faces éclairées de travers.
  for (let k = 0; k < normals.length; k += 4) {
    const n = [0, 1, 2].map(axis => normals[k + axis] * extent[axis]);
    const length = Math.hypot(...n) || 1;
    for (let axis = 0; axis < 3; axis++) normals[k + axis] = Math.max(-127, Math.min(127, Math.round((n[axis] / length) * 127)));
  }
  const quantized = [];
  for (let k = 0; k < positions.length; k += 3) {
    for (let axis = 0; axis < 3; axis++) quantized.push(Math.round(((positions[k + axis] - offset[axis]) / extent[axis]) * 32767));
    quantized.push(0);
  }
  const qmin = [0, 1, 2].map(axis => Math.min(...quantized.filter((_, k) => k % 4 === axis)));
  const qmax = [0, 1, 2].map(axis => Math.max(...quantized.filter((_, k) => k % 4 === axis)));
  const attributes = {
    POSITION: accessor(new Int16Array(quantized), 'VEC3', 5122, 34962, { normalized: true, min: qmin.map(v => v / 32767), max: qmax.map(v => v / 32767) }),
    NORMAL: accessor(new Int8Array(normals), 'VEC3', 5120, 34962, { normalized: true, byteStride: undefined }),
  };
  // Un octet de bourrage par normale : la foulée d'un attribut est un multiple de 4.
  json.bufferViews[json.accessors[attributes.NORMAL].bufferView].byteStride = 4;
  delete json.accessors[attributes.NORMAL].byteStride;
  json.accessors[attributes.NORMAL].count = normals.length / 4;
  json.bufferViews[json.accessors[attributes.POSITION].bufferView].byteStride = 8;
  json.accessors[attributes.POSITION].count = quantized.length / 4;
  if (!target.glow) attributes.COLOR_0 = accessor(new Uint8Array(colors), 'VEC4', 5121, 34962, { normalized: true });
  const indices = target.indices.map(index => remap[index]);
  const Index = positions.length / 3 > 65535 ? Uint32Array : Uint16Array;
  const primitive = { attributes, indices: accessor(new Index(indices), 'SCALAR', Index === Uint16Array ? 5123 : 5125, 34963), material: target.glow ? 1 : 0 };
  vertices += positions.length / 3;
  return { primitive, translation: offset.map(round), scale: extent.map(value => Math.round(value * 1e7) / 1e7) };
}
let vertices = 0;
const nodeIndex = new Map();
const order = [...pivots.values()];
for (const pivot of order) nodeIndex.set(pivot.name, nodeIndex.size);
for (const pivot of order) {
  const parentAt = pivot.parent ? pivots.get(pivot.parent).at : [0, 0, 0];
  const node = { name: pivot.name, translation: pivot.at.map((value, k) => round(value - parentAt[k])), children: [] };
  if (pivot.axis) node.extras = { agirAxis: pivot.axis, agirMin: pivot.min, agirMax: pivot.max };
  json.nodes.push(node);
}
for (const pivot of order) {
  if (pivot.parent) json.nodes[nodeIndex.get(pivot.parent)].children.push(nodeIndex.get(pivot.name));
  for (const target of pivot.parts.values()) {
    const { primitive, translation, scale } = primitiveOf(target);
    json.meshes.push({ name: [...target.parts].join('+'), primitives: [primitive] });
    json.nodes.push({ name: target.name === pivot.name ? `${pivot.name}_mesh` : target.name, mesh: json.meshes.length - 1, translation, scale, extras: { agirParts: [...target.parts] } });
    json.nodes[nodeIndex.get(pivot.name)].children.push(json.nodes.length - 1);
  }
}
// Repères : œil et lampe au centre de l'optique, prise entre les doigts.
const head = pivots.get('PIVOT_head_pitch');
const eyes = [...head.parts.values()].find(target => target.glow);
if (eyes) {
  let front = Infinity, y = 0, n = 0;
  for (let k = 0; k < eyes.positions.length; k += 3) { front = Math.min(front, eyes.positions[k + 2]); y += eyes.positions[k + 1]; n++; }
  for (const name of ['EMPTY_eye', 'EMPTY_lamp']) {
    json.nodes.push({ name, translation: [0, round(y / n), round(front)] });
    json.nodes[nodeIndex.get('PIVOT_head_pitch')].children.push(json.nodes.length - 1);
  }
}
for (const side of ['L', 'R']) {
  const a = pivots.get(`PIVOT_finger_${side}_A2`).at, b = pivots.get(`PIVOT_finger_${side}_B2`).at, wrist = pivots.get(`PIVOT_wrist_${side}`).at;
  json.nodes.push({ name: `EMPTY_grip_${side}`, translation: [0, 1, 2].map(k => round((a[k] + b[k]) / 2 - wrist[k])) });
  json.nodes[nodeIndex.get(`PIVOT_wrist_${side}`)].children.push(json.nodes.length - 1);
}
for (const node of json.nodes) if (node.children && !node.children.length) delete node.children;
json.buffers.push({ byteLength: length });
const jsonBytes = Buffer.from(JSON.stringify(json));
const jsonPadded = Buffer.concat([jsonBytes, Buffer.alloc((4 - (jsonBytes.length % 4)) % 4, 0x20)]);
const binBytes = Buffer.concat(chunks);
const header = Buffer.alloc(12);
header.writeUInt32LE(0x46546c67, 0); header.writeUInt32LE(2, 4); header.writeUInt32LE(12 + 8 + jsonPadded.length + 8 + binBytes.length, 8);
const chunk = (bytes, type) => { const head = Buffer.alloc(8); head.writeUInt32LE(bytes.length, 0); head.writeUInt32LE(type, 4); return Buffer.concat([head, bytes]); };
const glb = Buffer.concat([header, chunk(jsonPadded, 0x4e4f534a), chunk(binBytes, 0x004e4942)]);
// The plain model is kept in tools/ (docs/257); the game gets the one with its shade painted in.
if (output === 'public/robot/r01-beta.glb') writeFileSync('tools/robot-beta/r01-beta.plain.glb', glb);
writeFileSync(output, shade(glb));
console.log(`${output} : ${(glb.length / 1024).toFixed(1)} Ko, ${triangles} triangles (sans crampons), échelle ${scale.toFixed(4)}, ${vertices} sommets, ${json.meshes.length} maillages, ${pivots.size} charnières`);
