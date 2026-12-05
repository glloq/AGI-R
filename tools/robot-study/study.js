// Planches de rendu de l'étude (docs/41). `?sheet=…&design=…` dessine une planche dans #out ;
// sans paramètre, visionneuse : design, étape, glisser pour tourner. Rendu à la demande seulement.
import {
  Color, DirectionalLight, HemisphereLight, Mesh, PerspectiveCamera, PlaneGeometry, Scene, ShadowMaterial, SRGBColorSpace,
  Vector3, WebGLRenderer, PCFShadowMap,
} from 'three';
import { ARM_SEQUENCE, buildRobot, countTriangles, DESIGNS, LEG_SEQUENCE, MIXES, PALETTE, R2_DESIGNS, SHOULDER_SEQUENCES, STAGES, stagesOf } from './model.js';

const BACKGROUND = '#cfd5d8';
const FOV = 22;
const renderer = new WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
renderer.outputColorSpace = SRGBColorSpace;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = PCFShadowMap;

function makeScene(background) {
  const scene = new Scene();
  scene.background = new Color(background);
  scene.add(new HemisphereLight(0xffffff, 0x8a8f94, 1.5));
  const sun = new DirectionalLight(0xffffff, 2.4);
  sun.position.set(-1.6, 3, -2.2);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -1.2, right: 1.2, top: 1.4, bottom: -0.6, near: 0.5, far: 8 });
  sun.shadow.bias = -0.0015;
  scene.add(sun);
  const fill = new DirectionalLight(0xffffff, 0.7);
  fill.position.set(2, 1.2, 1.5);
  scene.add(fill);
  const ground = new Mesh(new PlaneGeometry(8, 8), new ShadowMaterial({ opacity: 0.28 }));
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  scene.add(ground);
  return scene;
}

/** Vues : azimut autour de Y (0 = de face, le robot regarde −Z), élévation, en degrés. */
const VIEWS = {
  front34: { label: '3/4 avant', az: 35, el: 18 },
  front: { label: 'Face', az: 0, el: 6 },
  side: { label: 'Profil', az: 90, el: 6 },
  back34: { label: '3/4 arrière', az: 145, el: 18 },
  game: { label: 'Vue jeu (plongée)', az: 205, el: 48 },
  top34: { label: 'Plongée avant', az: 30, el: 38 },
};

/** Rend un robot dans une case et renvoie le canvas WebGL (à copier aussitôt). */
function renderCell(robot, view, frame, width, height, background = BACKGROUND) {
  const scene = makeScene(background);
  scene.add(robot);
  renderer.setPixelRatio(1);
  renderer.setSize(width, height, false);
  const camera = new PerspectiveCamera(FOV, width / height, 0.05, 30);
  const distance = (frame.height / 2) / Math.tan(FOV * Math.PI / 360);
  const az = view.az * Math.PI / 180;
  const el = view.el * Math.PI / 180;
  const target = new Vector3(frame.x ?? 0, frame.centre, frame.z ?? -0.04);
  camera.position.set(
    target.x - Math.sin(az) * Math.cos(el) * distance,
    target.y + Math.sin(el) * distance,
    target.z - Math.cos(az) * Math.cos(el) * distance,
  );
  camera.lookAt(target);
  renderer.render(scene, camera);
  scene.remove(robot);
  return renderer.domElement;
}

const SCALE = 2;
const TANK = { centre: 0.2, height: 0.62 };
const TALL = { centre: 0.5, height: 1.2 };

