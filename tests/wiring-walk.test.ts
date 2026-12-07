import { expect, test } from 'vitest';
import { mechanismNames } from '../src/content/inspector-profile';
import { roomSchema } from '../src/content/room-migrations';
import { refusal, wiringGraph } from '../src/content/wiring-graph';
import { familyOf, nodeHelp, stepNode, wireTargets, wiresOf } from '../src/content/wiring-walk';
import { animatedRoom, light, logic, toggle } from './animation-helpers';

// Two puzzles and two loose ends: (a, b) → et → mémoire → lampe ; c → lampe2 ; d and lampe3 alone.
const room = () => roomSchema.parse(animatedRoom({
  entities: [
    toggle('a', [1, 0.5, 1], false), toggle('b', [1, 0.5, 2], false), toggle('c', [1, 0.5, 3], false), toggle('d', [1, 0.5, 4], false),
    logic('et', { type: 'and' }), logic('memoire', { type: 'latch', initial: false }), logic('attente', { type: 'signal-timer', mode: 'pulse', seconds: 4 }),
    light('lampe'), light('lampe2'), light('lampe3'),
  ],
  links: [
    { from: 'a', to: 'et', input: 'a' }, { from: 'b', to: 'et', input: 'b' }, { from: 'et', to: 'memoire', input: 'set' },
    { from: 'memoire', to: 'lampe' }, { from: 'c', to: 'lampe2' },
  ],
}));

test('les flèches vont de nœud en nœud : le signal à gauche et à droite, la disposition en haut et en bas', () => {
  const graph = wiringGraph(room());
  const walk = (from: string | undefined, ...keys: ('left' | 'right' | 'up' | 'down')[]) => keys.reduce<string | undefined>((at, key) => stepNode(graph, at, key) ?? at, from);
  // Nothing selected: the first node of the drawing, whatever the key.
  expect(stepNode(graph, undefined, 'right')).toBe('a');
  expect(stepNode(graph, 'gone', 'up')).toBe('a');
  // Along the signal, and back: the first input of a gate is the way back.
  expect(walk('a', 'right')).toBe('et');
  expect(walk('b', 'right', 'right', 'right')).toBe('lampe');
  expect(walk('lampe', 'left', 'left', 'left')).toBe('a');
  // Nothing further that way: the selection stays where it is.
  expect(stepNode(graph, 'lampe', 'right')).toBeUndefined();
  expect(stepNode(graph, 'a', 'up')).toBeUndefined();
  // Down a column, across the puzzles, to what is wired to nothing.
  expect(walk('a', 'down')).toBe('b');
  expect(walk('a', 'down', 'down')).toBe('c');
  expect(walk('a', 'down', 'down', 'down')).toBe('d');
  expect(walk('d', 'up', 'up', 'up')).toBe('a');
  // A node with no wire that way: the nearest one in the layout.
  expect(walk('d', 'right')).toBeDefined();
  expect(graph.nodes.find(node => node.id === walk('d', 'right'))!.x).toBeGreaterThan(graph.nodes.find(node => node.id === 'd')!.x);
  // Every node is reached from the first one with the four keys.
  const seen = new Set<string>(['a']);
  for (let grew = true; grew;) {
    grew = false;
    for (const id of [...seen]) for (const key of ['left', 'right', 'up', 'down'] as const) {
      const next = stepNode(graph, id, key);
      if (next && !seen.has(next)) { seen.add(next); grew = true; }
    }
  }
  expect([...seen].sort()).toEqual(graph.nodes.map(node => node.id).sort());
});

test('les fils d’un nœud : ceux qui entrent dans l’ordre de ses entrées, puis ceux qui sortent', () => {
  const graph = wiringGraph(room());
  expect(wiresOf(graph, 'et').map(edge => `${edge.from}>${edge.to}.${edge.input}`)).toEqual(['a>et.a', 'b>et.b', 'et>memoire.set']);
  expect(wiresOf(graph, 'd')).toEqual([]);
  expect(wiresOf(graph, 'gone')).toEqual([]);
});

test('un fil tiré au clavier ne propose que les entrées qui l’acceptent, les libres d’abord', () => {
  const current = room();
  const graph = wiringGraph(current);
  const targets = wireTargets(graph, 'd', (to, input) => !refusal(current, 'd', to, input));
  // Never the node itself, never an input the room refuses (a number where a yes/no comes).
  expect(targets.every(target => target.id !== 'd')).toBe(true);
  expect(targets.every(target => !refusal(current, 'd', target.id, target.input))).toBe(true);
  // The third input of the gate is offered although it is not drawn, and before the two that are taken.
  const gate = targets.filter(target => target.id === 'et');
  expect(gate[0]).toEqual({ id: 'et', input: 'c', taken: false });
  // A free input of a node comes before a taken one.
  const memory = targets.filter(target => target.id === 'memoire').map(target => [target.input, target.taken]);
  expect(memory.slice(0, 2)).toEqual([['reset', false], ['toggle', false]]);
  // Column by column: no target stands left of the one before it by more than a node.
  expect(targets.find(target => target.id === 'lampe3')).toEqual({ id: 'lampe3', input: 'in', taken: false });
  // Nothing accepts: nothing is offered.
  expect(wireTargets(graph, 'd', () => false)).toEqual([]);
});

test('famille et aide d’un nœud : la ligne de la palette pour un bloc, ce qu’il donne et prend pour un objet', () => {
  expect([familyOf('and'), familyOf('latch'), familyOf('signal-timer'), familyOf('compare'), familyOf('game-state')]).toEqual(['conditions', 'memory', 'time', 'numbers', 'game']);
  expect(familyOf('door')).toBeUndefined();
  const graph = wiringGraph(room());
  const help = (id: string) => { const node = graph.nodes.find(item => item.id === id)!; return nodeHelp(node, mechanismNames[node.type]); };
  expect(help('attente')).toBe('« attente » (pendant 4 s) — Temps : Après : l’entrée doit rester active la durée. Pendant : actif la durée à chaque déclenchement. Toutes les : s’allume et s’éteint, un cycle par durée.');
  expect(help('et')).toContain('— Combiner : De deux à quatre entrées.');
  expect(help('a')).toMatch(/^« a » — .+ : émet un oui\/non\.$/);
  expect(help('lampe')).toMatch(/^« lampe » — .+ : reçoit une commande\.$/);
});
