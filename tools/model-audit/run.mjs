/**
 * Audit of the 3D models:
 *   node tools/model-audit/run.mjs [dossier de sortie] [--review revue.json --baseline review-data.json]
 *   node tools/model-audit/run.mjs [dossier] --only time-clock,dictaphone --batch nom [--title "Titre"]
 * `--only` keeps the listed kit models (a batch of new models), `--batch` names the batch: its page
 * keeps its verdicts apart (collection `verdicts-<nom>`).
 * `--review` is the record of the previous review (docs/reviews/): each model then carries the
 * verdict it got and what was done about it. `--baseline` is the `review-data.json` of that
 * review: the models whose geometry changed since also carry their previous shape.
 * Loads the production builders through Vite (TypeScript, same module graph as the game), then
 * writes `models.json` (figures), `review-data.json` (figures and geometry, one model per line)
 * and `review.html` (the review page, which fetches `review-data.json`).
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { execSync } from 'node:child_process';
import { createServer } from 'vite';

const here = dirname(fileURLToPath(import.meta.url));
const args = process.argv.slice(2);
const option = name => {
  const at = args.indexOf(name);
  return at < 0 ? undefined : args.splice(at, 2)[1];
};
const reviewFile = option('--review');
const baselineFile = option('--baseline');
const only = option('--only')?.split(',').map(id => id.trim()).filter(Boolean);
const batch = option('--batch');
const title = option('--title');
const out = resolve(args[0] ?? join(here, 'out'));
mkdirSync(out, { recursive: true });

const server = await createServer({ configFile: false, root: resolve(here, '../..'), server: { middlewareMode: true }, appType: 'custom', logLevel: 'error', define: { __AGI_R_COMMIT__: '"audit"' } });
let collected;
try {
  const module = await server.ssrLoadModule('/tools/model-audit/collect.ts');
  collected = await module.collect();
} finally {
  await server.close();
}

const base64 = typed => Buffer.from(typed.buffer, typed.byteOffset, typed.byteLength).toString('base64');
const round = (value, digits = 4) => Math.round(value * 10 ** digits) / 10 ** digits;

if (only) {
  const known = new Set(collected.models.map(model => model.id));
  const missing = only.filter(id => !known.has(`kit-${id}`) && !known.has(id));
  if (missing.length) throw new Error(`Modèles inconnus : ${missing.join(', ')}`);
}
const picked = only ? collected.models.filter(model => only.includes(model.id) || only.includes(model.id.replace(/^kit-/, ''))) : collected.models;
const models = picked.map(model => {
  const a = model.audit;
  const visible = a.conflicts.filter(conflict => conflict.visible);
  const open = visible.filter(conflict => !conflict.solved);
  const colors = new Uint8Array(a.triangles * 3);
  // Linear working colours to sRGB bytes.
  for (let i = 0; i < colors.length; i++) {
    const c = a.colors[i];
    colors[i] = Math.round(255 * (c <= 0.0031308 ? 12.92 * c : 1.055 * c ** (1 / 2.4) - 0.055));
  }
  const overlay = [];
  for (const conflict of open) for (const polygon of conflict.polygons) {
    for (let i = 1; i + 1 < polygon.length; i++) overlay.push(...polygon[0], ...polygon[i], ...polygon[i + 1]);
  }
  return {
    id: model.id, label: model.label, family: model.family, source: model.source, size: model.size, budget: model.budget ?? null,
    finish: model.finish ?? null, mechanisms: model.mechanisms, uses: model.uses, meshes: model.meshes, note: model.note ?? null,
    triangles: a.triangles, kept: a.kept, primitives: a.primitives, covered: round(a.coveredShare, 3),
    tiny: a.tiny, parts: a.parts,
    conflicts: {
      exact: open.filter(conflict => conflict.kind === 'exact').length,
      near: open.filter(conflict => conflict.kind === 'near').length,
      solved: visible.filter(conflict => conflict.solved).length,
      area: round(open.reduce((sum, conflict) => sum + conflict.area, 0), 5),
      sameColor: a.conflicts.length - visible.length,
      // Where to look in the builder: the two volumes (creation order, box) and the facing direction.
      list: open.map(conflict => ({
        kind: conflict.kind, area: round(conflict.area, 5), normal: conflict.normal.map(v => round(v, 3)), prims: conflict.prims,
        boxes: conflict.boxes.map(box => [...box.min, ...box.max].map(v => round(v, 4))),
      })),
    },
    bounds: { min: a.bounds.min.map(v => round(v)), max: a.bounds.max.map(v => round(v)) },
    geometry: { positions: base64(a.positions), colors: base64(colors), hidden: base64(a.hidden), part: base64(a.part), overlay: base64(new Float32Array(overlay)) },
  };
});

// Second round and later: what was said about each model, and its shape at the time.
const review = reviewFile ? JSON.parse(readFileSync(reviewFile, 'utf8')) : undefined;
const baseline = new Map((baselineFile ? JSON.parse(readFileSync(baselineFile, 'utf8')) : []).map(model => [model.id, model]));
if (review) {
  for (const model of models) {
    const said = review.models[model.id];
    const old = baseline.get(model.id);
    if (!old) {
      model.answer = said?.answer;
      continue;
    }
    const same = old.geometry.positions === model.geometry.positions && old.geometry.colors === model.geometry.colors && old.geometry.part === model.geometry.part;
    model.previous = {
      status: said?.status ?? '', note: said?.note ?? '', answer: said?.answer ?? '', triangles: old.triangles,
      ...(same ? {} : { geometry: old.geometry, parts: old.parts }),
    };
  }
}

let commit = 'inconnu';
try {
  commit = execSync('git rev-parse --short HEAD', { stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim();
} catch { /* not a checkout */ }
const summary = { commit, date: new Date().toISOString().slice(0, 10), rooms: collected.rooms, models };

const figures = models.map(model => ({ ...model, geometry: undefined, previous: model.previous && { ...model.previous, geometry: undefined, parts: undefined } }));
writeFileSync(join(out, 'models.json'), JSON.stringify({ ...summary, models: figures }, null, 1));
// One array, one model per line: the page fetches it beside itself.
writeFileSync(join(out, 'review-data.json'), `[\n${models.map(model => JSON.stringify(model)).join(',\n')}\n]\n`);
const template = readFileSync(join(here, 'page.html'), 'utf8');
const meta = { commit, date: summary.date, rooms: collected.rooms, ...(review ? { round: review.round + 1, previousDate: review.date } : {}), ...(batch ? { batch } : {}), ...(title ? { title } : {}) };
const page = template.replace('/*__META__*/null', () => JSON.stringify(meta));
writeFileSync(join(out, 'review.html'), title ? page.replace(/<title>[^<]*<\/title>/, () => `<title>${title.replace(/[<&]/g, '')}</title>`) : page);

const total = models.reduce((sum, model) => sum + model.triangles, 0);
const kept = models.reduce((sum, model) => sum + model.kept, 0);
console.log(`${models.length} modèles, ${total} triangles, ${kept} après retrait des faces cachées (${Math.round(100 * (1 - kept / total))} % de moins).`);
console.log(`Faces superposées visibles : ${models.reduce((sum, model) => sum + model.conflicts.exact, 0)} zones exactes, ${models.reduce((sum, model) => sum + model.conflicts.near, 0)} à moins de 0,5 mm, dans ${models.filter(model => model.conflicts.exact + model.conflicts.near).length} modèles.`);
console.log(`Écrit dans ${out} : models.json, review-data.json, review.html`);