function sheet(title, subtitle, rows, cellWidth, cellHeight) {
  const columns = Math.max(...rows.map(row => row.cells.length));
  const pad = 20 * SCALE;
  const head = 74 * SCALE;
  const caption = 46 * SCALE;
  const rowHead = rows.some(row => row.label) ? 26 * SCALE : 0;
  const out = document.getElementById('out');
  out.width = pad * 2 + columns * cellWidth + (columns - 1) * pad / 2;
  out.height = head + rows.length * (cellHeight + caption + rowHead) + pad;
  out.style.width = `${out.width / SCALE}px`;
  const g = out.getContext('2d');
  g.fillStyle = '#14181b';
  g.fillRect(0, 0, out.width, out.height);
  g.fillStyle = PALETTE.yellow;
  g.fillRect(pad, 22 * SCALE, 6 * SCALE, 34 * SCALE);
  g.fillStyle = '#ffffff';
  g.font = `600 ${22 * SCALE}px system-ui, sans-serif`;
  g.fillText(title, pad + 16 * SCALE, 38 * SCALE);
  g.fillStyle = '#aab4ba';
  g.font = `${13 * SCALE}px system-ui, sans-serif`;
  g.fillText(subtitle, pad + 16 * SCALE, 58 * SCALE);
  rows.forEach((row, r) => {
    const top = head + r * (cellHeight + caption + rowHead);
    if (row.label) {
      g.fillStyle = PALETTE.yellow;
      g.font = `600 ${13 * SCALE}px system-ui, sans-serif`;
      g.fillText(row.label.toUpperCase(), pad, top + 16 * SCALE);
    }
    row.cells.forEach((cell, c) => {
      const x = pad + c * (cellWidth + pad / 2);
      const y = top + rowHead;
      const robot = buildRobot(cell.design, cell.level, cell.pose);
      const triangles = countTriangles(robot);
      g.drawImage(renderCell(robot, cell.view, cell.frame, cellWidth, cellHeight, cell.dark ? '#2a3136' : BACKGROUND), x, y);
      g.fillStyle = '#ffffff';
      g.font = `600 ${14 * SCALE}px system-ui, sans-serif`;
      g.fillText(cell.title, x, y + cellHeight + 20 * SCALE);
      g.fillStyle = '#aab4ba';
      g.font = `${12 * SCALE}px system-ui, sans-serif`;
      g.fillText(`${cell.note ? `${cell.note} · ` : ''}${triangles} tri`, x, y + cellHeight + 38 * SCALE);
    });
  });
  document.title = 'prêt';
}

const stageCell = (design, stage, view, frame) => ({ design, level: stage.level, pose: stage.pose, view, frame, title: stage.title, note: stage.note });

