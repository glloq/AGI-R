// Étude d'évolution du robot (docs/41) : un rig paramétrique commun, trois habillages.
// Outil d'étude hors runtime : rien ici n'est chargé par le Player, le Studio ou le Lab.
// Unités : mètres. Avant du robot : −Z (convention du moteur). Y vers le haut.
import {
  BoxGeometry, BufferGeometry, CanvasTexture, CylinderGeometry, ExtrudeGeometry, Float32BufferAttribute, Group, Mesh,
  MeshStandardMaterial, RepeatWrapping, Shape, SRGBColorSpace,
} from 'three';

export const PALETTE = {
  yellow: '#f2b632', yellowDark: '#c98b12', black: '#1b2125', anthracite: '#2c3439',
  white: '#e9eef0', whiteDark: '#c3ccd1', lens: '#7fe8ff', lamp: '#fff3c4',
};

/** Cotes du rig, communes aux trois habillages (m). */
export const RIG = {
  axle: 0.068, trackX: 0.175, trackWidth: 0.07, trackHalf: 0.13, trackRadius: 0.06,
  legX: 0.12, thigh: 0.15, shinRest: 0.102, shinUp: 0.3,
  chassis: { front: -0.33, rear: 0.03, half: 0.1, top: 0.07, bottom: -0.07 },
  shoulder: [0.152, 0.05, -0.29], upperArm: 0.2, forearm: 0.19, hand: 0.07,
  neck: [0, 0.02, -0.26], neckRest: 0.05,
};

const deg = Math.PI / 180;

/** Étapes de déblocage, dans l'ordre du jeu. Chaque étape garde les modules des précédentes. */
export const STAGES = [
  { id: 'mini-tank', title: '0 · Mini tank', note: 'tête rentrée, tangage seul, lampe', level: 0, pose: { neck: 0, pitch: 8 * deg } },
  { id: 'cou-saut', title: '1 · Cou + saut', note: 'tête levée, lacet libre (état actuel)', level: 1, pose: { yaw: 28 * deg } },
  { id: 'camera', title: '2 · Caméra', note: 'objectif sur la joue droite', level: 2, pose: { yaw: -24 * deg } },
  { id: 'disquette', title: '3 · Disquette', note: 'lecteur à l’arrière de la tête', level: 3, pose: { yaw: 150 * deg / 6 } },
  { id: 'projecteur', title: '4 · Projecteur', note: 'tourelle escamotable au sommet', level: 4, pose: {} },
  { id: 'bras-plies', title: '5a · Bras (pliés)', note: 'pliés le long du flanc, sans support', level: 5, pose: {} },
  { id: 'bras', title: '5b · Bras (déployés)', note: 'mains en avant', level: 5, pose: { arms: 'forward' } },
  { id: 'jambes', title: '6 · Jambes', note: 'châssis levé, cuisse horizontale', level: 6, pose: { legs: 'up', arms: 'forward' } },
  { id: 'humanoide', title: '7 · Humanoïde', note: 'jambes tendues, bras le long du corps', level: 7, pose: { legs: 'stand', arms: 'down' } },
];

/** Séquence d'ouverture des bras demandée (5 images). */
export const ARM_SEQUENCE = [
  { title: '1 · Rangé', arms: { a: 0, p: 0, e: 180, g: 0, slide: 0 } },
  { title: '2 · Écarte les coudes', arms: { a: 20, p: 0, e: 180, g: 0, slide: 0 } },
  { title: '3 · Ouvre les mains', arms: { a: 20, p: 0, e: 180, g: 38, slide: 0 } },
  { title: '4 · Recule (dégage le pouce)', arms: { a: 20, p: 0, e: 180, g: 38, slide: 0.035 } },
  { title: '5 · Mains en avant', arms: { a: -3, p: 192, e: 34, g: 26, slide: 0 } },
];

/** Du char au bipède (5 images). */
/** Épaule en moyeu (docs/41) : un même axe, deux gestes selon la posture. */
export const SHOULDER_SEQUENCES = {
  char: [
    { title: '1 · Rangé', arms: { a: 0, p: 0, e: 180, g: 0, slide: 0 } },
    { title: '2 · Écarte (charnière 20°)', arms: { a: 20, p: 0, e: 180, g: 30, slide: 0.035 } },
    { title: '3 · Moyeu à 90°', arms: { a: 12, p: 90, e: 150, g: 20, slide: 0 } },
    { title: '4 · Moyeu à 150°', arms: { a: 4, p: 150, e: 80, g: 20, slide: 0 } },
    { title: '5 · Mains en avant (192°)', arms: { a: -3, p: 192, e: 34, g: 26, slide: 0 } },
  ],
  humanoide: [
    { title: '1 · Repos', arms: { a: 3, p: 0, e: 8, g: 10, slide: 0 } },
    { title: '2 · Écarte (charnière 20°)', arms: { a: 20, p: 0, e: 8, g: 10, slide: 0 } },
    { title: '3 · Balance (moyeu ±30°)', arms: { a: 4, p: -30, e: 25, g: 10, slide: 0 }, other: { a: 4, p: 30, e: 15, g: 10, slide: 0 } },
    { title: '4 · Tend devant (moyeu −90°)', arms: { a: 2, p: -90, e: 10, g: 25, slide: 0 } },
    { title: '5 · Lève (moyeu −170°)', arms: { a: 6, p: -170, e: 10, g: 25, slide: 0 } },
  ],
};

export const LEG_SEQUENCE = [
  { title: '1 · Char', legs: { shin: RIG.shinRest, thigh: 0, torso: 0 }, arms: 'forward' },
  { title: '2 · Le genou monte droit', legs: { shin: 0.2, thigh: 0, torso: 0 }, arms: 'forward' },
  { title: '3 · Châssis levé', legs: { shin: RIG.shinUp, thigh: 0, torso: 0 }, arms: 'forward' },
  { title: '4 · Bascule', legs: { shin: RIG.shinUp, thigh: 45, torso: 45 }, arms: { a: 4, p: -38, e: 14, g: 15, slide: 0 } },
  { title: '5 · Humanoïde', legs: { shin: RIG.shinUp, thigh: 90, torso: 90 }, arms: 'down' },
];

