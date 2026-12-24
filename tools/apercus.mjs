#!/usr/bin/env node
// Branch previews on the published site (docs/90, ADR 0160): greg plays a branch before it merges.
//
//   node tools/apercus.mjs slug <branche>      → the folder of the branch (`claude/x-1` → `claude-x-1`)
//   node tools/apercus.mjs env <branche>       → AGI_R_BASE and AGI_R_STORE_PREFIX lines for $GITHUB_ENV
//   node tools/apercus.mjs site <dossier>      → assembles the site in <dossier> (GitHub Actions)
//   node tools/apercus.mjs covered <run>       → true when a publication started after this request
//
// `site` takes the build of main's last CI run (artifact `agi-r-beta`) for the root and, under
// apercu/<branche>/, the last build of every branch pushed in the last PREVIEW_DAYS days that main
// does not already contain (at most MAX_PREVIEWS, the most recent first), then writes apercu/index.html.
// A build is uploaded by the `checks` job of the CI as soon as lint, types, unit tests and the build
// pass: the preview does not wait for the browser tests (their result is shown on the index page).
import { execFileSync } from 'node:child_process';
import { mkdirSync, readFileSync, rmSync, writeFileSync, existsSync, openSync, closeSync, readdirSync, cpSync } from 'node:fs';
import { join } from 'node:path';

export const PREVIEW_DAYS = 4;
export const MAX_PREVIEWS = 12;
export const SITE_BASE = '/AGI-R/';
/**
 * Earlier builds whose files stay on the site (bug of 2026-12-17, src/apps/lab-outdated.ts): a Lab
 * left open loads its ateliers on first use from files named by their content, and a publication
 * used to remove the files of the version that page runs. The files of the last EARLIER_BUILDS
 * builds of main (EARLIER_PREVIEW_BUILDS for a preview), younger than EARLIER_DAYS, are kept
 * beside the new ones (never over them): the open page keeps loading its own version.
 */
export const EARLIER_BUILDS = 4;
export const EARLIER_PREVIEW_BUILDS = 2;
export const EARLIER_DAYS = 3;

/** Folder name of a branch under apercu/: letters, digits, dots and dashes only. */
export const slug = branch => branch.replace(/[^A-Za-z0-9.-]+/g, '-').replace(/^-+|-+$/g, '').toLowerCase();

/** Build settings of a branch preview (vite.config.ts and src/loading/preview-storage.ts). */
export const previewEnv = branch => ({
  AGI_R_BASE: `${SITE_BASE}apercu/${slug(branch)}/`,
  AGI_R_STORE_PREFIX: `apercu-${slug(branch)}:`,
});

/**
 * Which builds go on the site, from the artifacts list of the repository (newest first) and the
 * branches main already contains. Pure, for tests/apercus.test.ts.
 */
export function choose(artifacts, { now = Date.now(), merged = () => false } = {}) {
  const builds = new Map();
  for (const artifact of artifacts) {
    if (artifact.name !== 'agi-r-beta' || artifact.expired || !artifact.workflow_run?.head_branch) continue;
    const branch = artifact.workflow_run.head_branch;
    builds.set(branch, [...builds.get(branch) ?? [], artifact]);
  }
  const latest = new Map();
  const earlier = new Map();
  for (const [branch, list] of builds) {
    list.sort((a, b) => Date.parse(b.created_at) - Date.parse(a.created_at));
    latest.set(branch, list[0]);
    // One build per commit (a re-run builds the same files), younger than EARLIER_DAYS.
    const seen = new Set([list[0].workflow_run.head_sha]);
    const kept = [];
    for (const artifact of list.slice(1)) {
      if (now - Date.parse(artifact.created_at) >= EARLIER_DAYS * 86_400_000 || seen.has(artifact.workflow_run.head_sha)) continue;
      seen.add(artifact.workflow_run.head_sha);
      kept.push(artifact);
    }
    earlier.set(branch, kept.slice(0, branch === 'main' ? EARLIER_BUILDS : EARLIER_PREVIEW_BUILDS));
  }
  const main = latest.get('main') ?? null;
  const mainEarlier = earlier.get('main') ?? [];
  const previews = [...latest.entries()]
    .filter(([branch, artifact]) => branch !== 'main' && now - Date.parse(artifact.created_at) < PREVIEW_DAYS * 86_400_000)
    .filter(([branch, artifact]) => !merged(branch, artifact))
    .sort((a, b) => Date.parse(b[1].created_at) - Date.parse(a[1].created_at))
    .slice(0, MAX_PREVIEWS)
    .map(([branch, artifact]) => ({ branch, slug: slug(branch), artifact, earlier: earlier.get(branch) ?? [] }));
  return { main, mainEarlier, previews };
}

