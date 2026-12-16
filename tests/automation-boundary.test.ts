import { expect, test } from 'vitest';
import { boundary } from '../src/apps/automation-editor/boundary';
import type { WiringEdge } from '../src/content/wiring-graph';

test('frontière : deux types, entrée partagée, délai, deux destinations et deuxième sortie', () => {
  const edge = (from: string, to: string, input = 'in', type: WiringEdge['type'] = 'boolean'): WiringEdge =>
    Object.freeze({ from, to, input, type, back: to === 'delay' });
  const edges = Object.freeze([edge('s', 'delay'), edge('s', 'gate', 'a'), edge('delay', 'gate', 'b'),
    edge('n', 'cmp', 'with', 'number'), edge('gate', 'lamp'), edge('gate', 'door'), edge('cmp', 'fan'), edge('other', 'out')]);
  const ids = ['delay', 'gate', 'cmp'];
  const { incoming, internal, outgoing } = boundary(edges, ids);
  expect(incoming.map(e => [e.to, e.input, e.type])).toEqual([['delay', 'in', 'boolean'], ['gate', 'a', 'boolean'], ['cmp', 'with', 'number']]);
  expect(internal).toEqual([edges[2]]);
  expect(outgoing.get('gate')).toEqual(edges.slice(4, 6));
  expect(outgoing.get('cmp')).toEqual([edges[6]]);
  const restored = [...incoming, ...internal, ...Array.from(outgoing.values()).flat()].sort((a, b) => edges.indexOf(a) - edges.indexOf(b));
  expect(restored).toEqual(edges.slice(0, -1));
  expect(boundary(edges.filter(e => e.to !== 'door'), ids).outgoing.get('gate')).toEqual([edges[4]]);
  expect(outgoing.get('gate')).toHaveLength(2);
});