const ARM_POSES = {
  folded: ARM_SEQUENCE[0].arms,
  forward: ARM_SEQUENCE[4].arms,
  down: { a: 5, p: 0, e: 8, g: 12, slide: 0 },
};
const LEG_POSES = {
  rest: LEG_SEQUENCE[0].legs,
  up: LEG_SEQUENCE[2].legs,
  stand: LEG_SEQUENCE[4].legs,
};

/**
 * Rig R2 (2e retour du 2026-12-04) : visage à œil unique, tête qui rentre dans le châssis,
 * cuisses larges formant le flanc (genou à l'intérieur), bras plaqués contre le flanc.
 */
export const R2_DESIGNS = {
  R2: {
    name: 'R2 · chenilles triangulaires', pitch: 'Coque jaune, tête blanche à œil unique logée dans le châssis, flancs = cuisses, chenilles triangulaires.',
    parts: { rig: 'R2', track: 'B' },
    hull: 'yellow', hullDark: 'yellowDark', trim: 'white', mech: 'black', limb: 'white', joint: 'black', head: 'white', pod: 'anthracite', hub: 'yellow',
  },
  R2o: {
    name: 'R2o · chenilles ovales', pitch: 'Le même robot sur les chenilles ovales du R‑01 actuel.',
    parts: { rig: 'R2', track: 'A' },
    hull: 'yellow', hullDark: 'yellowDark', trim: 'white', mech: 'black', limb: 'white', joint: 'black', head: 'white', pod: 'anthracite', hub: 'yellow',
  },
};

export const R2_STAGES = [
  { id: 'mini-tank', title: '0 · Mini tank compact', note: 'tête dans le châssis, tangage seul, œil = lampe', level: 0, pose: { head: 'in' } },
  { id: 'tourelle', title: '1 · Tourelle + saut', note: 'tête télescopique sortie, lacet libre', level: 1, pose: { yaw: 28 * deg } },
  { id: 'camera', title: '2 · Caméra', note: 'bague d’objectif autour de l’œil', level: 2, pose: { yaw: -24 * deg } },
  { id: 'disquette', title: '3 · Disquette', note: 'lecteur sur le pont, derrière la tête', level: 3, pose: { yaw: 25 * deg } },
  { id: 'projecteur', title: '4 · Projecteur', note: 'iris clair au centre de l’œil', level: 4, pose: {} },
  { id: 'bras-plies', title: '5a · Bras (pliés, compact)', note: 'plaqués contre le flanc', level: 5, pose: { head: 'in' } },
  { id: 'bras', title: '5b · Bras (déployés)', note: 'mains en avant', level: 5, pose: { arms: 'forward' } },
  { id: 'jambes', title: '6 · Jambes', note: 'châssis levé, cuisse horizontale', level: 6, pose: { legs: 'up', arms: 'forward' } },
  { id: 'humanoide', title: '7 · Humanoïde', note: 'jambes tendues, bras le long du corps', level: 7, pose: { legs: 'stand', arms: 'down' } },
];

/** Les étapes d'un design (le rig R2 a les siennes). */
export function stagesOf(key) {
  return DESIGNS[key].parts?.rig === 'R2' ? R2_STAGES : STAGES;
}

/** Mélanges A × B (décision du 2026-12-04) : `parts` choisit la forme de chaque pièce. */
export const MIXES = {
  AB1: {
    name: 'AB1 · Atelier blindé', pitch: 'Coque jaune et tête à visière de A ; glacis et plastron rayés, chenilles triangulaires de B.',
    parts: { chassis: 'A', head: 'A', track: 'B', limb: 'A', stripes: true },
    hull: 'yellow', hullDark: 'yellowDark', trim: 'white', mech: 'black', limb: 'white', joint: 'black', head: 'yellow', pod: 'anthracite', hub: 'yellow',
  },
  AB2: {
    name: 'AB2 · Chantier à visière', pitch: 'Châssis noir en coin et glacis rayé de B ; tête jaune à deux yeux et chenilles ovales de A.',
    parts: { chassis: 'B', head: 'A', track: 'A', limb: 'B', stripes: true },
    hull: 'anthracite', hullDark: 'black', trim: 'yellow', mech: 'black', limb: 'yellow', joint: 'black', head: 'yellow', pod: 'anthracite', hub: 'yellow',
  },
  AB3: {
    name: 'AB3 · Cyclope jaune', pitch: 'Coque jaune de A ; tête blanche à œil unique et casquette, chenilles triangulaires de B.',
    parts: { chassis: 'A', head: 'B', track: 'B', limb: 'A', stripes: true },
    hull: 'yellow', hullDark: 'yellowDark', trim: 'white', mech: 'black', limb: 'white', joint: 'black', head: 'white', pod: 'yellow', hub: 'white',
  },
};

export const DESIGNS = {
  A: {
    name: 'A · Jouet d’atelier', pitch: 'Héritier direct du R‑01 : coque jaune chanfreinée, accents blancs, mécanique noire.',
    hull: 'yellow', hullDark: 'yellowDark', trim: 'white', mech: 'black', limb: 'white', joint: 'black', head: 'yellow', pod: 'anthracite', hub: 'yellow',
  },
  B: {
    name: 'B · Engin de chantier', pitch: 'Châssis noir en coin, blindages jaunes rayés, tête blanche à œil unique, chenilles triangulaires.',
    hull: 'anthracite', hullDark: 'black', trim: 'yellow', mech: 'black', limb: 'yellow', joint: 'black', head: 'white', pod: 'yellow', hub: 'white',
  },
  C: {
    name: 'C · Sonde blanche', pitch: 'Coque blanche à pans coupés, ceintures jaunes, tête capsule à visière noire, chenilles carénées.',
    hull: 'white', hullDark: 'whiteDark', trim: 'yellow', mech: 'black', limb: 'white', joint: 'yellow', head: 'white', pod: 'white', hub: 'yellow',
  },
  ...MIXES,
  ...R2_DESIGNS,
};

