import { foldMontage, montageView } from '../src/apps/automation-editor/boundary';
import { expect, test } from 'vitest';
import { roomSchema } from '../src/content/room-migrations';
import { createPiece } from '../src/content/pieces';
import { combine, connect, disconnect, findNodes, inputPoint, outputPoint, refusal, signalPath, wireText, wiringGraph, WIRING } from '../src/content/wiring-graph';
import { animatedRoom, light, logic, toggle } from './animation-helpers';

// Two puzzles and two loose ends: (a, b) → et → mémoire → lampe ; c → lampe2 ; d and lampe3 alone.
const room = () => roomSchema.parse(animatedRoom({
  entities: [
    toggle('a', [1, 0.5, 1], false), toggle('b', [1, 0.5, 2], false), toggle('c', [1, 0.5, 3], false), toggle('d', [1, 0.5, 4], false),
    logic('et', { type: 'and' }), { ...logic('memoire', { type: 'latch', initial: false }), backstage: true },
    light('lampe'), light('lampe2'), light('lampe3'),
  ],
  links: [
    { from: 'a', to: 'et', input: 'a' }, { from: 'b', to: 'et', input: 'b' }, { from: 'et', to: 'memoire', input: 'set' },
    { from: 'memoire', to: 'lampe' }, { from: 'c', to: 'lampe2' },
  ],
}));

test('le graphe range le câblage de gauche à droite, une énigme par groupe, le reste en « non reliés »', () => {
  const graph = wiringGraph(room());
  const node = (id: string) => graph.nodes.find(item => item.id === id)!;
  expect(graph.groups.map(group => [group.id, group.label, [...group.nodes].sort()])).toEqual([
    ['a', '1 · lampe', ['a', 'b', 'et', 'lampe', 'memoire']],
    ['c', '2 · lampe2', ['c', 'lampe2']],
    ['free', 'Non reliés', ['d', 'lampe3']],
  ]);
  // Columns follow the signal.
  expect(['a', 'b', 'et', 'memoire', 'lampe'].map(id => node(id).column)).toEqual([0, 0, 1, 2, 3]);
  expect(node('et').x).toBeGreaterThan(node('a').x + WIRING.node);
  // Roles and what the nodes carry.
  expect([node('a').role, node('et').role, node('lampe').role]).toEqual(['sensor', 'logic', 'actuator']);
  expect(node('memoire').backstage).toBe(true);
  expect(node('et').inputs).toEqual([{ name: 'a', type: 'boolean', from: 'a' }, { name: 'b', type: 'boolean', from: 'b' }]);
  expect(node('memoire').inputs.map(input => [input.name, input.from])).toEqual([['set', 'et'], ['reset', undefined], ['toggle', undefined]]);
  // What is wired to nothing: sensors left, actuators right.
  expect(node('d').column).toBe(0);
  expect(node('lampe3').column).toBe(2);
  // No two nodes overlap, groups stack downwards, everything fits in the announced size.
  for (const one of graph.nodes) {
    for (const other of graph.nodes) {
      if (one === other) continue;
      const apart = one.x + one.w <= other.x || other.x + other.w <= one.x || one.y + one.h <= other.y || other.y + other.h <= one.y;
      expect(apart, `${one.id} / ${other.id}`).toBe(true);
    }
    expect(one.x + one.w).toBeLessThanOrEqual(graph.width);
    expect(one.y + one.h).toBeLessThanOrEqual(graph.height);
  }
  expect(graph.groups[1]!.y).toBeGreaterThanOrEqual(graph.groups[0]!.y + graph.groups[0]!.h);
  expect(graph.edges).toHaveLength(5);
  expect(graph.edges.every(edge => !edge.back)).toBe(true);
  // Ports: a wire leaves on the right of the head, enters on the left of its input row.
  expect(outputPoint(node('a'))[0]).toBe(node('a').x + WIRING.node);
  expect(inputPoint(node('et'), 1)[1] - inputPoint(node('et'), 0)[1]).toBe(WIRING.row);
  // One group alone, laid out from the top.
  const alone = wiringGraph(room(), 'c');
  expect(alone.nodes.map(item => item.id).sort()).toEqual(['c', 'lampe2']);
  expect(alone.groups[0]!.y).toBe(WIRING.margin);
  expect(alone.height).toBeLessThan(graph.height);
});

