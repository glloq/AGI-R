/**
 * Prototype (non intégré) : trois façons de pousser une caisse en biais avec R-01, vues de dessus
 * (x, z). Chaque modèle est une fonction pure qui fait avancer un état d'un pas fixe, sans
 * allocation. Les constantes viennent du moteur (vitesses, rayon du robot, gravité), les
 * coefficients du tableau des matériaux physiques (src/content/physics-materials.ts).
 *
 * - `axes`    : le moteur d'aujourd'hui (ADR 0086) : axe par axe, la caisse ne glisse que selon la
 *               normale de la face touchée, le robot longe la caisse.
 * - `coulomb` : A. Frottement de contact (Coulomb) entre l'avant du tank et la caisse, caisse
 *               toujours alignée : elle suit l'angle du tank tant que tan(angle) ≤ μ contact, sinon
 *               elle part de biais à atan(μ) et le robot glisse le long de sa face.
 * - `pivot`   : B. Poussée quasi statique avec rotation (modèle de Lynch, surface limite
 *               ellipsoïdale) : la caisse a un lacet, une poussée décentrée la fait tourner.
 * - `forces`  : C. Dynamique par forces : les chenilles donnent une force bornée (capacité du mode
 *               × adhérence des chenilles au sol), la caisse a une vitesse, une masse et le
 *               frottement de Coulomb du sol ; elle accélère, glisse et s'arrête d'elle-même.
 */
import { GRAVITY } from '../../src/runtime/terrain';
import { robotDimensions } from '../../src/runtime/robot';
import { PUSH_SPEED } from '../../src/runtime/push-blocks';

export type Model = 'axes' | 'coulomb' | 'pivot' | 'forces';

export interface Setup {
  /** Demi-largeur et demi-profondeur de la caisse (m). */
  hx: number; hz: number;
  /** Masse physique (kg), ou 0 : caisse sans masse (poussée à pleine vitesse, comme avant v60). */
  mass: number;
  /** Contact caisse/sol, combiné (le plus glissant l'emporte) : adhérence et frottement. */
  grip: number; friction: number;
  /** Frottement entre l'avant du robot et la caisse (combiné). */
  contact: number;
  /** Capacité de poussée du mode (kg) et adhérence des chenilles sur ce sol (mode × sol). */
  capacity: number; tracks: number;
  /** Bras de levier caractéristique c de la caisse (m), calculé une fois (`leverOf`). */
  lever: number;
}

export interface State {
  rx: number; rz: number; heading: number;
  cx: number; cz: number; yaw: number;
  vx: number; vz: number; w: number;
  /** Au contact au pas précédent. */
  touching: boolean;
}

const R = robotDimensions.radius;
const FREE = robotDimensions.speed;
const GAP = 1e-6;
/** Part de la décélération de Coulomb qu'a une caisse qui glisse (moteur : GLIDE). */
const GLIDE = 0.25;
/** μ réel du béton de référence (les valeurs du moteur sont relatives au béton = 1). */
const MU = 0.5;

/** Part de la vitesse de poussée qu'obtient le robot, formule du moteur (`PushBlocks.effort`). */
export function share(setup: Setup, moving: boolean, capacity = setup.capacity) {
  if (!setup.mass) return 1;
  const load = setup.mass * setup.friction / capacity;
  if (load > 1 || (!moving && setup.mass * setup.grip > capacity)) return 0;
  return Math.max(0.25, Math.min(1, 1.25 - load));
}

/** c = moment maximal / force maximale d'un rectangle à pression uniforme : distance moyenne au centre. */
export function leverOf(hx: number, hz: number) {
  let sum = 0;
  const n = 16;
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) sum += Math.hypot((i + 0.5) / n * 2 * hx - hx, (j + 0.5) / n * 2 * hz - hz);
  return sum / (n * n);
}