const SHEETS = {
  evolution(design) {
    const w = 300 * SCALE;
    sheet(`${DESIGNS[design].name} — évolution`, DESIGNS[design].pitch, [
      { label: 'Châssis char — même échelle', cells: stagesOf(design).slice(0, 5).map(s => stageCell(design, s, VIEWS.front34, TANK)) },
      { label: 'Membres — échelle réduite (case de 1,2 m)', cells: stagesOf(design).slice(5).map(s => stageCell(design, s, VIEWS.front34, s.level >= 6 ? TALL : { centre: 0.2, height: 0.98, z: -0.2 })) },
    ], w, 300 * SCALE);
  },
  planche(design) {
    const all = stagesOf(design);
    const keys = all === STAGES ? [all[0], all[4], all[7], all[8]] : [all[0], all[4], all[5], all[7], all[8]];
    sheet(`${DESIGNS[design].name} — planche tous angles`, 'Les mêmes pièces sous cinq angles : face, 3/4 avant, profil, 3/4 arrière, plongée du jeu.',
      keys.map(stage => ({
        label: stage.title,
        cells: ['front', 'front34', 'side', 'back34', 'game'].map(v => {
          const frame = stage.level >= 6 ? TALL : TANK;
          return { ...stageCell(design, stage, VIEWS[v], v === 'game' ? { ...frame, height: frame.height * 1.3 } : frame), title: VIEWS[v].label, note: '' };
        }),
      })), 260 * SCALE, 260 * SCALE);
  },
  bras(design) {
    const near = { centre: 0.2, height: 0.62, z: -0.08 };
    const wide = { centre: 0.18, height: 0.95, z: -0.2 };
    const hand = { centre: 0.16, height: 0.3, z: -0.27, x: -0.15 };
    const cells = (view, frame) => ARM_SEQUENCE.map((step, i) => ({ design, level: 5, pose: { arms: step.arms }, view, frame: typeof frame === 'function' ? frame(i) : frame, title: step.title }));
    sheet(`${DESIGNS[design].name} — ouverture des bras`, 'Rangés le long du flanc, sans support dessous, le pouce accroché à un ergot au coin avant bas. Le poignet télescopique recule pour le dégager.', [
      { label: 'Plongée avant (image 5 à échelle réduite)', cells: cells(VIEWS.top34, i => (i === 4 ? wide : near)) },
      { label: 'Gros plan sur la main gauche', cells: cells({ az: 55, el: 14 }, i => (i === 4 ? { centre: 0.14, height: 0.42, z: -0.62, x: -0.17 } : hand)) },
    ], 300 * SCALE, 260 * SCALE);
  },
  epaule(design) {
    const char = SHOULDER_SEQUENCES.char;
    const man = SHOULDER_SEQUENCES.humanoide;
    const wide = { centre: 0.24, height: 0.98, z: -0.2 };
    sheet(`${DESIGNS[design].name} — épaule en moyeu`, 'Un moyeu à six pans sur le flanc (axe gauche-droite), puis une charnière d’écartement. Le même axe sert les deux postures.', [
      { label: 'Char : le bras passe par le haut', cells: char.map(step => ({ design, level: 5, pose: { arms: step.arms }, view: VIEWS.front34, frame: wide, title: step.title })) },
      { label: 'Char, profil', cells: char.map(step => ({ design, level: 5, pose: { arms: step.arms }, view: VIEWS.side, frame: wide, title: step.title })) },
      { label: 'Humanoïde : balancer, tendre, lever', cells: man.map(step => ({ design, level: 7, pose: { legs: 'stand', arms: step.arms, armsLeft: step.other }, view: VIEWS.front34, frame: { centre: 0.56, height: 1.35 }, title: step.title })) },
      { label: 'Humanoïde, profil', cells: man.map(step => ({ design, level: 7, pose: { legs: 'stand', arms: step.arms, armsLeft: step.other }, view: VIEWS.side, frame: { centre: 0.56, height: 1.35, z: -0.1 }, title: step.title })) },
    ], 280 * SCALE, 300 * SCALE);
  },
  coude(design) {
    const stand = { centre: 0.56, height: 1.35, z: -0.1 };
    const tank = { centre: 0.22, height: 1.15, z: -0.14 };
    const row = (label, level, base, frame, poses) => ({
      label,
      cells: poses.flatMap(([title, arms]) => [
        { design, level, pose: { ...base, arms, armTop: true }, view: VIEWS.side, frame, title, note: 'profil' },
        { design, level, pose: { ...base, arms, armTop: true }, view: VIEWS.front34, frame, title, note: '3/4 avant' },
      ]),
    });
    sheet(`${DESIGNS[design].name} — avant-bras au-dessus`, 'Le coude plie vers le dessus du châssis, qui devient le dos une fois debout. Un roulis du bras sur sa longueur corrige le sens.', [
      row('Char', 5, {}, tank, [
        ['Rangé, avant-bras dessus', { a: 0, p: 0, e: 180, g: 0, slide: 0 }],
        ['Mains en avant : plie vers le bas', { a: -3, p: 185, e: 40, g: 26, slide: 0 }],
        ['Atteint le sol', { a: -3, p: 178, e: 75, g: 30, slide: 0 }],
      ]),
      row('Humanoïde, sans roulis', 7, { legs: 'stand' }, stand, [
        ['Repos', { a: 4, p: 0, e: 6, g: 10, slide: 0 }],
        ['Coude plié : part vers l’arrière', { a: 4, p: 0, e: 80, g: 10, slide: 0 }],
        ['Bras devant : plie vers le bas', { a: 3, p: -80, e: 70, g: 25, slide: 0 }],
      ]),
      row('Humanoïde, roulis du bras à 180°', 7, { legs: 'stand' }, stand, [
        ['Repos', { a: 4, p: 0, e: 6, g: 10, slide: 0, roll: 180 }],
        ['Coude plié : vient devant', { a: 4, p: 0, e: 80, g: 10, slide: 0, roll: 180 }],
        ['Bras devant : plie vers le haut', { a: 3, p: -60, e: 70, g: 25, slide: 0, roll: 180 }],
      ]),
    ], 235 * SCALE, 270 * SCALE);
  },
  jambes(design) {
    sheet(`${DESIGNS[design].name} — du char à l’humanoïde`, 'Pied au centre de la chenille, genou qui monte droit (tige télescopique), cuisse horizontale reliée à l’arrière du châssis, puis bascule.', [
      { label: 'Profil', cells: LEG_SEQUENCE.map(step => ({ design, level: 7, pose: { legs: step.legs, arms: step.arms }, view: VIEWS.side, frame: { ...TALL, z: -0.16 }, title: step.title })) },
      { label: '3/4 avant', cells: LEG_SEQUENCE.map(step => ({ design, level: 7, pose: { legs: step.legs, arms: step.arms }, view: VIEWS.front34, frame: TALL, title: step.title })) },
    ], 280 * SCALE, 330 * SCALE);
  },
  comparatif(_design, set = 'base') {
    const keys = [STAGES[1], STAGES[4], STAGES[6], STAGES[7], STAGES[8]];
    const list = set === 'r2' ? Object.keys(R2_DESIGNS) : set === 'mix' ? Object.keys(MIXES) : ['A', 'B', 'C'];
    const pick = design => (set === 'r2' ? [0, 1, 4, 5, 7, 8].map(i => stagesOf(design)[i]) : keys);
    sheet(set === 'r2' ? 'Rig R2 : deux trains de chenilles' : set === 'mix' ? 'Mélanges A × B' : 'Comparatif des trois directions', set === 'r2' ? 'Œil unique, tête logée dans le châssis, cuisses = flancs, bras plaqués.' : set === 'mix' ? 'Trois façons de croiser A et B. Bras fins, rien sous les bras en mode char.' : 'Même rig, mêmes articulations, mêmes étapes : seul l’habillage change (jaune, noir, blanc).',
      list.map(design => ({
        label: DESIGNS[design].name,
        cells: pick(design).map(stage => ({ ...stageCell(design, stage, VIEWS.front34, stage.level >= 6 ? TALL : stage.pose.arms ? { centre: 0.2, height: 0.98, z: -0.2 } : TANK), note: '' })),
      })), 280 * SCALE, 300 * SCALE);
  },
  lisibilite(_design, set = 'base') {
    // Taille du jeu : le robot occupe quelques dizaines de pixels, en plongée, sur fond sombre.
    const keys = [STAGES[0], STAGES[4], STAGES[6], STAGES[7], STAGES[8]];
    const out = [];
    for (const design of set === 'r2' ? Object.keys(R2_DESIGNS) : set === 'mix' ? Object.keys(MIXES) : ['A', 'B', 'C']) {
      out.push({
        label: DESIGNS[design].name,
        cells: (set === 'r2' ? [0, 4, 6, 7, 8].map(i => stagesOf(design)[i]) : keys).map(stage => ({ ...stageCell(design, stage, VIEWS.game, { centre: 0.45, height: 2.6 }), note: '' })),
      });
    }
    sheetDark('Lisibilité à la taille du jeu', 'Plongée arrière, robot à ~12 % de la hauteur de l’image, sol sombre : la silhouette et le code couleur doivent suffire.', out);
  },
};