/** Step of pages.yml that takes the builds: a request it follows has nothing left to publish. */
export const ASSEMBLE_STEP = 'Assemble main and the branch previews';
/**
 * Whether a finished publication took its builds after `requestedAt` (docs/159): the build of a request
 * is uploaded before the request, so that publication has it. A request that stopped here itself
 * published nothing and does not count. Pure, for tests/apercus.test.ts.
 */
export const covers = (jobs, requestedAt) => jobs.some(job => job.conclusion === 'success'
  && job.steps.some(step => step.name === ASSEMBLE_STEP && step.conclusion === 'success' && Date.parse(step.started_at) > Date.parse(requestedAt)));

const escape = text => String(text).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const when = iso => new Date(iso).toLocaleString('fr-FR', { timeZone: 'Europe/Paris', dateStyle: 'short', timeStyle: 'short' });
const TESTS = { success: '✅ verts', failure: '❌ en échec', cancelled: '⏹ annulés', null: '⏳ en cours' };

/** The index page of the previews: one line per branch, newest first. */
export function indexPage({ main, previews }, details = {}) {
  const rows = previews.map(({ branch, slug: folder, artifact }) => {
    const info = details[branch] ?? {};
    const pr = info.pr ? `<a href="https://github.com/glloq/AGI-R/pull/${info.pr.number}">#${info.pr.number}</a> ${escape(info.pr.title)}` : '<i>pas encore de PR</i>';
    return `<tr><td><b>${escape(branch)}</b><br>${pr}</td><td>${when(artifact.created_at)}<br><code>${escape(artifact.workflow_run.head_sha.slice(0, 7))}</code></td>`
      + `<td>${TESTS[info.tests ?? 'null'] ?? escape(info.tests)}</td><td><a href="${folder}/">Jeu</a> · <a href="${folder}/studio/">Lab</a></td></tr>`;
  }).join('\n');
  return `<!doctype html><html lang="fr"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>AGI-R · aperçus des branches</title>
<style>body{font:15px system-ui,sans-serif;background:#10140f;color:#d9e7d2;margin:2em auto;max-width:60em;padding:0 1em}a{color:#9fe870}
table{border-collapse:collapse;width:100%}td,th{border-bottom:1px solid #2c3a28;padding:.5em;text-align:left;vertical-align:top}code{color:#a9b8a2}</style>
<h1>Aperçus des branches</h1>
<p>Chaque branche poussée dans les ${PREVIEW_DAYS} derniers jours et pas encore fusionnée, dès que son build passe (sans attendre les tests navigateur).
Chaque aperçu a <b>ses propres brouillons et réglages</b> : il ne touche pas à ceux du <a href="../">jeu publié</a> (main${main ? `, ${when(main.created_at)}` : ''}) ni du <a href="../studio/">Lab publié</a>.</p>
<table><tr><th>Branche</th><th>Build</th><th>Tests navigateur</th><th>Ouvrir</th></tr>
${rows || '<tr><td colspan="4">Aucune branche en cours.</td></tr>'}
</table></html>
`;
}

const repo = () => process.env.GITHUB_REPOSITORY ?? 'glloq/AGI-R';
const api = path => JSON.parse(execFileSync('gh', ['api', path], { encoding: 'utf8', maxBuffer: 64 << 20 }));

function unpack(artifact, folder) {
  rmSync(folder, { recursive: true, force: true });
  mkdirSync(folder, { recursive: true });
  const zip = join(folder, '..', `${artifact.id}.zip`);
  const file = openSync(zip, 'w');
  execFileSync('gh', ['api', `repos/${repo()}/actions/artifacts/${artifact.id}/zip`], { stdio: ['ignore', file, 'inherit'] });
  closeSync(file);
  execFileSync('unzip', ['-q', '-o', zip, '-d', folder]);
  rmSync(zip);
}

/**
 * The files of earlier builds put beside the site's own (`assets/`, named by their content), never
 * over them: a page of an earlier version left open still finds what it loads on first use.
 */