/** Glissement libre après le lâcher (commun à axes, coulomb, pivot : comme `advance` du moteur). */
function glide(s: State, setup: Setup, dt: number) {
  const speed = Math.hypot(s.vx, s.vz);
  if (speed > 0) {
    const loss = setup.friction * GRAVITY * GLIDE * dt;
    const k = speed <= loss ? 0 : 1 - loss / speed;
    s.vx *= k; s.vz *= k;
    s.cx += s.vx * dt; s.cz += s.vz * dt;
  }
  if (s.w !== 0) {
    const loss = setup.friction * GRAVITY * GLIDE * dt / setup.lever;
    s.w = Math.abs(s.w) <= loss ? 0 : s.w - Math.sign(s.w) * loss;
    s.yaw -= s.w * dt;
  }
}

/** Axe de la face touchée par une boîte robot alignée (0 : x, 2 : z), caisse alignée. */
function faceAxis(s: State, setup: Setup) {
  const gx = Math.abs(s.rx - s.cx) - (R + setup.hx);
  const gz = Math.abs(s.rz - s.cz) - (R + setup.hz);
  return gx > gz ? 0 : 2;
}

const overlapAabb = (rx: number, rz: number, s: State, setup: Setup) =>
  Math.abs(rx - s.cx) < R + setup.hx - 1e-9 && Math.abs(rz - s.cz) < R + setup.hz - 1e-9;

/** Le moteur d'aujourd'hui : x puis z, chaque refus pousse la caisse selon cet axe. */
export function stepAxes(s: State, setup: Setup, dx: number, dz: number, dt: number) {
  const pace = s.touching ? PUSH_SPEED * share(setup, true) : FREE;
  let touched = false;
  for (let axis = 0; axis < 2; axis++) {
    const d = axis === 0 ? dx : dz;
    if (d === 0) continue;
    const from = axis === 0 ? s.rx : s.rz;
    const next = from + d * FREE * dt;
    const nx = axis === 0 ? next : s.rx;
    const nz = axis === 0 ? s.rz : next;
    if (!overlapAabb(nx, nz, s, setup)) {
      if (axis === 0) s.rx = next; else s.rz = next;
      continue;
    }
    const sh = share(setup, s.touching);
    if (sh === 0) continue;
    const sign = Math.sign(d);
    const target = from + sign * Math.min(Math.abs(next - from), PUSH_SPEED * sh * dt);
    const half = axis === 0 ? setup.hx : setup.hz;
    const at = axis === 0 ? s.cx : s.cz;
    const delta = target + sign * (R + half + GAP) - at;
    if (delta * sign > 0) {
      if (axis === 0) { s.cx += delta; s.vx = delta / dt; } else { s.cz += delta; s.vz = delta / dt; }
    }
    if (axis === 0) s.rx = target; else s.rz = target;
    touched = true;
  }
  void pace;
  if (!touched && s.touching) { /* lâché : la vitesse gardée glisse (inertie du moteur = 0 par défaut) */ s.vx = s.vz = 0; }
  if (!touched) glide(s, setup, dt);
  s.touching = touched;
}

/**
 * A. Coulomb au contact : la poussée garde la normale de la face (caisse alignée) et transmet la
 * part tangentielle jusqu'à μ × la part normale.
 */
export function stepCoulomb(s: State, setup: Setup, dx: number, dz: number, dt: number) {
  const sh = share(setup, s.touching);
  const speed = s.touching ? PUSH_SPEED * sh : FREE;
  const mx = dx * speed * dt;
  const mz = dz * speed * dt;
  if (!overlapAabb(s.rx + mx, s.rz + mz, s, setup)) {
    // Libre : on avance. (Contact effleuré : un pas au contact ralentit au pas suivant.)
    if (s.touching) s.vx = s.vz = 0;
    s.rx += mx; s.rz += mz;
    s.touching = false;
    glide(s, setup, dt);
    return;
  }
  if (sh === 0) { s.touching = true; return; }
  const axis = faceAxis(s, setup);
  // Normale (vers la caisse) et tangente.
  const nx = axis === 0 ? Math.sign(s.cx - s.rx) : 0;
  const nz = axis === 0 ? 0 : Math.sign(s.cz - s.rz);
  const step = Math.min(Math.hypot(mx, mz), PUSH_SPEED * sh * dt);
  const ux = dx * step, uz = dz * step;
  const sn = ux * nx + uz * nz;
  const tx = -nz, tz = nx;
  const st = ux * tx + uz * tz;
  // Écart restant avant le contact : la caisse ne part que de ce qui le dépasse.
  const gap = axis === 0 ? Math.abs(s.cx - s.rx) - (R + setup.hx) : Math.abs(s.cz - s.rz) - (R + setup.hz);
  const push = Math.max(0, sn - Math.max(0, gap));
  const limit = setup.contact * push;
  const ct = st > limit ? limit : st < -limit ? -limit : st;
  s.cx += push * nx + (push > 0 ? ct * tx : 0);
  s.cz += push * nz + (push > 0 ? ct * tz : 0);
  s.vx = (push * nx + ct * tx) / dt; s.vz = (push * nz + ct * tz) / dt;
  s.rx += ux; s.rz += uz;
  s.touching = true;
}