function sheetDark(title, subtitle, rows) {
  sheet(title, subtitle, rows.map(row => ({ ...row, cells: row.cells.map(cell => ({ ...cell, dark: true })) })), 220 * SCALE, 180 * SCALE);
}

/**
 * Base pour Blender : le rig R2 complet en GLB, hiérarchie et pivots nommés, avant vers +Z
 * (l'export glTF de Blender place alors l'avant sur −Y). `window.exportGlb(design, pose)`.
 */
window.exportGlb = async (design, pose) => {
  const { GLTFExporter } = await import('three/examples/jsm/exporters/GLTFExporter.js');
  const robot = buildRobot(design, 7, pose);
  robot.rotation.y = Math.PI;
  robot.traverse(node => {
    if (!node.isMesh) return;
    const siblings = node.parent.children.filter(child => child.isMesh);
    node.name = `${node.parent.name.replace(/^(PIVOT|SLIDE)_/, '')}_${String(siblings.indexOf(node) + 1).padStart(2, '0')}`;
    node.material.name = node.material.name || [...Object.entries(PALETTE)].find(([, hex]) => node.material.color.getHexString() === hex.slice(1))?.[0] || (node.material.map ? 'rayures' : node.material.emissiveIntensity > 1.05 ? 'oeil' : 'verre');
  });
  robot.updateMatrixWorld(true);
  const buffer = await new GLTFExporter().parseAsync(robot, { binary: true });
  let binary = '';
  new Uint8Array(buffer).forEach(byte => { binary += String.fromCharCode(byte); });
  return btoa(binary);
};