test('un fil qui revient vers une mémoire est permis et marqué ; le graphe d’une salle sans mécanisme est vide', () => {
  const looped = connect(room(), 'memoire', 'memoire', 'reset');
  // Not a valid wire (an object does not command itself): the layout must still end.
  expect(wiringGraph(looped).nodes).toHaveLength(9);
  const base = room();
  const back = roomSchema.parse({ ...base, entities: [...base.entities, logic('non', { type: 'not' })], links: [...base.links, { from: 'memoire', to: 'non' }, { from: 'non', to: 'memoire', input: 'reset' }] });
  const graph = wiringGraph(back);
  expect(graph.edges.find(edge => edge.from === 'non' && edge.to === 'memoire')!.back).toBe(true);
  expect(wiringGraph({ entities: [], links: [] })).toMatchObject({ nodes: [], edges: [], groups: [] });
});

test('relier, couper, combiner : des changements ordinaires de `links`, validés par le schéma', () => {
  const base = room();
  // Refusals, said in words before the schema would say them.
  expect(refusal(base, 'd', 'lampe3', 'in')).toBeUndefined();
  expect(refusal(base, 'lampe', 'lampe3', 'in')).toBe('Cet objet n’émet pas de signal.');
  expect(refusal(base, 'd', 'a', 'in')).toBe('Cet objet n’a pas cette entrée.');
  expect(refusal(base, 'et', 'et', 'a')).toBe('Un objet ne se commande pas lui-même.');
  const numbered = roomSchema.parse({ ...base, entities: [...base.entities, { ...createPiece(base, 'sum'), id: 'somme' }, { ...createPiece(base, 'not'), id: 'non' }] });
  expect(refusal(numbered, 'somme', 'lampe3', 'in')).toMatch(/comparateur/);
  expect(refusal(numbered, 'd', 'somme', 'a')).toMatch(/bloc « Valeur »/);
  // A loop without memory: et → non → et.
  const half = connect(numbered, 'et', 'non', 'in');
  expect(refusal(half, 'non', 'et', 'a')).toBe('Ce fil fermerait une boucle sans mémoire ni délai.');
  expect(roomSchema.safeParse(connect(half, 'non', 'et', 'a')).success).toBe(false);

  // Connect replaces what drove the input; disconnect frees it.
  const linked = connect(base, 'd', 'lampe2', 'in');
  expect(linked.links.filter(link => link.to === 'lampe2')).toEqual([{ from: 'd', to: 'lampe2', input: 'in' }]);
  expect(roomSchema.safeParse(linked).success).toBe(true);
  expect(disconnect(linked, 'lampe2', 'in').links.some(link => link.to === 'lampe2')).toBe(false);
  expect(wireText(base, { from: 'a', to: 'et', input: 'a' })).toBe(`${base.entities.find(entity => entity.id === 'a')!.label} → ${base.entities.find(entity => entity.id === 'et')!.label} (a)`);

  // Combine: « c ET d » drive the lamp through a new gate; on a free input it is a plain wire.
  const gate = { ...createPiece(base, 'and'), id: 'et-2', backstage: true as const };
  const both = combine(base, 'd', 'lampe2', 'in', gate);
  expect(roomSchema.safeParse(both).success).toBe(true);
  expect(both.links.filter(link => link.to === 'et-2' || link.from === 'et-2')).toEqual([
    { from: 'c', to: 'et-2', input: 'a' }, { from: 'd', to: 'et-2', input: 'b' }, { from: 'et-2', to: 'lampe2', input: 'in' },
  ]);
  expect(wiringGraph(both).groups.find(group => group.nodes.includes('lampe2'))!.nodes).toHaveLength(4);
  expect(combine(base, 'd', 'lampe3', 'in', gate).entities).toHaveLength(base.entities.length);
});