// ---------------------------------------------------------------------------------------------
// Primitives low poly (facettes franches, une couleur par pièce).

const materials = new Map();
function material(name) {
  let m = materials.get(name);
  if (m) return m;
  if (name === 'lens') m = new MeshStandardMaterial({ color: 0x0b2a33, emissive: 0x7fe8ff, emissiveIntensity: 1.1, roughness: 0.3 });
  else if (name === 'lamp') m = new MeshStandardMaterial({ color: 0x6b6247, emissive: 0xfff3c4, emissiveIntensity: 1.0, roughness: 0.3 });
  else if (name === 'glass') m = new MeshStandardMaterial({ color: 0x0c1418, roughness: 0.15, metalness: 0.6, flatShading: true });
  else if (name === 'hazard') m = new MeshStandardMaterial({ map: hazardTexture(), roughness: 0.6, flatShading: true });
  else m = new MeshStandardMaterial({ color: PALETTE[name], roughness: name === 'black' ? 0.8 : 0.55, metalness: 0.12, flatShading: true });
  materials.set(name, m);
  return m;
}

function hazardTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 64;
  const g = canvas.getContext('2d');
  g.fillStyle = PALETTE.yellow;
  g.fillRect(0, 0, 64, 64);
  g.fillStyle = PALETTE.black;
  for (let i = -64; i < 128; i += 32) {
    g.beginPath();
    g.moveTo(i, 64); g.lineTo(i + 16, 64); g.lineTo(i + 80, 0); g.lineTo(i + 64, 0);
    g.fill();
  }
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  texture.wrapS = texture.wrapT = RepeatWrapping;
  return texture;
}

function mesh(parent, geometry, color, position) {
  const m = new Mesh(geometry, material(color));
  m.castShadow = color !== 'lens' && color !== 'lamp';
  m.receiveShadow = true;
  if (position) m.position.set(...position);
  parent.add(m);
  return m;
}

function box(parent, size, position, color) {
  return mesh(parent, new BoxGeometry(...size), color, position);
}

/** Boîte dont la face du haut est réduite (tronc de pyramide), décalée de `shift` en Z. */
function taper(parent, size, top, position, color, shift = 0) {
  const geometry = new BoxGeometry(...size);
  const p = geometry.attributes.position;
  for (let i = 0; i < p.count; i++) {
    if (p.getY(i) > 0) {
      p.setX(i, p.getX(i) * top[0] / size[0]);
      p.setZ(i, p.getZ(i) * top[1] / size[2] + shift);
    }
  }
  geometry.computeVertexNormals();
  return mesh(parent, geometry, color, position);
}

/** Prisme à `sides` pans le long d'un axe. */
function prism(parent, radius, length, sides, axis, position, color, radiusEnd = radius) {
  const geometry = new CylinderGeometry(radiusEnd, radius, length, sides);
  if (axis === 'x') geometry.rotateZ(-Math.PI / 2);
  if (axis === 'z') geometry.rotateX(-Math.PI / 2);
  return mesh(parent, geometry, color, position);
}

/** Profil vu de côté (points [z, y]) extrudé sur `width` le long de X, centré. */
function profile(parent, points, width, position, color) {
  const shape = new Shape();
  points.forEach(([z, y], i) => (i ? shape.lineTo(z, y) : shape.moveTo(z, y)));
  const geometry = new ExtrudeGeometry(shape, { depth: width, bevelEnabled: false });
  geometry.translate(0, 0, -width / 2);
  geometry.rotateY(-Math.PI / 2);
  return mesh(parent, geometry, color, position);
}

/** Enveloppe convexe de cercles facettés (profil d'une chenille), sens trigonométrique. */
function hull(circles, grow = 0, facets = 10) {
  const points = [];
  for (const [z, y, r] of circles) {
    for (let k = 0; k < facets; k++) {
      const angle = (k + 0.5) * 2 * Math.PI / facets;
      points.push([z + (r + grow) * Math.cos(angle), y + (r + grow) * Math.sin(angle)]);
    }
  }
  points.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const cross = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const build = list => {
    const out = [];
    for (const p of list) {
      while (out.length >= 2 && cross(out[out.length - 2], out[out.length - 1], p) <= 1e-9) out.pop();
      out.push(p);
    }
    out.pop();
    return out;
  };
  return [...build(points), ...build([...points].reverse())];
}

/** Crampon : deux pans, 4 triangles (comme les patins instanciés du jeu). */
function ridgeGeometry(half, height) {
  const geometry = new BufferGeometry();
  const v = [
    -half, 0, -0.009, half, 0, -0.009, half, height, 0, -half, 0, -0.009, half, height, 0, -half, height, 0,
    -half, height, 0, half, height, 0, half, 0, 0.009, -half, height, 0, half, 0, 0.009, -half, 0, 0.009,
  ];
  geometry.setAttribute('position', new Float32BufferAttribute(v, 3));
  geometry.computeVertexNormals();
  return geometry;
}

// ---------------------------------------------------------------------------------------------
// Pièces.

