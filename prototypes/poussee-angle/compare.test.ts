/**
 * Banc du prototype : comportement des quatre modèles (actuel, A, B, C) sur les mêmes poussées en
 * biais, puis coût d'un pas au contact et allocations.
 *
 *   npx vitest run --config tools/engine-audit/vitest.bench.config.ts prototypes/poussee-angle
 *     → prototypes/poussee-angle/resultats.json, trajets.svg
 */
import { writeFileSync } from 'node:fs';
import { it } from 'vitest';
import { TICK_SECONDS } from '../../src/core/clock';
import { combineSurfaces, PHYSICS_MATERIALS, type PhysicsMaterialId } from '../../src/content/physics-materials';
import { leverOf, STEPS, type Model, type Setup, type State } from './models';

const MODELS: Model[] = ['axes', 'coulomb', 'pivot', 'forces'];
const ANGLES = [0, 15, 30, 45, 60];
/** μ réel du béton de référence ; l'avant du robot (pare-chocs) vaut le béton. */
const MU = 0.5;

function setupOf(crate: PhysicsMaterialId, floor: PhysicsMaterialId, mass: number, size: [number, number] = [0.4, 0.4]): Setup {
  const under = combineSurfaces(PHYSICS_MATERIALS[crate], PHYSICS_MATERIALS[floor]);
  const tracks = Math.min(1, PHYSICS_MATERIALS[floor].grip * 1.15);
  return {
    hx: size[0] / 2, hz: size[1] / 2, mass, grip: under.grip, friction: under.friction,
    contact: MU * Math.min(1, PHYSICS_MATERIALS[crate].friction), capacity: 60, tracks, lever: leverOf(size[0] / 2, size[1] / 2),
  };
}

function start(angle: number, offset: number): State {
  const a = angle * Math.PI / 180;
  const dx = -Math.sin(a), dz = -Math.cos(a);
  return { rx: offset - dx * 0.75, rz: -dz * 0.75, heading: a, cx: 0, cz: 0, yaw: 0, vx: 0, vz: 0, w: 0, touching: false };
}

function run(model: Model, setup: Setup, angle: number, offset: number, path?: number[][]) {
  const s = start(angle, offset);
  const a = angle * Math.PI / 180;
  const dx = -Math.sin(a), dz = -Math.cos(a);
  const step = STEPS[model];
  let touched = 0, first = -1;
  for (let tick = 0; tick < 120; tick++) {
    step(s, setup, dx, dz, TICK_SECONDS);
    if (s.touching) { touched++; if (first < 0) first = tick; }
    if (path && tick % 3 === 0) path.push([s.rx, s.rz, s.cx, s.cz, s.yaw]);
  }
  const pushed = { x: s.cx, z: s.cz };
  for (let tick = 0; tick < 45; tick++) step(s, setup, 0, 0, TICK_SECONDS);
  const travelled = Math.hypot(pushed.x, pushed.z);
  const direction = travelled > 1e-3 ? Math.atan2(-pushed.x, -pushed.z) * 180 / Math.PI : NaN;
  return {
    distance: +travelled.toFixed(3),
    // Écart entre le cap du tank et la direction prise par la caisse (degrés).
    ecart: Number.isNaN(direction) ? null : +(angle - direction).toFixed(1),
    lacet: +(s.yaw * 180 / Math.PI).toFixed(1),
    glisse: +Math.hypot(s.cx - pushed.x, s.cz - pushed.z).toFixed(3),
    contact: +(touched / Math.max(1, 120 - first)).toFixed(2),
  };
}

function bench(model: Model, setup: Setup) {
  const step = STEPS[model];
  const s = start(30, 0.1);
  const a = 30 * Math.PI / 180;
  const dx = -Math.sin(a), dz = -Math.cos(a);
  const reset = () => Object.assign(s, start(30, 0.1));
  // Chauffe, puis la mesure ne compte que les pas au contact.
  for (let i = 0; i < 200_000; i++) { if (i % 100 === 0) reset(); step(s, setup, dx, dz, TICK_SECONDS); }
  let best = Infinity;
  for (let series = 0; series < 7; series++) {
    let contact = 0, elapsed = 0;
    for (let i = 0; i < 50_000; i++) {
      if (i % 100 === 0) reset();
      const t = performance.now();
      step(s, setup, dx, dz, TICK_SECONDS);
      const spent = performance.now() - t;
      if (s.touching) { contact++; elapsed += spent; }
    }
    best = Math.min(best, elapsed / contact * 1e6);
  }
  const gc = (globalThis as { gc?: () => void }).gc;
  gc?.();
  const heap = process.memoryUsage().heapUsed;
  for (let i = 0; i < 10_000; i++) { if (i % 100 === 0) reset(); step(s, setup, dx, dz, TICK_SECONDS); }
  return { nsParPas: Math.round(best), octetsParPas: Math.max(0, Math.round((process.memoryUsage().heapUsed - heap) / 10_000)) };
}