test('entrées repliées (v32) : une porte montre ce qui est relié, un « Ordre » ce que ses pas nomment ; « toutes les entrées » les déplie', () => {
  const room = roomSchema.parse(animatedRoom({
    entities: [toggle('a'), toggle('b', [3, 0.5, 2]), toggle('c', [3, 0.5, 1]), logic('porte', { type: 'and' }), logic('fois', { type: 'sequence', steps: ['a', 'a'] }), logic('seuil', { type: 'compare', mode: 'equal', value: 1 })],
    links: [{ from: 'a', to: 'porte', input: 'a' }, { from: 'b', to: 'porte', input: 'b' }, { from: 'a', to: 'fois', input: 'a' }],
  }));
  const names = (graph: ReturnType<typeof wiringGraph>, id: string) => graph.nodes.find(node => node.id === id)!.inputs.map(input => input.name);
  const graph = wiringGraph(room);
  expect([names(graph, 'porte'), names(graph, 'fois'), names(graph, 'seuil')]).toEqual([['a', 'b'], ['a', 'reset'], ['in']]);
  // The next input of the gate is not drawn, but a wire dropped on the node may take it.
  expect(graph.nodes.find(node => node.id === 'porte')!.spare.map(input => input.name)).toEqual(['c', 'd']);
  expect(graph.nodes.find(node => node.id === 'fois')!.spare).toEqual([]);
  const third = wiringGraph(connect(room, 'c', 'porte', 'c'));
  expect(names(third, 'porte')).toEqual(['a', 'b', 'c']);
  expect(names(wiringGraph(room, undefined, true), 'porte')).toEqual(['a', 'b', 'c', 'd']);
  expect(names(wiringGraph(room, undefined, true), 'fois')).toEqual(['a', 'b', 'c', 'reset']);
});

test('amont et aval d’un nœud : les fils suivis dans les deux sens, retours compris', () => {
  const graph = wiringGraph(room());
  const path = (id: string) => { const { up, down } = signalPath(graph, id); return [[...up].sort(), [...down].sort()]; };
  expect(path('et')).toEqual([['a', 'b'], ['lampe', 'memoire']]);
  expect(path('a')).toEqual([[], ['et', 'lampe', 'memoire']]);
  expect(path('lampe')).toEqual([['a', 'b', 'et', 'memoire'], []]);
  // Another puzzle, or a node wired to nothing: nothing of the first one.
  expect(path('c')).toEqual([[], ['lampe2']]);
  expect(path('d')).toEqual([[], []]);
  // A loop through a memory: the walk ends, and the node is not its own upstream.
  const looped = wiringGraph(roomSchema.parse(animatedRoom({
    entities: [toggle('a'), logic('non', { type: 'not' }), logic('retard', { type: 'tick-delay' }), light('lampe')],
    links: [{ from: 'retard', to: 'non' }, { from: 'non', to: 'retard' }, { from: 'non', to: 'lampe' }],
  })));
  const { up, down } = signalPath(looped, 'non');
  expect([[...up], [...down].sort()]).toEqual([['retard'], ['lampe', 'retard']]);
});

test('chercher un nœud : par son nom, son réglage ou son type, sans accents ni majuscules, dans l’ordre de lecture', () => {
  const graph = wiringGraph(roomSchema.parse(animatedRoom({
    entities: [toggle('a'), { ...logic('seuil', { type: 'compare', mode: 'at-least', value: 3 }), label: 'Énigme du levier' }, logic('tempo', { type: 'signal-timer', seconds: 4, mode: 'pulse' }), light('lampe')],
    links: [{ from: 'a', to: 'tempo' }, { from: 'tempo', to: 'lampe' }],
  })));
  const names = { compare: 'Comparateur', 'signal-timer': 'Minuterie' } as Record<string, string>;
  const find = (text: string) => findNodes(graph, text, type => names[type] ?? type);
  expect(find('')).toEqual([]);
  expect(find('   ')).toEqual([]);
  expect(find('enigme')).toEqual(['seuil']);
  expect(find('LEVIER énigme')).toEqual(['seuil']);
  // The setting written on the node, and the name of the type.
  expect(find('≥ 3')).toEqual(['seuil']);
  expect(find('pendant')).toEqual(['tempo']);
  expect(find('minuterie')).toEqual(['tempo']);
  expect(find('levier minuterie')).toEqual([]);
  // Several: top to bottom, then left to right.
  const all = find('e');
  const place = (id: string) => graph.nodes.find(node => node.id === id)!;
  expect(all.length).toBeGreaterThan(1);
  expect(all).toEqual([...all].sort((a, b) => place(a).y - place(b).y || place(a).x - place(b).x));
});