function buildTrack(key, d, side) {
  const pod = new Group();
  const W = RIG.trackWidth;
  const R = RIG.trackRadius;
  const circles = key === 'B'
    ? [[-0.135, -0.012, 0.048], [0.125, -0.012, 0.048], [0.05, 0.062, 0.036]]
    : key === 'C'
      ? [[-0.125, -0.005, 0.055], [0.13, 0, R]]
      : [[-RIG.trackHalf, 0, R], [RIG.trackHalf, 0, R]];
  const outline = hull(circles);
  profile(pod, outline, W, null, 'black');
  // Flasque (ferme le côté) et roues en léger relief côté extérieur.
  profile(pod, hull(circles, -0.014), 0.012, [side * (W / 2 + 0.001), 0, 0], d.pod === 'white' ? 'anthracite' : d.pod);
  for (const [z, y, r] of circles) {
    prism(pod, r - 0.02, 0.012, 8, 'x', [side * (W / 2 + 0.008), y, z], d.hub);
    prism(pod, 0.012, 0.012, 6, 'x', [side * (W / 2 + 0.012), y, z], 'black');
  }
  if (key !== 'B') for (const z of [-0.065, 0, 0.065]) prism(pod, 0.018, 0.01, 6, 'x', [side * (W / 2 + 0.008), -0.03, z], d.hub);
  if (key === 'C') {
    // Carénage blanc sur la moitié haute.
    profile(pod, [[-0.19, 0.012], [-0.15, 0.07], [0.16, 0.074], [0.2, 0.012]], W + 0.012, [side * 0.004, 0, 0], 'white');
    box(pod, [0.012, 0.012, 0.3], [side * (W / 2 + 0.011), 0.018, 0.005], 'yellow');
  }
  // Crampons sur le pourtour.
  const ridge = ridgeGeometry(W / 2 + 0.002, 0.008);
  let carry = 0;
  for (let k = 0; k < outline.length; k++) {
    const [z0, y0] = outline[k];
    const [z1, y1] = outline[(k + 1) % outline.length];
    const length = Math.hypot(z1 - z0, y1 - y0);
    for (let s = carry; s < length; s += 0.042) {
      const t = s / length;
      const m = mesh(pod, ridge, 'anthracite', [0, y0 + (y1 - y0) * t, z0 + (z1 - z0) * t]);
      m.rotation.x = Math.atan2(y1 - y0, -(z1 - z0));
    }
    carry = (carry - length) % 0.042;
    if (carry < 0) carry += 0.042;
  }
  return pod;
}

function buildChassis(key, d, level, stripes) {
  const g = new Group();
  const { front, rear, half, top, bottom } = RIG.chassis;
  const W = half * 2;
  if (key === 'A') {
    profile(g, [[front, -0.03], [front + 0.03, bottom], [rear - 0.03, bottom], [rear, bottom + 0.03], [rear, top - 0.02], [rear - 0.03, top], [front + 0.06, top], [front, 0.02]], W, null, 'yellow');
    box(g, [W + 0.012, 0.05, 0.02], [0, -0.012, front + 0.004], 'white');
    box(g, [W - 0.05, 0.012, 0.2], [0, top, -0.13], 'yellowDark');
    box(g, [W - 0.04, 0.05, 0.07], [0, top + 0.02, -0.02], 'white');
    box(g, [W - 0.08, 0.03, 0.012], [0, top + 0.022, 0.018], 'black');
    for (let i = 0; i < 4; i++) box(g, [0.02, 0.016, 0.006], [-0.045 + i * 0.03, -0.012, front - 0.008], 'lens');
    // Ventre = plastron en posture humanoïde.
    box(g, [W - 0.05, 0.01, 0.13], [0, bottom - 0.003, -0.2], 'white');
    box(g, [W - 0.1, 0.012, 0.03], [0, bottom - 0.005, -0.23], 'black');
    if (stripes) {
      // Emprunts à B : glacis rayé sur le chanfrein avant, bande rayée sur le plastron.
      const glacis = box(g, [W - 0.03, 0.006, 0.07], [0, 0.047, front + 0.03], 'hazard');
      glacis.rotation.x = -Math.atan2(0.05, 0.06);
      box(g, [W - 0.05, 0.012, 0.03], [0, bottom - 0.004, -0.15], 'hazard');
    }
  } else if (key === 'B') {
    profile(g, [[front - 0.01, -0.045], [front + 0.02, bottom], [rear, bottom], [rear, top], [front + 0.13, top], [front - 0.01, -0.01]], W, null, 'anthracite');
    // Glacis rayé, capot jaune, bloc arrière blanc.
    const glacis = box(g, [W - 0.02, 0.008, 0.145], [0, 0.034, front + 0.062], 'hazard');
    glacis.rotation.x = -Math.atan2(0.08, 0.14);
    box(g, [W - 0.03, 0.012, 0.1], [0, top, -0.12], 'yellow');
    box(g, [W + 0.012, 0.06, 0.07], [0, top + 0.012, -0.01], 'white');
    box(g, [W - 0.06, 0.02, 0.012], [0, top + 0.02, 0.03], 'yellow');
    for (const s of [-1, 1]) box(g, [0.03, 0.014, 0.006], [s * 0.05, -0.03, front - 0.008], 'lens');
    box(g, [W - 0.04, 0.01, 0.15], [0, bottom - 0.003, -0.19], 'yellow');
    box(g, [W - 0.04, 0.012, 0.03], [0, bottom - 0.004, -0.19], 'hazard');
  } else {
    profile(g, [[front, -0.03], [front + 0.04, bottom], [rear - 0.04, bottom], [rear, -0.03], [rear, 0.03], [rear - 0.04, top], [front + 0.04, top], [front, 0.03]], W, null, 'white');
    for (const z of [-0.235, -0.065]) box(g, [W + 0.008, top - bottom + 0.008, 0.028], [0, 0, z], 'yellow');
    box(g, [W - 0.05, 0.01, 0.12], [0, top, -0.15], 'black');
    prism(g, 0.045, 0.04, 8, 'z', [0, 0.005, rear + 0.012], 'black');
    prism(g, 0.03, 0.012, 8, 'z', [0, 0.005, rear + 0.034], 'yellow');
    box(g, [0.09, 0.012, 0.006], [0, -0.005, front - 0.003], 'lens');
    prism(g, 0.045, 0.012, 8, 'y', [0, bottom - 0.004, -0.2], 'yellow');
    prism(g, 0.028, 0.014, 8, 'y', [0, bottom - 0.006, -0.2], 'black');
  }
  // Pas de garde-boue : rien sous les bras, pour laisser l'épaule libre en posture humanoïde.
  for (const s of [-1, 1]) {
    // Ergot au coin avant bas du flanc : le pouce s'y accroche, bras rangé.
    box(g, [0.05, 0.008, 0.012], [s * 0.125, RIG.shoulder[1] - 0.041, RIG.shoulder[2] - 0.012], d.mech);
    if (level < 5) {
      // Bras verrouillés : un carter fin, fixé au flanc par l'axe d'épaule, occupe leur place.
      box(g, [0.026, 0.04, RIG.upperArm + 0.03], [s * RIG.shoulder[0], RIG.shoulder[1] - 0.012, RIG.shoulder[2] + RIG.upperArm / 2], d.hullDark);
      box(g, [0.028, 0.008, RIG.upperArm + 0.034], [s * RIG.shoulder[0], RIG.shoulder[1] - 0.012, RIG.shoulder[2] + RIG.upperArm / 2], d.mech);
      box(g, [0.06, 0.02, 0.026], [s * 0.125, RIG.shoulder[1], RIG.shoulder[2]], d.mech);
    }
  }
  return g;
}