it('compare les modèles de poussée en biais', () => {
  const cases = [
    { nom: 'caisse bois 20 kg, béton', setup: setupOf('wood', 'concrete', 20) },
    { nom: 'caisse bois 20 kg, glace', setup: setupOf('wood', 'ice', 20) },
    { nom: 'caisse caoutchouc 20 kg, béton', setup: setupOf('rubber', 'concrete', 20) },
    { nom: 'caisse métal 45 kg, béton', setup: setupOf('metal', 'concrete', 45) },
    { nom: 'caisse longue 0,8 × 0,4 bois 20 kg, béton', setup: setupOf('wood', 'concrete', 20, [0.8, 0.4]) },
  ];
  const behaviour: Record<string, unknown> = {};
  for (const { nom, setup } of cases) {
    const table: Record<string, unknown> = {};
    for (const model of MODELS) {
      const rows: Record<string, unknown> = {};
      for (const angle of ANGLES) for (const offset of [0, 0.12]) rows[`${angle}° décalé ${offset * 100} cm`] = run(model, setup, angle, offset);
      table[model] = rows;
    }
    behaviour[nom] = table;
  }
  const base = setupOf('wood', 'concrete', 20);
  const cost = Object.fromEntries(MODELS.map(model => [model, bench(model, base)]));
  writeFileSync(new URL('./resultats.json', import.meta.url), `${JSON.stringify({ cost, behaviour }, null, 1)}\n`);

  // Trajets vus de dessus : une colonne par modèle, une ligne par angle (caisse bois, béton, décalée 12 cm).
  const W = 240, H = 280, S = 110;
  let svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W * MODELS.length}" height="${H * 3 + 45}" font-family="sans-serif" font-size="13">`;
  svg += `<rect width="100%" height="100%" fill="#fff"/>`;
  const titles: Record<Model, string> = { axes: 'Actuel (2 axes)', coulomb: 'A. Coulomb', pivot: 'B. Pivot (rotation)', forces: 'C. Forces' };
  MODELS.forEach((model, column) => { svg += `<text x="${column * W + 10}" y="22" font-weight="bold">${titles[model]}</text>`; });
  [15, 30, 60].forEach((angle, row) => {
    MODELS.forEach((model, column) => {
      const ox = column * W + W / 2 + 20, oy = 40 + row * H + 215;
      const path: number[][] = [];
      run(model, base, angle, 0.12, path);
      svg += `<g transform="translate(${ox},${oy})">`;
      svg += `<text x="${-W / 2 + 10}" y="-180" fill="#555">cap ${angle}°, décalé 12 cm</text>`;
      path.forEach(([rx, rz, cx, cz, yaw], index) => {
        const last = index === path.length - 1;
        if (index % 4 && !last) return;
        const o = last ? 1 : 0.25;
        svg += `<rect x="${(cx! - 0.2) * S}" y="${(cz! - 0.2) * S}" width="${0.4 * S}" height="${0.4 * S}" fill="#c8964b" fill-opacity="${o * 0.6}" stroke="#7a5420" stroke-opacity="${o}" transform="rotate(${-yaw! * 180 / Math.PI} ${cx! * S} ${cz! * S})"/>`;
        svg += last
          ? `<rect x="${(rx! - 0.2) * S}" y="${(rz! - 0.2) * S}" width="${0.4 * S}" height="${0.4 * S}" fill="#2a6fdb" fill-opacity="0.35" stroke="#2a6fdb" transform="rotate(${model === 'pivot' ? -angle : 0} ${rx! * S} ${rz! * S})"/>`
          : `<circle cx="${rx! * S}" cy="${rz! * S}" r="3" fill="#2a6fdb" fill-opacity="${o}"/>`;
      });
      svg += `<line x1="0" y1="0" x2="${-Math.sin(angle * Math.PI / 180) * 160}" y2="${-Math.cos(angle * Math.PI / 180) * 160}" stroke="#d33" stroke-dasharray="4 4"/>`;
      svg += `</g>`;
    });
  });
  svg += `<text x="10" y="${H * 3 + 30}" fill="#555">Bleu : robot (pointillé = son trajet, carré = position finale). Brun : caisse (pâle = passé). Rouge : cap du tank depuis la caisse.</text></svg>`;
  writeFileSync(new URL('./trajets.svg', import.meta.url), svg);
});