test('montage isolé · un voisinage direct, branches intactes et dessin indépendant', () => {
  const graph = wiringGraph(connect(room(), 'memoire', 'lampe3', 'in'));
  const original = structuredClone(graph);
  const projection = montageView(graph, ['et', 'memoire'])!;
  expect(projection.nodes.map(node => node.id).sort()).toEqual(['a', 'b', 'et', 'lampe', 'lampe3', 'memoire']);
  expect(projection.edges).toEqual(graph.edges.filter(edge => edge.from !== 'c'));
  for (const node of projection.nodes) {
    expect(node.inputs).toBe(graph.nodes.find(item => item.id === node.id)!.inputs);
    expect(node.y + node.h).toBeLessThan(projection.height);
    expect(node.x + node.w).toBeLessThan(projection.width);
  }
  expect(montageView(graph, ['et', 'et'])).toBeUndefined();
  expect(montageView(graph, ['et', 'absent'])).toBeUndefined();
  expect(montageView(graph, ['a', 'et'])!.nodes.some(node => node.id === 'lampe')).toBe(false);
  expect(graph).toEqual(original);
});

test('montage replié · deux entrées, sortie partagée, deuxième sortie et restitution', () => {
  const full = wiringGraph(connect(room(), 'memoire', 'lampe3', 'in'));
  const ids = ['et', 'memoire', 'c'];
  const detail = montageView(full, ids)!;
  const before = structuredClone(detail);
  const folded = foldMontage(detail, ids);
  const rows = folded.nodes.filter(node => node.x === folded.block.x);
  expect(rows.map(node => node.id).sort()).toEqual(['c', 'et', 'memoire']);
  expect(rows.filter(node => node.output)).toHaveLength(2);
  expect(rows.flatMap(node => node.inputs.map(input => input.name))).toEqual(['a', 'b']);
  expect(folded.edges.filter(edge => edge.from === 'memoire')).toHaveLength(2);
  expect(folded.edges.every(edge => full.edges.includes(edge))).toBe(true);
  expect(folded.edges.some(edge => edge.to === 'memoire')).toBe(false);
  for (const row of rows) expect(row.y + row.h).toBeLessThanOrEqual(folded.block.y + folded.block.h);
  expect(detail).toEqual(before);
  const closed = foldMontage(detail, detail.nodes.map(node => node.id));
  expect(closed.nodes).toEqual([]);
  expect(closed.edges).toEqual([]);
});

test('montage replié · le type des entrées reste celui des ports câblés', () => {
  const base = room();
  const source = roomSchema.parse({ ...base, entities: [...base.entities,
    { ...createPiece(base, 'sum'), id: 'somme' }, logic('seuil', { type: 'compare', mode: 'equal', value: 1 })] });
  const wired = connect(source, 'somme', 'seuil', 'with');
  const graph = wiringGraph(wired);
  const projection = foldMontage(graph, ['seuil', 'lampe']);
  expect(projection.nodes.find(node => node.id === 'seuil')?.inputs).toEqual([{ name: 'with', type: 'number', from: 'somme' }]);
  expect(projection.nodes.find(node => node.id === 'lampe')?.inputs[0]?.type).toBe('boolean');
  expect(projection.nodes.find(node => node.id === 'somme')?.output).toBe('number');
});