function buildHead(key, d, level) {
  const tilt = new Group();
  if (key === 'A') {
    taper(tilt, [0.2, 0.085, 0.15], [0.18, 0.13], null, 'yellow');
    box(tilt, [0.16, 0.05, 0.008], [0, -0.002, -0.074], 'black');
    for (const s of [-1, 1]) box(tilt, [0.045, 0.022, 0.006], [s * 0.045, 0.003, -0.08], 'lens');
    box(tilt, [0.1, 0.012, 0.1], [0, 0.045, 0], 'white');
  } else if (key === 'B') {
    box(tilt, [0.16, 0.095, 0.14], null, 'white');
    taper(tilt, [0.18, 0.022, 0.17], [0.16, 0.13], [0, 0.058, -0.012], 'yellow', 0.012);
    prism(tilt, 0.04, 0.03, 8, 'z', [0, -0.004, -0.078], 'black');
    prism(tilt, 0.026, 0.006, 8, 'z', [0, -0.004, -0.095], 'lens');
    box(tilt, [0.164, 0.014, 0.144], [0, -0.04, 0], 'anthracite');
  } else {
    prism(tilt, 0.056, 0.2, 8, 'x', null, 'white').rotation.x = Math.PI / 8;
    for (const s of [-1, 1]) prism(tilt, 0.059, 0.022, 8, 'x', [s * 0.07, 0, 0], 'yellow').rotation.x = Math.PI / 8;
    box(tilt, [0.115, 0.044, 0.012], [0, 0, -0.05], 'black');
    for (const s of [-1, 1]) prism(tilt, 0.013, 0.006, 6, 'z', [s * 0.028, 0, -0.058], 'lens');
  }
  // Lampe (présente dès l'étape 0) : joue gauche.
  const cheek = key === 'B' ? 0.08 : 0.1;
  box(tilt, [0.024, 0.04, 0.06], [-(cheek + 0.012), 0, -0.01], d.mech);
  box(tilt, [0.018, 0.03, 0.006], [-(cheek + 0.012), 0, -0.042], 'lamp');
  if (level >= 2) {
    // Caméra : objectif sur la joue droite.
    box(tilt, [0.022, 0.044, 0.05], [cheek + 0.011, 0, 0], d.mech);
    prism(tilt, 0.021, 0.05, 8, 'z', [cheek + 0.022, 0, -0.03], d.trim === 'white' ? 'white' : 'yellow');
    prism(tilt, 0.015, 0.012, 8, 'z', [cheek + 0.022, 0, -0.053], 'glass');
  }
  const crown = key === 'A' ? 0.051 : key === 'B' ? 0.069 : 0.052;
  if (level >= 3) {
    // Lecteur de disquette à l'arrière du sommet, disquette à moitié engagée.
    box(tilt, [0.09, 0.016, 0.022], [0, crown + 0.006, 0.045], 'black');
    box(tilt, [0.07, 0.045, 0.006], [0, crown + 0.03, 0.045], key === 'C' ? 'yellow' : 'anthracite');
    box(tilt, [0.04, 0.016, 0.008], [0, crown + 0.042, 0.045], 'white');
  }
  if (level >= 4) {
    // Projecteur : tourelle sortie au sommet, objectif chaud.
    box(tilt, [0.04, 0.014, 0.04], [0, crown + 0.006, -0.012], d.mech);
    box(tilt, [0.07, 0.04, 0.07], [0, crown + 0.032, -0.012], key === 'A' ? 'white' : d.head === 'white' ? 'yellow' : 'white');
    prism(tilt, 0.017, 0.02, 8, 'z', [0, crown + 0.032, -0.055], 'black');
    prism(tilt, 0.011, 0.004, 8, 'z', [0, crown + 0.032, -0.066], 'lamp');
  }
  return tilt;
}

function limb(parent, key, size, position, color) {
  // A et B : poutres carrées ; C : prismes à six pans. `size` = [largeur X, épaisseur Y, longueur Z].
  if (key === 'C') {
    const p = prism(parent, size[1] * 0.58, size[2], 6, 'z', position, color);
    p.scale.x = size[0] / size[1];
    return p;
  }
  return box(parent, size, position, color);
}

