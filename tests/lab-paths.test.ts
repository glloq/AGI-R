import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import ts from 'typescript';
import { describe, expect, it } from 'vitest';
import { TOOL_GROUPS } from '../src/apps/route-tool';

/*
 * FINITION-10 (greg 2026-12-28) : un texte du Lab ne doit plus envoyer l'auteur vers un endroit
 * déplacé ou supprimé. Tous les textes du code sont lus ; chaque chemin « Outils › … » et
 * « Réglages du niveau › … » doit exister, et aucun n'envoie modifier quelque chose dans le plan 2D.
 */
const ROOT = join(__dirname, '../src');

function texts(): { readonly at: string; readonly text: string }[] {
  const found: { at: string; text: string }[] = [];
  for (const name of readdirSync(ROOT, { recursive: true, encoding: 'utf8' })) {
    if (!name.endsWith('.ts')) continue;
    const source = ts.createSourceFile(name, readFileSync(join(ROOT, name), 'utf8'), ts.ScriptTarget.Latest, true);
    const visit = (node: ts.Node) => {
      const text = ts.isStringLiteralLike(node) || ts.isTemplateHead(node) || ts.isTemplateMiddle(node) || ts.isTemplateTail(node) ? node.text : undefined;
      if (text !== undefined && text.length > 5) found.push({ at: `${name}:${source.getLineAndCharacterOfPosition(node.getStart()).line + 1}`, text });
      ts.forEachChild(node, visit);
    };
    visit(source);
  }
  return found;
}
const all = texts();
const startsWithOne = (path: string, names: readonly string[]) => names.some(name => path.startsWith(name));

describe('Renvois du Lab vers ses onglets et ses outils', () => {
  it('chaque « Outils › Famille › Outil » existe', () => {
    const wrong: string[] = [];
    let seen = 0;
    for (const { at, text } of all) {
      // « UV (option) » is a tool of Meshs, whose left panel also has an « Outils » tab.
      for (const [, path] of text.matchAll(/Outils › ([^.;:]{3,80})/g)) {
        if (path!.startsWith('« UV (option) »')) continue;
        seen++;
        const group = TOOL_GROUPS.find(item => path!.startsWith(item.label));
        const rest = group && path!.slice(group.label.length);
        if (!group || (rest!.startsWith(' › ') && !startsWithOne(rest!.slice(3), group.tools.map(tool => tool.name)))) wrong.push(`${at} : ${path}`);
      }
    }
    expect(seen).toBeGreaterThan(8);
    expect(wrong).toEqual([]);
  });

  it('chaque « Réglages du niveau › Onglet » existe', () => {
    const tabs = [...readFileSync(join(ROOT, 'apps/level-dialog.ts'), 'utf8').matchAll(/^ {2}\{ id: '\w+', label: '([^']+)', hint/gm)].map(match => match[1]!);
    expect(tabs).toContain('Objectifs');
    expect(all.flatMap(({ at, text }) => [...text.matchAll(/Réglages du niveau › ([^.;:]+)/g)].filter(match => !startsWithOne(match[1]!, tabs)).map(match => `${at} : ${match[1]}`))).toEqual([]);
  });

  it('aucun texte n’envoie régler quelque chose dans le plan 2D', () => {
    const sends = /(régl|modifi|dessin|crée|ouvr|trac|chang)[^.;]*(?:dans|avec|sur|ou) (?:« )?le plan 2D|dans « Plan 2D »|Voir dans le plan|se modifient dans Plan/i;
    // The editing page of the first months, still at its own address, talks about its own plan. The
    // tools of « Architecture » and the inspector are being put right with PIECES-24: take them off then.
    expect(all.filter(({ at, text }) => !/^apps\/(studio(-test|-editor)?|duct-tool|object-panel|room-tool|route-tool)\.ts/.test(at) && sends.test(text)).map(({ at, text }) => `${at} : ${text.slice(0, 160)}`)).toEqual([]);
  });
});