/**
 * Planche d'un GLB reçu (modèle Blender du concepteur) : quatre vues cadrées sur sa boîte.
 * `window.renderGlb(base64)` renvoie { png, size, triangles }.
 */
/**
 * Poses du modèle Blender AGIR_R1 (5e envoi, 2026-12-05) : chaque objet reçoit une transformation
 * rigide autour de pivots lus ou estimés sur sa géométrie. Unités et axes du fichier (avant +Z,
 * haut +Y). Modes : 'tank' (char debout : genoux montés, châssis à plat), 'tank-bras' (idem, mains
 * en avant), 'humanoide'. L'attribution des pièces est une lecture du fichier (docs/41).
 */
const AGIR_R1 = {
  chassis: ['Cube004'], hip: 'Cube002', tube: 'Cylinder002', rod: 'Cylinder003', head: ['Cylinder'],
  // `upper` = [barre du bras, moyeu d'épaule], `fore` = [barre de l'avant-bras, main].
  sides: [
    { sign: 1, thigh: 'Cube017', shinUp: 'Cube015', upper: ['Cube001', 'Cube005'], fore: ['Cube006', 'Cube003'] },
    { sign: -1, thigh: 'Cube016', shinUp: 'Cube014', upper: ['Cube007', 'Cube010'], fore: ['Cube008', 'Cube009'] },
  ],
};
async function poseModel(model, mode, options = {}) {
  const { Box3, Matrix4 } = await import('three');
  const { knee = 2.5, neck = 4.3, spread = 8 } = options;
  const standing = mode === 'humanoide';
  model.updateMatrixWorld(true);
  const get = name => model.getObjectByName(name);
  const centre = name => new Box3().setFromObject(get(name)).getCenter(new Vector3());
  const verts = name => {
    const out = [];
    get(name).traverse(node => {
      if (!node.isMesh) return;
      const p = node.geometry.attributes.position;
      for (let i = 0; i < p.count; i++) out.push(new Vector3().fromBufferAttribute(p, i).applyMatrix4(node.matrixWorld));
    });
    return out;
  };
  /** Centre du bout d'une pièce allongée selon Z (les sommets à moins de 1,2 du bout). */
  const end = (name, which) => {
    const all = verts(name);
    const zs = all.map(v => v.z);
    const edge = which === 'front' ? Math.max(...zs) : Math.min(...zs);
    const near = all.filter(v => Math.abs(v.z - edge) < 1.2);
    const ys = near.map(v => v.y);
    const xs = near.map(v => v.x);
    return new Vector3((Math.max(...xs) + Math.min(...xs)) / 2, (Math.max(...ys) + Math.min(...ys)) / 2, edge);
  };
  const T = v => new Matrix4().makeTranslation(v.x, v.y, v.z);
  const about = (rotation, pivot) => T(pivot).multiply(rotation).multiply(T(pivot.clone().negate()));
  const Rx = degrees => new Matrix4().makeRotationX(degrees * Math.PI / 180);
  const Ry = degrees => new Matrix4().makeRotationY(degrees * Math.PI / 180);
  const apply = (names, matrix) => names.forEach(name => get(name).applyMatrix4(matrix));
  const lift = T(new Vector3(0, knee, 0));
  // Hanche : le repère vide posé par le concepteur. Genou : à l'aplomb du tibia, à la hauteur de la hanche.
  const hipPivot = get(AGIR_R1.hip).getWorldPosition(new Vector3()).setX(0);
  const kneePivot = new Vector3(0, hipPivot.y, centre(AGIR_R1.sides[0].shinUp).z);
  const thighMatrix = standing ? lift.clone().multiply(about(Rx(90), kneePivot)) : lift.clone();
  const hipStanding = hipPivot.clone().applyMatrix4(thighMatrix);
  const chassisMatrix = standing ? T(hipStanding.clone().sub(hipPivot)).multiply(about(Rx(-90), hipPivot)) : lift.clone();
  const report = { kneePivot: kneePivot.toArray(), hipPivot: hipPivot.toArray(), thigh: +(kneePivot.z - hipPivot.z).toFixed(2) };
  // Bras : rangé (char), mains en avant (moyeu 190° par le haut, coude à 40°), ou pendant (debout).
  const forward = mode === 'tank-bras';
  for (const side of AGIR_R1.sides) {
    const shoulder = centre(side.upper[1]);
    const elbow = end(side.upper[0], 'rear').add(end(side.fore[0], 'rear')).multiplyScalar(0.5);
    let upperMatrix = chassisMatrix.clone();
    if (standing) upperMatrix.multiply(about(Ry(-side.sign * spread), shoulder));
    if (forward) upperMatrix.multiply(about(Rx(190), shoulder)).multiply(about(Ry(side.sign * 6), shoulder));
    let foreMatrix = upperMatrix.clone();
    if (standing) foreMatrix.multiply(about(Rx(180), elbow));
    if (forward) foreMatrix.multiply(about(Rx(-140), elbow));
    if (side.sign > 0) Object.assign(report, { shoulder: shoulder.toArray(), elbow: elbow.toArray(), arm: +(shoulder.z - elbow.z).toFixed(2) });
    apply([side.shinUp], lift);
    apply([side.thigh], thighMatrix);
    apply(side.upper, upperMatrix);
    apply(side.fore, foreMatrix);
  }
  const headPivot = get(AGIR_R1.head[0]).getWorldPosition(new Vector3());
  const tube = new Box3().setFromObject(get(AGIR_R1.tube));
  const rod = new Box3().setFromObject(get(AGIR_R1.rod));
  report.rodFreeTravel = +(tube.max.z - rod.min.z - 0.4).toFixed(2);
  if (standing) {
    // Cou télescopique : le fourreau reste dans le châssis, la tige et la tête sortent de `neck`.
    // La tige seule quitterait le fourreau : un étage intermédiaire est ajouté (hors fichier).
    const out = T(new Vector3(0, 0, neck));
    const from = tube.max.z - 0.3;
    const to = rod.min.z + neck + 0.4;
    if (to > from) {
      const { CylinderGeometry, MeshStandardMaterial } = await import('three');
      const stage = new Mesh(new CylinderGeometry(0.55, 0.55, to - from, 8).rotateX(Math.PI / 2), new MeshStandardMaterial({ color: 0x9aa3a8, flatShading: true }));
      stage.name = 'Cou_etage_2_ajoute';
      stage.position.set((tube.min.x + tube.max.x) / 2, (tube.min.y + tube.max.y) / 2, (from + to) / 2);
      stage.castShadow = true;
      model.add(stage);
      stage.updateMatrix();
      stage.applyMatrix4(chassisMatrix);
    }
    apply(AGIR_R1.head, chassisMatrix.clone().multiply(out).multiply(about(Rx(90), headPivot)));
    apply([AGIR_R1.rod], chassisMatrix.clone().multiply(out));
    apply([AGIR_R1.tube], chassisMatrix);
  } else {
    apply([...AGIR_R1.head, AGIR_R1.rod, AGIR_R1.tube], chassisMatrix);
  }
  apply(AGIR_R1.chassis, chassisMatrix);
  model.updateMatrixWorld(true);
  return report;
}