function buildArm(key, d, side, pose) {
  // Bras fins (22 × 20 mm) : deux tubes, des rotules à peine plus grosses.
  const shoulder = new Group();
  shoulder.rotation.order = 'YXZ';
  shoulder.rotation.set(-pose.p * deg, side * pose.a * deg, 0);
  prism(shoulder, 0.018, 0.03, 8, 'x', null, d.joint);
  const U = RIG.upperArm;
  const F = RIG.forearm;
  const fold = 0.014;
  limb(shoulder, key, [0.022, 0.02, U - 0.02], [0, 0, U / 2], d.limb);
  if (key === 'B') box(shoulder, [0.024, 0.022, 0.03], [0, 0, U / 2], 'hazard');
  if (key === 'C') box(shoulder, [0.026, 0.024, 0.014], [0, 0, U * 0.35], 'yellow');
  const elbow = new Group();
  elbow.position.set(0, -fold, U);
  elbow.rotation.x = pose.e * deg;
  shoulder.add(elbow);
  prism(elbow, 0.016, 0.028, 8, 'x', null, d.joint);
  // Avant-bras : fourreau, puis tige télescopique du poignet (« recule »).
  limb(elbow, key, [0.02, 0.018, F - 0.05], [0, fold, (F - 0.05) / 2 + 0.01], key === 'A' ? 'yellow' : d.limb);
  const wrist = new Group();
  wrist.position.set(0, fold, F - pose.slide);
  elbow.add(wrist);
  box(wrist, [0.012, 0.012, 0.06], [0, 0, -0.03], d.mech);
  box(wrist, [0.026, 0.022, 0.014], [0, 0, 0.005], d.mech);
  // Main : une palette large (côté −Y) et un pouce opposé plus étroit (côté +Y).
  const palm = new Group();
  palm.position.set(0, -0.008, 0.012);
  palm.rotation.x = pose.g * deg * 0.6;
  box(palm, [0.034, 0.006, RIG.hand], [0, 0, RIG.hand / 2], key === 'B' ? 'white' : d.limb === 'white' ? 'yellow' : 'white');
  wrist.add(palm);
  const thumb = new Group();
  thumb.position.set(0, 0.008, 0.012);
  thumb.rotation.x = -pose.g * deg;
  box(thumb, [0.012, 0.006, RIG.hand * 0.75], [0, 0, RIG.hand * 0.375], d.mech);
  wrist.add(thumb);
  return shoulder;
}

/**
 * Le robot à une étape (`level` 0–7), dans une pose.
 * pose : { neck (m), yaw, pitch (rad), arms: nom | {a, p, e, g, slide}, legs: nom | {shin, thigh, torso} }.
 */
export function buildRobot(key, level, pose = {}) {
  const d = DESIGNS[key];
  if (d.parts?.rig === 'R2') return buildRobotR2(d, level, pose);
  const k = { chassis: key, head: key, track: key, limb: key, stripes: false, ...d.parts };
  const root = new Group();
  const legs = typeof pose.legs === 'object' ? pose.legs : LEG_POSES[pose.legs ?? 'rest'];
  const arms = typeof pose.arms === 'object' ? pose.arms : ARM_POSES[pose.arms ?? 'folded'];
  const thigh = legs.thigh * deg;
  const kneeY = RIG.axle + legs.shin;
  const hip = [0, kneeY + RIG.thigh * Math.sin(thigh), RIG.thigh * Math.cos(thigh)];
  // En posture debout le bassin reste à l'aplomb des pieds : le genou recule avec la cuisse.
  const kneeZ = 0;

  for (const side of [-1, 1]) {
    const pod = buildTrack(k.track, d, side);
    pod.position.set(side * RIG.trackX, RIG.axle, 0);
    root.add(pod);
    // Jambe : fourreau fixé à la chenille, tige télescopique, genou, cuisse jusqu'à la hanche.
    const x = side * RIG.legX;
    box(root, [0.036, 0.085, 0.056], [x, RIG.axle + 0.035, kneeZ], d.limb === 'white' ? 'whiteDark' : d.limb);
    if (legs.shin > 0.12) {
      limb(root, k.limb, [0.026, 0.038, legs.shin - 0.06], [x, RIG.axle + 0.05 + (legs.shin - 0.06) / 2, kneeZ], 'anthracite').rotation.x = Math.PI / 2;
      if (k.limb !== 'A') box(root, [0.03, 0.02, 0.044], [x, RIG.axle + legs.shin * 0.55, kneeZ], d.trim);
    }
    prism(root, 0.03, 0.04, 8, 'x', [x, kneeY, kneeZ], d.joint);
    const leg = new Group();
    leg.position.set(x, kneeY, kneeZ);
    leg.rotation.x = -thigh;
    limb(leg, k.limb, [0.032, 0.042, RIG.thigh - 0.02], [0, 0, RIG.thigh / 2], d.limb);
    if (k.limb === 'B') box(leg, [0.034, 0.044, 0.03], [0, 0, RIG.thigh / 2], 'hazard');
    root.add(leg);
    prism(root, 0.027, 0.045, 8, 'x', [side * (RIG.legX - 0.004), hip[1], hip[2]], d.joint);
  }

  const chassis = buildChassis(k.chassis, d, level, k.stripes);
  chassis.position.set(...hip);
  chassis.rotation.x = legs.torso * deg;
  root.add(chassis);

  if (level >= 5) {
    for (const side of [-1, 1]) {
      const arm = buildArm(k.limb, d, side, arms);
      arm.position.set(side * RIG.shoulder[0], RIG.shoulder[1], RIG.shoulder[2]);
      chassis.add(arm);
      box(chassis, [0.05, 0.016, 0.02], [side * 0.122, RIG.shoulder[1], RIG.shoulder[2]], d.mech);
    }
  }

  // Cou : articulé à l'avant du châssis, il se redresse quand le torse se lève.
  const neck = new Group();
  neck.position.set(...RIG.neck);
  neck.rotation.x = -legs.torso * deg;
  chassis.add(neck);
  const length = pose.neck ?? (legs.torso > 60 ? 0.09 : RIG.neckRest);
  const base = 0.05;
  if (length > 0.01) prism(neck, 0.02, length + 0.02, 6, 'y', [0, base + length / 2 - 0.01, 0], 'anthracite');
  prism(neck, 0.04, 0.016, 8, 'y', [0, base + length, 0], d.mech);
  const head = new Group();
  head.position.set(0, base + length + 0.008 + 0.0425, 0);
  head.rotation.y = level >= 1 ? pose.yaw ?? 0 : 0;
  neck.add(head);
  const tilt = buildHead(k.head, d, level);
  tilt.rotation.x = -(pose.pitch ?? 0);
  head.add(tilt);
  return root;
}

// ---------------------------------------------------------------------------------------------
// Rig R2.

const R2 = { half: 0.092, shinX: 0.106, thighX: 0.133, shoulder: [0.16, 0.03, -0.29], neck: [0, -0.02, -0.26], headIn: 0.05, headUp: 0.17, headStand: 0.14 };

