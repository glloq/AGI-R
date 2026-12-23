import { expect, test } from 'vitest';
import { roomSchema } from '../src/content/room-migrations';
import { levelLogic } from '../src/content/level-logic';
import { sheetGraph } from '../src/content/logic-sheet';
import { complexeRoom } from '../src/content/maps/complexe';

test('feuille de logique (ORCH-G3, docs/131) : chaque chaîne se lit Quand → Seulement si → Faire', () => {
  const room = roomSchema.parse(complexeRoom());
  const lines = levelLogic(room).sections.flatMap(section => section.lines).filter(line => line.system === 'reaction' || line.system === 'rule');
  const graph = sheetGraph(room, lines);
  const node = (id: string) => graph.nodes.find(item => item.id === id)!;
  // Le bouton de la salle rouge : son déclencheur, « une seule fois », ses actions, reliés dans l'ordre.
  expect(node('reaction:bouton-rouge/when/0').lines[0]).toContain('Bouton de la salle rouge');
  expect(node('reaction:bouton-rouge/if').lines).toContain('une seule fois par partie');
  expect(node('reaction:bouton-rouge/do').lines[0]).toContain('La salle rouge s’ouvre');
  expect(graph.edges).toContainEqual({ from: 'reaction:bouton-rouge/when/0', to: 'reaction:bouton-rouge/if', kind: 'then' });
  expect(graph.edges).toContainEqual({ from: 'reaction:bouton-rouge/if', to: 'reaction:bouton-rouge/do', kind: 'then' });
  // Colonnes fixes : Quand à gauche, Seulement si au milieu, Faire à droite, même sans condition.
  for (const item of graph.nodes) expect(item.column).toBe(({ when: 0, while: 0, if: 1, do: 2, keep: 2 } as Record<string, number>)[item.kind]);
  // Un lien « tant que » : sa source et ce qu'il garde.
  const rule = graph.nodes.find(item => item.kind === 'while')!;
  expect(graph.edges).toContainEqual({ from: rule.id, to: rule.id.replace(/\/while$/, '/keep'), kind: 'while' });
  // Une chaîne de plus de 4 actions dit combien il en reste.
  expect(graph.nodes.some(item => item.kind === 'do' && item.lines.at(-1)!.startsWith('+ '))).toBe(true);
  // Les chaînes ne se chevauchent pas.
  const tops = [...new Set(graph.nodes.map(item => item.chain))].map(chain => Math.min(...graph.nodes.filter(item => item.chain === chain).map(item => item.y)));
  expect(tops).toEqual([...tops].sort((a, b) => a - b));
  expect(graph.chains).toBe(lines.length);
});

test('feuille de logique : un message envoyé par une chaîne et attendu par une autre est un fil entre elles', () => {
  const room = {
    entities: [], links: [],
    reactions: [
      { id: 'a', label: 'A', when: [{ on: 'level-starts' }], do: [{ do: 'repeat', times: 2, steps: [{ do: 'send', message: 'pret' }] }], rerun: 'ignore' },
      { id: 'b', label: 'B', when: [{ on: 'message', message: 'pret' }], do: [{ do: 'say', text: 'Prêt', seconds: 2 }], rerun: 'ignore' },
    ],
  } as unknown as Parameters<typeof sheetGraph>[0];
  const line = (key: string) => ({ system: 'reaction', key, label: key, detail: '', objects: new Map(), memories: new Set(), messages: new Set(), open: { at: 'reaction', id: key } }) as never;
  const graph = sheetGraph(room, [line('a'), line('b')]);
  expect(graph.edges).toContainEqual({ from: 'reaction:a/do', to: 'reaction:b/when/0', kind: 'message' });
});