// --- B. pivot : boîtes orientées --------------------------------------------------------------
/** Résultat du test SAT (réutilisé, aucune allocation) : normale robot → caisse, profondeur, point. */
const hit = { nx: 0, nz: 0, depth: 0, px: 0, pz: 0 };
const corners = new Float64Array(8);

function boxCorners(out: Float64Array, cx: number, cz: number, hx: number, hz: number, yaw: number) {
  const c = Math.cos(yaw), s = Math.sin(yaw);
  for (let i = 0; i < 4; i++) {
    const lx = (i === 0 || i === 3 ? -1 : 1) * hx;
    const lz = (i < 2 ? -1 : 1) * hz;
    out[i * 2] = cx + lx * c + lz * s;
    out[i * 2 + 1] = cz - lx * s + lz * c;
  }
}

/** Demi-étendue d'une boîte orientée projetée sur un axe (axes locaux (c, −s) et (s, c)). */
const halfOn = (ax: number, az: number, hx: number, hz: number, c: number, s: number) => hx * Math.abs(ax * c - az * s) + hz * Math.abs(ax * s + az * c);

/** SAT robot (boîte de demi-côté R, tournée du cap) contre caisse. Vrai : recouvrement, `hit` rempli. */
function sat(rx: number, rz: number, ryaw: number, s: State, setup: Setup) {
  let best = Infinity;
  const rc = Math.cos(ryaw), rs = Math.sin(ryaw), cc = Math.cos(s.yaw), cs = Math.sin(s.yaw);
  for (let k = 0; k < 2; k++) {
    const c = k === 0 ? rc : cc, sn = k === 0 ? rs : cs;
    for (let a = 0; a < 2; a++) {
      const ax = a === 0 ? c : sn, az = a === 0 ? -sn : c;
      const gap = ax * (s.cx - rx) + az * (s.cz - rz);
      const depth = halfOn(ax, az, R, R, rc, rs) + halfOn(ax, az, setup.hx, setup.hz, cc, cs) - Math.abs(gap);
      if (depth <= 0) return false;
      if (depth < best) {
        best = depth;
        const sign = gap >= 0 ? 1 : -1;
        hit.nx = ax * sign; hit.nz = az * sign; hit.depth = depth;
      }
    }
  }
  // Point de contact : le coin le plus enfoncé selon la normale (robot dans la caisse, ou l'inverse).
  boxCorners(corners, rx, rz, R, R, ryaw);
  let deepest = -Infinity;
  for (let i = 0; i < 4; i++) {
    const d = corners[i * 2]! * hit.nx + corners[i * 2 + 1]! * hit.nz;
    if (d > deepest) deepest = d;
  }
  // Face plate contre face : milieu des coins au même niveau (à 1 mm près).
  let sx = 0, sz = 0, count = 0;
  for (let i = 0; i < 4; i++) {
    const d = corners[i * 2]! * hit.nx + corners[i * 2 + 1]! * hit.nz;
    if (d > deepest - 1e-3) { sx += corners[i * 2]!; sz += corners[i * 2 + 1]!; count++; }
  }
  boxCorners(corners, s.cx, s.cz, setup.hx, setup.hz, s.yaw);
  let shallow = Infinity, ox = 0, oz = 0, other = 0;
  for (let i = 0; i < 4; i++) {
    const d = corners[i * 2]! * hit.nx + corners[i * 2 + 1]! * hit.nz;
    if (d < shallow) shallow = d;
  }
  for (let i = 0; i < 4; i++) {
    const d = corners[i * 2]! * hit.nx + corners[i * 2 + 1]! * hit.nz;
    if (d < shallow + 1e-3) { ox += corners[i * 2]!; oz += corners[i * 2 + 1]!; other++; }
  }
  // Un coin de la caisse dans la face du robot, ou un coin du robot dans la face de la caisse ;
  // deux faces à plat : le milieu des deux segments.
  if (other === 1 && count > 1) { hit.px = ox; hit.pz = oz; }
  else if (count === 1 && other > 1) { hit.px = sx; hit.pz = sz; }
  else { hit.px = (sx / count + ox / other) / 2; hit.pz = (sz / count + oz / other) / 2; }
  return true;
}