function buildChassisR2(d, level) {
  const g = new Group();
  const { front, rear, top, bottom } = RIG.chassis;
  const W = R2.half * 2;
  const well = -0.19;
  // Bloc arrière, plancher du puits de tête, deux joues : le puits est ouvert vers l'avant et le haut.
  profile(g, [[well, bottom], [rear - 0.03, bottom], [rear, bottom + 0.03], [rear, top - 0.02], [rear - 0.03, top], [well, top]], W, null, 'yellow');
  profile(g, [[front, -0.045], [front + 0.025, bottom], [well, bottom], [well, -0.025], [front, -0.025]], W, null, 'yellow');
  for (const s of [-1, 1]) {
    profile(g, [[front, -0.025], [well, -0.025], [well, top], [front + 0.05, top], [front, 0.03]], 0.03, [s * (R2.half - 0.015), 0, 0], 'yellow');
    // Épaulière : prolonge le flanc (la cuisse) jusqu'à l'avant, porte l'épaule.
    profile(g, [[front + 0.01, -0.02], [front + 0.04, -0.05], [-0.2, -0.05], [-0.2, 0.05], [front + 0.05, 0.05], [front + 0.01, 0.02]], 0.056, [s * 0.12, 0, 0], 'yellow');
    box(g, [0.058, 0.102, 0.022], [s * 0.12, 0, -0.225], 'hazard');
    // Ergot du pouce.
    box(g, [0.022, 0.006, 0.01], [s * 0.158, R2.shoulder[1] - 0.045, R2.shoulder[2] - 0.012], 'black');
    if (level < 5) {
      // Bras verrouillés : une baguette scellée à leur place.
      box(g, [0.014, 0.05, RIG.upperArm + 0.02], [s * 0.155, 0.016, R2.shoulder[2] + RIG.upperArm / 2], 'yellowDark');
      box(g, [0.016, 0.008, RIG.upperArm + 0.024], [s * 0.155, 0.016, R2.shoulder[2] + RIG.upperArm / 2], 'black');
    }
  }
  // Intérieur du puits, sombre.
  box(g, [0.124, 0.004, 0.14], [0, -0.022, -0.26], 'black');
  box(g, [0.124, 0.09, 0.004], [0, 0.022, well - 0.003], 'black');
  box(g, [W + 0.008, 0.026, 0.014], [0, -0.04, front + 0.002], 'white');
  // Pont : bande rayée, bloc batterie.
  box(g, [W - 0.03, 0.006, 0.03], [0, top + 0.002, -0.165], 'hazard');
  box(g, [W - 0.05, 0.04, 0.07], [0, top + 0.02, -0.025], 'white');
  box(g, [W - 0.09, 0.022, 0.012], [0, top + 0.02, 0.012], 'black');
  if (level >= 3) {
    // Lecteur de disquette sur le pont, disquette à moitié engagée.
    box(g, [0.09, 0.012, 0.022], [0, top + 0.005, -0.105], 'black');
    box(g, [0.07, 0.042, 0.006], [0, top + 0.028, -0.105], 'anthracite');
    box(g, [0.04, 0.014, 0.008], [0, top + 0.038, -0.105], 'white');
  }
  // Ventre = plastron en posture humanoïde.
  box(g, [W - 0.05, 0.01, 0.15], [0, bottom - 0.003, -0.13], 'white');
  box(g, [W - 0.05, 0.012, 0.028], [0, bottom - 0.004, -0.085], 'hazard');
  box(g, [W - 0.11, 0.012, 0.028], [0, bottom - 0.005, -0.165], 'black');
  return g;
}

function buildHeadR2(level) {
  const tilt = new Group();
  box(tilt, [0.12, 0.085, 0.12], null, 'white');
  box(tilt, [0.1, 0.065, 0.006], [0, 0, -0.061], 'black');
  // Un seul œil : lampe dès le départ, puis caméra (bague), puis projecteur (iris).
  prism(tilt, 0.03, 0.012, 8, 'z', [0, 0, -0.066], 'anthracite');
  if (level >= 2) prism(tilt, 0.036, 0.02, 8, 'z', [0, 0, -0.07], 'yellow');
  const z = level >= 2 ? -0.081 : -0.073;
  prism(tilt, 0.022, 0.004, 8, 'z', [0, 0, z], 'lens');
  if (level >= 4) {
    prism(tilt, 0.013, 0.004, 8, 'z', [0, 0, z - 0.003], 'glass');
    prism(tilt, 0.008, 0.004, 8, 'z', [0, 0, z - 0.006], 'lamp');
  }
  return tilt;
}