window.renderGlb = async (base64, colourise = false, pose = null) => {
  const { GLTFLoader } = await import('three/examples/jsm/loaders/GLTFLoader.js');
  const { Box3 } = await import('three');
  const bytes = Uint8Array.from(atob(base64), c => c.charCodeAt(0));
  const gltf = await new GLTFLoader().parseAsync(bytes.buffer, '');
  const model = gltf.scene;
  const { MeshStandardMaterial, DoubleSide } = await import('three');
  const hues = ['#e6194b', '#3cb44b', '#ffe119', '#4363d8', '#f58231', '#911eb4', '#46f0f0', '#f032e6', '#bcf60c', '#fabebe', '#008080', '#e6beff', '#9a6324', '#800000', '#808000', '#000075'];
  const parts = [];
  model.updateMatrixWorld(true);
  for (const child of [...model.children]) if (child.isLight || child.isCamera) model.remove(child);
  const report = pose ? await poseModel(model, pose) : null;
  let glb = null;
  if (pose) {
    const { GLTFExporter } = await import('three/examples/jsm/exporters/GLTFExporter.js');
    const buffer = await new GLTFExporter().parseAsync(model, { binary: true });
    let binary = '';
    new Uint8Array(buffer).forEach(byte => { binary += String.fromCharCode(byte); });
    glb = btoa(binary);
  }
  for (const child of [...model.children]) {
    const b = new Box3().setFromObject(child);
    if (b.isEmpty()) continue;
    const colour = hues[parts.length % hues.length];
    parts.push({ name: child.name, colour, min: b.min.toArray().map(v => +v.toFixed(2)), max: b.max.toArray().map(v => +v.toFixed(2)) });
    child.traverse(node => {
      if (!node.isMesh) return;
      node.castShadow = true;
      node.receiveShadow = true;
      if (colourise) node.material = new MeshStandardMaterial({ color: colour, flatShading: true, side: DoubleSide });
    });
  }
  const box = new Box3().setFromObject(model);
  const size = box.getSize(new Vector3());
  const centre = box.getCenter(new Vector3());
  // Ramené à 1 m de plus grande dimension, posé au sol, centré.
  const k = 1 / Math.max(size.x, size.y, size.z);
  model.scale.multiplyScalar(k);
  model.position.set(-centre.x * k, -box.min.y * k, -centre.z * k);
  const views = [['Avant 3/4 (+Z vers nous)', { az: 215, el: 18 }], ['Arrière 3/4', { az: 35, el: 18 }], ['Profil (+X vers nous)', { az: 270, el: 4 }], ['Dessus', { az: 180, el: 80 }]];
  const cell = 520;
  const out = document.getElementById('out');
  out.width = cell * views.length;
  out.height = cell + 40;
  const g = out.getContext('2d');
  g.fillStyle = '#14181b';
  g.fillRect(0, 0, out.width, out.height);
  views.forEach(([label, view], i) => {
    g.drawImage(renderCell(model, view, { centre: size.y * k / 2, height: pose ? 1.15 : 1.5, z: 0 }, cell, cell), i * cell, 0);
    g.fillStyle = '#fff';
    g.font = '600 18px system-ui, sans-serif';
    g.fillText(label, i * cell + 10, cell + 27);
  });
  return { png: out.toDataURL('image/png'), size: size.toArray(), triangles: countTriangles(model), parts, report, glb };
};