const cross = (ax: number, az: number, bx: number, bz: number) => ax * bz - az * bx;

/** Torseur de la caisse (vx, vz, ω) pour une force f appliquée en r (surface limite ellipsoïdale). */
const twist = { vx: 0, vz: 0, w: 0 };
function forceTwist(fx: number, fz: number, rx: number, rz: number, c2: number) {
  twist.vx = fx; twist.vz = fz;
  twist.w = (rx * fz - rz * fx) / c2;
}

/**
 * B. Lynch : la vitesse du point poussé est celle du robot (collé), ou la borne du cône de
 * mouvement (glissement au contact) ; la caisse en déduit sa translation et sa rotation.
 */
export function stepPivot(s: State, setup: Setup, dx: number, dz: number, dt: number) {
  const sh = share(setup, s.touching);
  const speed = s.touching ? PUSH_SPEED * sh : FREE;
  const nrx = s.rx + dx * speed * dt, nrz = s.rz + dz * speed * dt;
  if (!sat(nrx, nrz, s.heading, s, setup)) {
    if (s.touching) { s.vx = s.vz = 0; s.w = 0; }
    s.rx = nrx; s.rz = nrz; s.touching = false;
    glide(s, setup, dt);
    return;
  }
  s.touching = true;
  if (sh === 0) return;
  // Vitesse du robot (le poussoir) et point de contact relatif au centre de la caisse.
  const vpx = dx * speed, vpz = dz * speed;
  const rx = hit.px - s.cx, rz = hit.pz - s.cz;
  const c2 = setup.lever * setup.lever;
  const nx = hit.nx, nz = hit.nz, tx = -nz, tz = nx, mu = setup.contact;
  // Bords du cône de frottement, et vitesse du point de contact que chacun donne.
  forceTwist(nx + mu * tx, nz + mu * tz, rx, rz, c2);
  const lx = twist.vx - twist.w * rz, lz = twist.vz + twist.w * rx;
  const lw = twist.w, lvx = twist.vx, lvz = twist.vz;
  forceTwist(nx - mu * tx, nz - mu * tz, rx, rz, c2);
  const qx = twist.vx - twist.w * rz, qz = twist.vz + twist.w * rx;
  const insideL = cross(lx, lz, vpx, vpz) * cross(lx, lz, qx, qz) >= 0;
  const insideQ = cross(qx, qz, vpx, vpz) * cross(qx, qz, lx, lz) >= 0;
  let vx: number, vz: number, w: number;
  if (insideL && insideQ) {
    // Collé : la caisse se meut pour que son point de contact suive le robot.
    const d = c2 + rx * rx + rz * rz;
    vx = ((c2 + rx * rx) * vpx + rx * rz * vpz) / d;
    vz = (rx * rz * vpx + (c2 + rz * rz) * vpz) / d;
    // ω tel que la vitesse du point (v + ω × r) égale celle du robot selon la normale.
    w = (rx * vz - rz * vx) / c2;
  } else {
    // Glissement : la borne du côté où sort la vitesse du robot, mise à l'échelle de sa part normale.
    const useL = !insideL;
    const bx = useL ? lx : qx, bz = useL ? lz : qz;
    const k = (vpx * nx + vpz * nz) / (bx * nx + bz * nz || 1e-9);
    vx = k * (useL ? lvx : twist.vx); vz = k * (useL ? lvz : twist.vz); w = k * (useL ? lw : twist.w);
  }
  // Le lacet tourne en sens inverse de ω (repère des coins : un lacet positif mène x vers −z).
  s.cx += vx * dt; s.cz += vz * dt; s.yaw -= w * dt;
  s.vx = vx; s.vz = vz; s.w = w;
  s.rx = nrx; s.rz = nrz;
  // Ce qui reste enfoncé : le robot recule selon la normale (il ne traverse jamais la caisse).
  if (sat(s.rx, s.rz, s.heading, s, setup)) { s.rx -= hit.nx * (hit.depth + GAP); s.rz -= hit.nz * (hit.depth + GAP); }
}