function buildRobotR2(d, level, pose) {
  const root = new Group();
  const legs = typeof pose.legs === 'object' ? pose.legs : LEG_POSES[pose.legs ?? 'rest'];
  const bothArms = typeof pose.arms === 'object' ? pose.arms : ARM_POSES[pose.arms ?? 'folded'];
  const thigh = legs.thigh * deg;
  const kneeY = RIG.axle + legs.shin;
  const hip = [0, kneeY + RIG.thigh * Math.sin(thigh), RIG.thigh * Math.cos(thigh)];
  for (const side of [-1, 1]) {
    const tag = side < 0 ? 'L' : 'R';
    const pod = buildTrack(d.parts.track, d, side);
    pod.name = `Chenille_${tag}`;
    pod.position.set(side * RIG.trackX, RIG.axle, 0);
    root.add(pod);
    // Tibia et genou à l'intérieur, entre le châssis et la cuisse.
    const x = side * R2.shinX;
    box(pod, [0.024, 0.085, 0.05], [x - side * RIG.trackX, 0.035, 0], 'anthracite');
    box(pod, [0.03, 0.026, 0.04], [side * 0.13 - side * RIG.trackX, 0.012, 0], 'anthracite');
    // Genou : il monte droit au-dessus du centre de la chenille (glissière verticale).
    const knee = new Group();
    knee.name = `SLIDE_Genou_${tag}`;
    knee.userData = { agirRole: 'slide', agirAxis: 'y', agirTravel: RIG.shinUp - RIG.shinRest };
    knee.position.set(0, kneeY, 0);
    root.add(knee);
    if (legs.shin > 0.12) {
      box(knee, [0.018, legs.shin - 0.06, 0.032], [x, -legs.shin + 0.05 + (legs.shin - 0.06) / 2, 0], 'white');
      box(knee, [0.022, 0.016, 0.038], [x, -legs.shin * 0.45, 0], 'black');
    }
    prism(knee, 0.026, 0.024, 8, 'x', [x, 0, 0], 'black');
    // Cuisse : plaque large, c'est le flanc du char.
    const leg = new Group();
    leg.name = `PIVOT_Cuisse_${tag}`;
    leg.userData = { agirRole: 'pivot', agirAxis: 'x', agirTravel: 90 };
    leg.position.set(side * R2.thighX, kneeY, 0);
    leg.rotation.x = -thigh;
    profile(leg, [[-0.045, -0.025], [0.02, -0.05], [0.17, -0.05], [0.19, -0.02], [0.19, 0.035], [0.17, 0.05], [-0.045, 0.05]], 0.03, null, 'yellow');
    box(leg, [0.032, 0.102, 0.022], [0, 0, 0.075], 'hazard');
    prism(leg, 0.028, 0.008, 8, 'x', [side * 0.017, 0, RIG.thigh], 'black');
    prism(leg, 0.014, 0.008, 6, 'x', [side * 0.02, 0, RIG.thigh], 'yellow');
    root.add(leg);
  }
  const chassis = buildChassisR2(d, level);
  chassis.name = 'PIVOT_Chassis';
  chassis.userData = { agirRole: 'pivot', agirAxis: 'x', agirTravel: 90 };
  root.name = 'R2';
  chassis.position.set(...hip);
  chassis.rotation.x = legs.torso * deg;
  root.add(chassis);
  if (level >= 5) {
    for (const side of [-1, 1]) {
      const tag = side < 0 ? 'L' : 'R';
      const arms = side < 0 && pose.armsLeft ? pose.armsLeft : bothArms;
      const arm = buildArm('A', d, side, arms);
      // Noms de la chaîne du bras (épaule › coude › poignet › palette, pouce).
      const group = node => node.children.filter(child => child.isGroup);
      const elbow = group(arm)[0];
      const wrist = group(elbow)[0];
      const [palm, thumb] = group(wrist);
      // Épaule en moyeu : le moyeu à six pans tourne autour de l'axe gauche-droite (fixé au
      // flanc) ; la charnière d'écartement est portée par le moyeu.
      const hub = new Group();
      hub.name = `PIVOT_Epaule_${tag}`;
      hub.userData = { agirRole: 'pivot', agirAxis: 'x', agirTravel: 190 };
      hub.rotation.x = -arms.p * deg;
      prism(hub, 0.03, 0.02, 6, 'x', [-side * 0.006, 0, 0], 'black');
      prism(hub, 0.014, 0.008, 6, 'x', [side * 0.006, 0, 0], 'yellow');
      arm.name = `PIVOT_Ecart_${tag}`;
      arm.userData = { agirRole: 'pivot', agirAxis: 'y', agirTravel: 20 };
      arm.rotation.set(0, side * arms.a * deg, 0);
      arm.position.set(side * 0.012, 0, 0);
      // Variante « avant-bras au-dessus » (pose.armTop) : la chaîne est retournée en Y, le coude
      // plie donc vers le dessus du châssis. Roulis (arms.roll) : le bras tourne sur sa longueur.
      const roll = new Group();
      roll.name = `PIVOT_Bras_Roulis_${tag}`;
      roll.userData = { agirRole: 'pivot', agirAxis: 'z', agirTravel: 180 };
      for (const child of [...arm.children]) roll.add(child);
      roll.rotation.z = (arms.roll ?? 0) * deg;
      if (pose.armTop) roll.scale.y = -1;
      arm.add(roll);
      hub.add(arm);
      elbow.name = `PIVOT_Coude_${tag}`;
      wrist.name = `SLIDE_Poignet_${tag}`;
      palm.name = `PIVOT_Palette_${tag}`;
      thumb.name = `PIVOT_Pouce_${tag}`;
      elbow.userData = { agirRole: 'pivot', agirAxis: 'x', agirTravel: 180 };
      wrist.userData = { agirRole: 'slide', agirAxis: 'z', agirTravel: 0.035 };
      hub.position.set(side * R2.shoulder[0], R2.shoulder[1], R2.shoulder[2]);
      chassis.add(hub);
    }
  }
  // Tête : mât télescopique articulé au fond du puits ; il bascule vers l'avant quand le torse se lève.
  const neck = new Group();
  neck.name = 'PIVOT_Cou';
  neck.userData = { agirRole: 'pivot', agirAxis: 'x', agirTravel: 90 };
  neck.position.set(...R2.neck);
  neck.rotation.x = -legs.torso * deg;
  chassis.add(neck);
  const h = pose.neck ?? (pose.head === 'in' ? R2.headIn : legs.torso > 60 ? R2.headStand : R2.headUp);
  if (h > 0.08) {
    prism(neck, 0.018, h - 0.04, 6, 'y', [0, (h - 0.04) / 2, 0], 'anthracite');
    prism(neck, 0.032, 0.012, 8, 'y', [0, h - 0.05, 0], 'black');
  }
  const head = new Group();
  head.name = 'SLIDE_Tete_Lacet';
  head.userData = { agirRole: 'slide', agirAxis: 'y', agirTravel: R2.headUp - R2.headIn };
  head.position.set(0, h, 0);
  head.rotation.y = level >= 1 && pose.head !== 'in' ? pose.yaw ?? 0 : 0;
  neck.add(head);
  const tilt = buildHeadR2(level);
  tilt.name = 'PIVOT_Tete_Tangage';
  tilt.rotation.x = -(pose.pitch ?? 0);
  head.add(tilt);
  return root;
}

export function countTriangles(object) {
  let total = 0;
  object.traverse(node => {
    if (!node.isMesh) return;
    const g = node.geometry;
    total += (g.index ? g.index.count : g.attributes.position.count) / 3;
  });
  return Math.round(total);
}
