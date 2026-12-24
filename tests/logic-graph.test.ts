import { expect, test } from 'vitest';
import { roomSchema } from '../src/content/room-migrations';
import { logicGraph } from '../src/content/logic-graph';
import { complexeValidesRoom } from './fixtures/maps/complexe-valides';

test('graphe unique (AUTO-4, docs/97) : chaque ligne de la logique et chaque objet nommé est un nœud', () => {
  const graph = logicGraph(roomSchema.parse(complexeValidesRoom()));
  const node = (id: string) => graph.nodes.find(item => item.id === id)!;
  const has = (from: string, to: string, kind: string) => graph.edges.some(item => item.from === from && item.to === to && item.kind === kind);
  // Une réaction : le bouton la déclenche ; sa phrase est dans le nœud.
  expect(has('object:bouton-rouge', 'reaction:bouton-rouge', 'when')).toBe(true);
  expect(node('reaction:bouton-rouge').detail).toContain('La salle rouge s’ouvre');
  // Un fil « tant que » : une règle entre le bouton et la porte.
  const rule = graph.nodes.find(item => item.system === 'rule' && graph.edges.some(e => e.from === 'object:bouton-rouge' && e.to === item.id))!;
  expect(rule).toBeDefined();
  expect(graph.edges.some(item => item.from === rule.id && item.kind === 'wire')).toBe(true);
  // Intégré : l'interrupteur de la dalle commande les deux dalles, le tremplin a sa phrase.
  expect(has('object:zia-interrupteur-piege', 'object:zia-piege-signal', 'builtin')).toBe(true);
  expect(node('object:zia-tremplin').builtin[0]).toContain('projette');
  // Une mémoire écrite par une réaction : la flèche va de la réaction à la mémoire.
  expect(graph.edges.some(item => item.to === 'memory:zia-oui-dits' && item.kind === 'do')).toBe(true);
  // Les colonnes suivent le sens des flèches, sauf dans une boucle.
  for (const item of graph.edges) if (node(item.from).column >= node(item.to).column) expect(graph.edges.some(back => back.from === item.to)).toBe(true);
  // Des pièces du plan pour filtrer.
  expect(node('object:zia-tremplin').piece).toBeDefined();
});

test('dialogue de ZIA (DG-1) : la réaction le lance, ses réponses envoient des messages', () => {
  const graph = logicGraph(roomSchema.parse(complexeValidesRoom()));
  const node = graph.nodes.find(item => item.id === 'dialogue:chat-roux-caisse')!;
  expect(node.label).toBe('Roux veut une caisse');
  expect(node.detail).toContain('lancé par réaction');
  expect(node.line?.open).toEqual({ at: 'dialogue', id: 'chat-roux-caisse' });
  expect(graph.edges.some(item => item.from === 'reaction:ia-roux-oui' && item.to === node.id && item.kind === 'do')).toBe(true);
  expect(graph.edges.some(item => item.from === node.id && item.to === 'message:roux-caisse-oui' && item.kind === 'do')).toBe(true);
});