// --- C. forces --------------------------------------------------------------------------------
/**
 * C. Les chenilles poussent avec une force qui baisse avec la vitesse (courbe force/vitesse,
 * maximale à l'arrêt, nulle à la vitesse de poussée) ; la caisse intègre sa vitesse.
 */
export function stepForces(s: State, setup: Setup, dx: number, dz: number, dt: number) {
  const mass = setup.mass || 20;
  const mx = dx * FREE * dt, mz = dz * FREE * dt;
  const touching = overlapAabb(s.rx + mx, s.rz + mz, s, setup);
  const friction = setup.friction * MU * GRAVITY;
  if (!touching) {
    s.rx += mx; s.rz += mz; s.touching = false;
    // Glissement : la décélération de Coulomb vraie (sans GLIDE).
    const speed = Math.hypot(s.vx, s.vz);
    if (speed > 0) {
      const k = speed <= friction * dt ? 0 : 1 - friction * dt / speed;
      s.vx *= k; s.vz *= k; s.cx += s.vx * dt; s.cz += s.vz * dt;
    }
    return;
  }
  const axis = faceAxis(s, setup);
  const nx = axis === 0 ? Math.sign(s.cx - s.rx) : 0, nz = axis === 0 ? 0 : Math.sign(s.cz - s.rz);
  const tx = -nz, tz = nx;
  const un = dx * nx + dz * nz, ut = dx * tx + dz * tz;
  if (un <= 0) { s.rx += mx; s.rz += mz; return; }
  // Force des chenilles (N) : capacité du mode × adhérence des chenilles, selon la courbe force/vitesse.
  const vn = s.vx * nx + s.vz * nz, vt = s.vx * tx + s.vz * tz;
  const top = PUSH_SPEED;
  const drive = setup.capacity * MU * GRAVITY * setup.tracks * Math.max(0, 1 - vn / top);
  const N = drive * un;
  // Tangente : ce qu'il faut pour suivre le robot, borné par le frottement du contact.
  const want = mass * (ut * top - vt) / dt;
  const T = Math.max(-setup.contact * N, Math.min(setup.contact * N, want));
  let fx = N * nx + T * tx, fz = N * nz + T * tz;
  const speed = Math.hypot(s.vx, s.vz);
  const applied = Math.hypot(fx, fz);
  if (speed < 1e-6 && applied <= setup.grip * MU * GRAVITY * mass) {
    s.vx = s.vz = 0; fx = fz = 0;
  } else {
    // Frottement du sol, opposé à la vitesse (ou à la force au démarrage).
    const ox = speed > 1e-6 ? s.vx / speed : fx / applied, oz = speed > 1e-6 ? s.vz / speed : fz / applied;
    s.vx += (fx / mass - friction * ox) * dt; s.vz += (fz / mass - friction * oz) * dt;
    // La friction ne fait jamais repartir en arrière.
    if (s.vx * ox + s.vz * oz < 0 && applied < friction * mass) s.vx = s.vz = 0;
  }
  s.cx += s.vx * dt; s.cz += s.vz * dt;
  // Le robot reste au contact selon la normale, et avance librement selon la tangente.
  const along = axis === 0 ? s.cx - nx * (R + setup.hx + GAP) : s.cz - nz * (R + setup.hz + GAP);
  if (axis === 0) { s.rx = along; s.rz += ut * top * dt; } else { s.rz = along; s.rx += ut * top * dt; }
  s.touching = true;
}

export const STEPS: Record<Model, typeof stepAxes> = { axes: stepAxes, coulomb: stepCoulomb, pivot: stepPivot, forces: stepForces };