test('portes (ORCH-G4) : un message qui sort de la feuille devient une porte vers l’autre bout', () => {
  const room = {
    entities: [], links: [],
    reactions: [
      { id: 'a', label: 'A', when: [{ on: 'level-starts' }], do: [{ do: 'send', message: 'pret' }], rerun: 'ignore' },
      { id: 'b', label: 'B', when: [{ on: 'message', message: 'pret' }], do: [{ do: 'say', text: 'Prêt', seconds: 2 }], rerun: 'ignore' },
    ],
  } as unknown as Parameters<typeof sheetGraph>[0];
  const line = (system: string, key: string, writes: string[] = []) => ({ system, key, label: key, detail: '', objects: new Map(), memories: new Set(), messages: new Set(writes), writes: new Set(writes), open: { at: system, id: key } }) as never;
  const all = [line('reaction', 'a'), line('reaction', 'b'), line('dialogue', 'd', ['pret'])];
  const onlyA = sheetGraph(room, [all[0]!], all);
  expect(onlyA.nodes.find(node => node.id === 'reaction:a/do')!.doors).toEqual([{ dir: 'out', message: 'pret', chain: 'reaction:b', label: 'B' }]);
  const onlyB = sheetGraph(room, [all[1]!], all);
  expect(onlyB.nodes.find(node => node.id === 'reaction:b/when/0')!.doors!.map(door => door.chain)).toEqual(['reaction:a', 'dialogue:d']);
  // Les deux dans la feuille : un fil, pas de porte.
  const both = sheetGraph(room, [all[0]!, all[1]!], all);
  expect(both.nodes.find(node => node.id === 'reaction:a/do')!.doors).toBeUndefined();
});

test('nœuds de calcul (ORCH-G5) : ET/OU/au moins N, compteur, minuterie marqués sur la feuille', () => {
  const term = (entity: string) => ({ entity, is: true });
  const room = {
    entities: [], links: [],
    reactions: [
      { id: 'et', label: 'ET', when: [{ on: 'level-starts' }], if: { mode: 'all', terms: [term('a'), term('b')] }, do: [{ do: 'wait', seconds: 2 }], rerun: 'ignore' },
      { id: 'ou', label: 'OU', when: [{ on: 'memory-reaches', memory: 'n', compare: 'equal', value: 3 }], if: { mode: 'any', terms: [term('a'), term('b'), term('c')] }, do: [{ do: 'add-memory', memory: 'n', value: 1 }], rerun: 'ignore' },
      { id: 'n', label: 'N', when: [{ on: 'held', entity: 'a', seconds: 2 }], if: { mode: 'at-least', count: 2, terms: [term('a'), term('b'), term('c')] }, do: [{ do: 'say', text: 'x', seconds: 1 }], rerun: 'ignore' },
      { id: 'seul', label: 'Seul', when: [{ on: 'level-starts' }], if: { mode: 'all', terms: [term('a')] }, do: [{ do: 'say', text: 'x', seconds: 1 }], rerun: 'ignore' },
    ],
  } as unknown as Parameters<typeof sheetGraph>[0];
  const line = (key: string) => ({ system: 'reaction', key, label: key, detail: '', objects: new Map(), memories: new Set(), messages: new Set(), open: { at: 'reaction', id: key } }) as never;
  const graph = sheetGraph(room, ['et', 'ou', 'n', 'seul'].map(line));
  const node = (id: string) => graph.nodes.find(item => item.id === id)!;
  expect(node('reaction:et/if')).toMatchObject({ calc: 'and', title: 'ET · les 2 vraies' });
  expect(node('reaction:ou/if')).toMatchObject({ calc: 'or', title: 'OU · au moins 1 sur 3' });
  expect(node('reaction:n/if')).toMatchObject({ calc: 'at-least', title: 'Au moins 2 sur 3' });
  expect(node('reaction:seul/if').calc).toBeUndefined();
  expect(node('reaction:ou/when/0')).toMatchObject({ calc: 'count', title: 'Quand · compteur' });
  expect(node('reaction:n/when/0')).toMatchObject({ calc: 'timer', title: 'Quand · minuterie' });
  expect(node('reaction:et/do').calc).toBe('timer');
  expect(node('reaction:ou/do').calc).toBe('count');
  expect(node('reaction:seul/do').calc).toBeUndefined();
});