const params = new URLSearchParams(location.search);
const name = params.get('sheet');
if (name && SHEETS[name]) {
  SHEETS[name](params.get('design') || 'A', params.get('set') ?? 'base');
} else {
  // Visionneuse.
  const bar = document.getElementById('bar');
  const state = { design: 'R2', stage: STAGES.length - 1, az: 35, el: 18 };
  const select = (label, options, key) => {
    const s = document.createElement('select');
    options.forEach(([value, text]) => s.add(new Option(text, value)));
    s.value = String(state[key]);
    s.onchange = () => { state[key] = key === 'stage' ? Number(s.value) : s.value; draw(); };
    bar.append(label, s);
  };
  select('Design ', Object.entries(DESIGNS).map(([k, d]) => [k, d.name]), 'design');
  select('Étape ', STAGES.map((s, i) => [i, s.title]), 'stage');
  bar.append('  Glisser pour tourner.');
  const out = document.getElementById('out');
  const draw = () => {
    const stage = stagesOf(state.design)[state.stage];
    const robot = buildRobot(state.design, stage.level, stage.pose);
    out.width = 900; out.height = 700;
    out.getContext('2d').drawImage(renderCell(robot, state, stage.level >= 6 ? TALL : { centre: 0.22, height: 0.8 }, 900, 700), 0, 0);
  };
  let drag = null;
  out.onpointerdown = e => { drag = [e.clientX, e.clientY, state.az, state.el]; out.setPointerCapture(e.pointerId); };
  out.onpointerup = () => { drag = null; };
  out.onpointermove = e => {
    if (!drag) return;
    state.az = drag[2] - (e.clientX - drag[0]) * 0.5;
    state.el = Math.max(-5, Math.min(85, drag[3] + (e.clientY - drag[1]) * 0.4));
    draw();
  };
  draw();
}
