// Lot TESTS-5 (docs/114): rewrites the e2e scenarios that reach a converted control by its words
// into its stable hook of tests/e2e/ui.ts. Idempotent: run it after merging main into a branch whose
// tests conflict, or on a new scenario (`node tools/e2e-reperes.mjs`), then `npx vitest run
// tests/e2e-reperes.test.ts`.
import fs from 'node:fs';
const dir = process.argv[2] ?? 'tests/e2e';
const at = { Construire: 'construire', Animer: 'animer', Orchestrer: 'orchestrer', ZIA: 'zia', Meshs: 'meshs', Sons: 'sons' };
const opens = { 'Charger': 'charger', 'Exporter': 'exporter', 'Nouvelle scène': 'nouvelleScene', 'Plan': 'plan', 'Réglages du niveau': 'reglagesNiveau' };
const dialogs = { 'Exporter la scène': 'exporter', 'Plan d’étage': 'plan', 'Charger une scène': 'charger', 'Nouvelle scène': 'nouvelleScene' };
const tabs = { Outils: 'outils', Catalogue: 'catalogue', Arborescence: 'arborescence' };
let total = 0;
for (const f of fs.readdirSync(dir).filter(f => f.endsWith('.spec.ts'))) {
  const p = `${dir}/${f}`; let s = fs.readFileSync(p, 'utf8'); const before = s; let n = 0;
  const r = (re, fn) => { s = s.replace(re, (...m) => { n++; return fn(...m); }); };
  const opt = String.raw`(?:, exact: true)?`;
  // Workshops
  r(new RegExp(String.raw`page\.getByRole\('group', \{ name: 'Ateliers' \}\)\.getByRole\('button', \{ name: '(Construire|Animer|Orchestrer|ZIA|Meshs|Sons)'${opt} \}\)`, 'g'), (_, a) => `page.locator(hooks.atelier.${at[a]})`);
  r(/\bateliers\.getByRole\('button', \{ name: '(Construire|Animer|Orchestrer|ZIA|Meshs|Sons)'(?:, exact: true)? \}\)/g, (_, a) => `ateliers.locator(hooks.atelier.${at[a]})`);
  r(/page\.getByRole\('group', \{ name: 'Ateliers' \}\)/g, () => `page.locator(hooks.ateliers)`);
  r(/page\.getByRole\('button', \{ name: '(Construire|Meshs|Orchestrer|ZIA)', exact: true \}\)/g, (_, a) => `page.locator(hooks.atelier.${at[a]})`);
  // Edit / test toggle
  r(/(?:page\.getByRole\('group', \{ name: 'Fichier de la salle' \}\)|\b(?:page|file))\.getByRole\('button', \{ name: '(Éditer|Tester)'(?:, exact: true)? \}\)/g, (_, w) => `page.locator(hooks.${w === 'Éditer' ? 'editer' : 'tester'})`);
  // Header openers
  r(/page\.getByRole\('button', \{ name: '(Charger|Exporter|Nouvelle scène|Plan|Réglages du niveau)'(?:, exact: true)? \}\)/g, (_, a) => `page.locator(hooks.open.${opens[a]})`);
  // Dialogs
  r(/page\.getByRole\('dialog', \{ name: '(Exporter la scène|Plan d’étage|Charger une scène|Nouvelle scène)' \}\)/g, (_, a) => `page.locator(hooks.dialog.${dialogs[a]})`);
  r(/page\.getByRole\('dialog', \{ name: \/\^Réglages du niveau\/ \}\)/g, () => `page.locator(hooks.dialog.reglagesNiveau)`);
  // Export buttons
  r(/\b(dialog|exporting|exporter)\.getByRole\('button', \{ name: 'Exporter le niveau' \}\)/g, (_, v) => `${v}.locator(hooks.exportNiveau)`);
  r(/\b(dialog|exporting|exporter)\.getByRole\('button', \{ name: 'Exporter pour le jeu' \}\)/g, (_, v) => `${v}.locator(hooks.exportJeu)`);
  r(/page\.getByRole\('button', \{ name: 'Créer et éditer' \}\)/g, () => `page.locator(hooks.creerEtEditer)`);
  // Left tabs of the Lab (only on the Lab's left panel locator)
  r(/\bleft\.getByRole\('tab', \{ name: '(Outils|Catalogue|Arborescence)'(?:, exact: true)? \}\)/g, (_, a) => `left.locator(hooks.leftTab.${tabs[a]})`);
  // TESTS-5b: Réglages du niveau (tabs), Sons (dock, left tabs, ZzFX composer), Arborescence.
  const levelTabs = { 'Général': 'general', Ambiance: 'ambiance', Objectifs: 'objectifs', Chargement: 'chargement', 'Moteur & performances': 'moteur', Statistiques: 'statistiques' };
  r(/page\.getByRole\('dialog', \{ name: \/Réglages du niveau\/ \}\)/g, () => `page.locator(hooks.dialog.reglagesNiveau)`);
  r(/\b(dialog|level|settings)\.getByRole\('tab', \{ name: '(Général|Ambiance|Objectifs|Chargement|Moteur & performances|Statistiques)' \}\)/g, (_, v, a) => `${v}.locator(hooks.levelTab.${levelTabs[a]})`);
  r(/\b(dialog|level|settings)\.getByRole\('tab', \{ name: \/\^Vérification\/ \}\)/g, (_, v) => `${v}.locator(hooks.levelTab.verification)`);
  r(/page\.getByRole\('region', \{ name: 'Sons' \}\)/g, () => `page.locator(hooks.sons.dock)`);
  r(/page\.getByRole\('dialog', \{ name: 'Atelier ZzFX' \}\)/g, () => `page.locator(hooks.sons.zzfx)`);
  r(/page\.getByRole\('tab', \{ name: 'Arborescence'(?:, exact: true)? \}\)/g, () => `page.locator(hooks.leftTab.arborescence)`);
  if (s.includes('.sound-left') || s.includes('hooks.sons.')) {
    const soundTabs = { Sources: 'sources', 'Bibliothèque': 'bibliotheque', 'Création': 'creation', 'Matières': 'matieres' };
    r(/(\bstudio|\bleft|\blibrary|\bcatalogue|\.sound-left'\))\.getByRole\('tab', \{ name: '(Sources|Bibliothèque|Création|Matières)'(?:, exact: true)? \}\)/g, (_, v, a) => `${v}.locator(hooks.sons.tab.${soundTabs[a]})`);
  }
  // TESTS-5c: « Fermer » of a window, scoped to it (not on the page: several windows have one).
  // Only on a window whose « Fermer » carries `data-close` (hooks.dialog.*, openFiles), the variable
  // being bound to that window in the same file.
  const windows = new Set([...s.matchAll(/const ([a-zA-Z]+) = (?:page\.locator\(hooks\.dialog\.[a-zA-Z]+\)|await openFiles\(page, '(?:Charger|Exporter|Ressources)'\));/g)].map(m => m[1]));
  const bound = [...s.matchAll(/const ([a-zA-Z]+) = /g)].map(m => m[1]);
  r(/\b([a-zA-Z]+)\.getByRole\('button', \{ name: 'Fermer'(?:, exact: true)? \}\)/g, (all, v) => windows.has(v) && bound.filter(b => b === v).length === [...s.matchAll(new RegExp(`const ${v} = (?:page\\.locator\\(hooks\\.dialog|await openFiles)`, 'g'))].length ? `${v}.locator(hooks.fermer)` : all);
  if (s !== before) {
    if (!/from '\.\/ui'/.test(s)) {
      const lines = s.split('\n'); let last = -1;
      lines.forEach((l, i) => { if (/^import .* from '/.test(l)) last = i; });
      lines.splice(last + 1, 0, "import { hooks } from './ui';");
      s = lines.join('\n');
    }
    fs.writeFileSync(p, s); total += n; console.log(f, n);
  }
}
console.log('total', total);