function keepEarlier(builds, folder) {
  for (const artifact of builds) {
    const temp = join(folder, '..', `earlier-${artifact.id}`);
    try {
      unpack(artifact, temp);
      const from = join(temp, 'assets');
      if (!existsSync(from)) continue;
      mkdirSync(join(folder, 'assets'), { recursive: true });
      let added = 0;
      for (const name of readdirSync(from)) {
        const to = join(folder, 'assets', name);
        if (existsSync(to)) continue;
        cpSync(join(from, name), to, { recursive: true });
        added++;
      }
      console.log(`  + ${added} fichiers du build ${artifact.workflow_run.head_sha.slice(0, 7)} gardés`);
    } catch (error) {
      // An earlier build that cannot be fetched only loses the pages of that version.
      console.log(`  build ${artifact.id} non gardé : ${error.message}`);
    } finally {
      rmSync(temp, { recursive: true, force: true });
    }
  }
}

function site(out) {
  const artifacts = [];
  for (let page = 1; page <= 3; page++) {
    const list = api(`repos/${repo()}/actions/artifacts?name=agi-r-beta&per_page=100&page=${page}`).artifacts;
    artifacts.push(...list);
    if (list.length < 100) break;
  }
  const branches = new Set();
  for (let page = 1; page <= 5; page++) {
    const list = api(`repos/${repo()}/branches?per_page=100&page=${page}`);
    for (const b of list) branches.add(b.name);
    if (list.length < 100) break;
  }
  // A deleted branch, or one whose last build main already contains (merged), has no preview.
  const merged = (branch, artifact) => !branches.has(branch)
    || ['behind', 'identical'].includes(api(`repos/${repo()}/compare/main...${artifact.workflow_run.head_sha}`).status);
  const chosen = choose(artifacts, { merged });
  if (!chosen.main) throw new Error('Aucun build de main à publier.');
  rmSync(out, { recursive: true, force: true });
  mkdirSync(out, { recursive: true });
  unpack(chosen.main, out);
  keepEarlier(chosen.mainEarlier, out);
  const details = {};
  const pulls = api(`repos/${repo()}/pulls?state=open&per_page=100`);
  const kept = [];
  for (const preview of chosen.previews) {
    const folder = join(out, 'apercu', preview.slug);
    unpack(preview.artifact, folder);
    // A build made before the previews (or by hand) points at the site's root: it would load main's files.
    // Read in the Lab's page: the game's own addresses are relative (docs/184).
    if (!readFileSync(join(folder, 'studio/index.html'), 'utf8').includes(previewEnv(preview.branch).AGI_R_BASE)) {
      rmSync(folder, { recursive: true, force: true });
      console.log(`${preview.branch} : build sans chemin d'aperçu, ignoré`);
      continue;
    }
    keepEarlier(preview.earlier, folder);
    kept.push(preview);
    const pr = pulls.find(p => p.head.ref === preview.branch);
    const run = api(`repos/${repo()}/actions/runs/${preview.artifact.workflow_run.id}`);
    details[preview.branch] = { pr: pr && { number: pr.number, title: pr.title }, tests: run.conclusion };
    console.log(`aperçu ${preview.slug} : ${preview.artifact.workflow_run.head_sha.slice(0, 7)}`);
  }
  mkdirSync(join(out, 'apercu'), { recursive: true });
  writeFileSync(join(out, 'apercu', 'index.html'), indexPage({ ...chosen, previews: kept }, details));
  if (!existsSync(join(out, 'index.html'))) throw new Error('Le build de main n’a pas de index.html.');
}

function covered(id) {
  const requestedAt = api(`repos/${repo()}/actions/runs/${id}`).created_at;
  const runs = api(`repos/${repo()}/actions/workflows/pages.yml/runs?status=success&per_page=30`).workflow_runs;
  // A run that ended before the request cannot cover it: only the few others are read.
  return runs.filter(run => String(run.id) !== String(id) && Date.parse(run.updated_at) > Date.parse(requestedAt))
    .some(run => covers(api(`repos/${repo()}/actions/runs/${run.id}/jobs`).jobs, requestedAt));
}

const [command, arg] = process.argv[1]?.endsWith('apercus.mjs') ? process.argv.slice(2) : [];
if (command === 'slug') console.log(slug(arg));
else if (command === 'env') for (const [k, v] of Object.entries(previewEnv(arg))) console.log(`${k}=${v}`);
else if (command === 'covered') {
  // Without an answer from GitHub, publish: one publication too many harms nothing.
  try { console.log(covered(arg)); } catch (error) { console.error(error.message); console.log(false); }
} else if (command === 'site') site(arg ?? '_site');
else if (command) { console.error(`Commande inconnue : ${command}`); process.exit(1); }
