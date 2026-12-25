import { expect, test } from 'vitest';
import { complexeRoom } from '../src/content/maps/complexe';
import { roomSchema } from '../src/content/room-migrations';
import { levelLogic } from '../src/content/level-logic';
import { sheetGraph } from '../src/content/logic-sheet';
import { gameLevel } from '../src/content/game-export';

test('Complexe ORCH-G : la salle rouge prévient Bleu par un message, dessiné en fil dans la feuille de l’auteur', async () => {
  const room = roomSchema.parse(complexeRoom());
  const sheet = room.logicSheets!.find(item => item.id === 'f-salle-rouge')!;
  expect(sheet.label).toBe('Salle rouge et Bleu');
  const keys = new Set(sheet.refs.map(ref => ref.at === 'reaction' ? 'reaction:' + ref.id : ''));
  const lines = levelLogic(room).sections.flatMap(section => section.lines).filter(line => keys.has(line.system + ':' + line.key));
  expect(lines).toHaveLength(4);
  const graph = sheetGraph(room, lines);
  expect(graph.edges).toContainEqual({ from: 'reaction:feuille-rouge-message/do', to: 'reaction:feuille-bleu-repond/when/0', kind: 'message' });
  // La feuille est une donnée du Lab : le jeu ne l'emporte pas.
  expect('logicSheets' in gameLevel(room).room).toBe(false);
  // En jeu : R-01 dans la salle rouge, Bleu répond.
  const { World } = await import('../src/runtime/world');
  const { direct, settle } = await import('./complexe-kit');
  const world = new World(direct());
  settle(world, 2);
  const said = () => world.zia.state.posts.some(post => post.who === 'bleu' && post.text?.includes('Salle rouge visitée'));
  expect(said()).toBe(false);
  expect(world.force('rouge-presence', true)).toBe(true);
  settle(world, 5);
  expect(said()).toBe(true);
});
