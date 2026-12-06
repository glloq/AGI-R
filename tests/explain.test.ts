import { describe, expect, it } from 'vitest';
import { type Room } from '../src/content/room';
import { roomSchema } from '../src/content/room-migrations';
import { buildTemplate } from '../src/content/room-templates';
import { causes, explain, type ExplainNode } from '../src/runtime/explain';
import type { Signal } from '../src/runtime/signals';
import { World } from '../src/runtime/world';
import { whyLines, whySummary } from '../src/apps/why';

const entity = (id: string, mechanism: object) => ({ id, mechanism }) as unknown as Room['entities'][number];
const link = (from: string, to: string, input = 'in') => ({ from, to, input });
const reader = (values: Record<string, Signal>) => (id: string) => values[id];
const ids = (nodes: readonly ExplainNode[]) => nodes.map(node => node.id);

/** A door behind an AND gate fed by a socket and a wall switch (as the former demo office). */
function demoRoom(): Room {
  const shell = buildTemplate('empty', { width: 4, depth: 4, height: 2.5 });
  return roomSchema.parse({
    ...shell,
    entities: [
      ...shell.entities,
      { id: 'door', label: 'Porte', position: [-1, 1.05, -1.9], size: [1, 2.1, 0.08], color: '#8a5a3a', solid: true, mechanism: { type: 'door', travel: [1.05, 0, 0] } },
      { id: 'power', label: 'Autorisation de la porte', position: [0, 2.3, -1.9], size: [0.1, 0.06, 0.04], color: '#7ee0a1', solid: false, mechanism: { type: 'and' } },
      { id: 'wall-switch', label: 'Interrupteur de la porte', position: [1, 1.3, -1.9], size: [0.14, 0.2, 0.07], color: '#ffd166', solid: false, mechanism: { type: 'switch', initial: false } },
      { id: 'socket', label: 'Socle du module', position: [0, 0.085, -1.5], size: [0.33, 0.17, 0.33], color: '#528c84', solid: false, mechanism: { type: 'socket', item: 'module' } },
      { id: 'module', label: 'Module', position: [1, 0.06, 0.5], size: [0.16, 0.12, 0.16], color: '#7fd1c7', solid: false, mechanism: { type: 'item' } },
    ],
    links: [link('socket', 'power', 'a'), link('wall-switch', 'power', 'b'), link('power', 'door')],
  });
}

describe('diagnostic « pourquoi » du graphe de signaux (ADR 0050)', () => {
  const room = {
    entities: [
      entity('door', { type: 'door' }), entity('gate', { type: 'and' }), entity('socket', { type: 'socket' }),
      entity('inverse', { type: 'not' }), entity('alarm', { type: 'switch' }),
    ],
    links: [link('gate', 'door'), link('socket', 'gate', 'a'), link('inverse', 'gate', 'b'), link('alarm', 'inverse')],
  };

  it('descend jusqu’aux sources et nomme celles qui bloquent', () => {
    const tree = explain(room, reader({ door: false, gate: false, socket: true, inverse: false, alarm: true }), 'door')!;
    expect(tree).toMatchObject({ id: 'door', type: 'door', value: false, wanted: true, blocking: true, cause: false });
    const gate = tree.inputs[0]!.node!;
    expect(gate).toMatchObject({ id: 'gate', blocking: true, need: 'all' });
    expect(gate.inputs.map(input => [input.port, input.node?.id, input.node?.blocking])).toEqual([['a', 'socket', false], ['b', 'inverse', true]]);
    // The NOT needs its input off: the alarm switch, on, is the one cause.
    expect(gate.inputs[1]!.node!.inputs[0]!.node).toMatchObject({ id: 'alarm', value: true, wanted: false, cause: true });
    expect(ids(causes(tree))).toEqual(['alarm']);
  });

  it('ne blâme rien quand la cible donne ce qui est attendu', () => {
    const tree = explain(room, reader({ door: true, gate: true, socket: true, inverse: true, alarm: false }), 'door')!;
    expect(tree.blocking).toBe(false);
    expect(causes(tree)).toEqual([]);
    // The values are still shown, without expectation.
    expect(tree.inputs[0]!.node).toMatchObject({ id: 'gate', value: true, blocking: false });
    expect(tree.inputs[0]!.node!.wanted).toBeUndefined();
  });

  it('demande l’une des entrées d’un OU, et toutes pour l’éteindre', () => {
    const either = {
      entities: [entity('lamp', { type: 'lamp' }), entity('any', { type: 'or' }), entity('a', { type: 'switch' }), entity('b', { type: 'switch' })],
      links: [link('any', 'lamp'), link('a', 'any', 'a'), link('b', 'any', 'b')],
    };
    const off = explain(either, reader({ lamp: false, any: false, a: false, b: false }), 'lamp')!;
    expect(off.inputs[0]!.node!.need).toBe('any');
    expect(ids(causes(off))).toEqual(['a', 'b']);
    const on = explain(either, reader({ lamp: true, any: true, a: true, b: false }), 'lamp', false)!;
    expect(on.inputs[0]!.node!.need).toBe('all');
    expect(ids(causes(on))).toEqual(['a']);
  });

  it('remonte les nombres jusqu’à la commande d’un comparateur', () => {
    const coded = {
      entities: [
        entity('exit', { type: 'exit' }), entity('code', { type: 'compare' }), entity('ratio', { type: 'gear' }), entity('dial', { type: 'selector' }),
      ],
      links: [link('code', 'exit'), link('ratio', 'code'), link('dial', 'ratio')],
    };
    const tree = explain(coded, reader({ exit: false, code: false, ratio: 4, dial: 2 }), 'exit')!;
    expect(tree.inputs[0]!.node!.inputs[0]!.node).toMatchObject({ id: 'ratio', value: 4, wanted: 'change', blocking: true, cause: false });
    expect(ids(causes(tree))).toEqual(['dial']);
  });

  it('désigne la porte logique dont l’entrée attendue n’est pas reliée', () => {
    const open = { entities: room.entities, links: [link('gate', 'door'), link('socket', 'gate', 'a')] };
    const tree = explain(open, reader({ door: false, gate: false, socket: true }), 'door')!;
    expect(tree.inputs[0]!.node!.inputs).toEqual([expect.objectContaining({ port: 'a' }), { port: 'b', missing: true }]);
    expect(ids(causes(tree))).toEqual(['gate']);
  });

  it('suit la branche choisie d’un sélecteur et l’entrée utile d’une bascule', () => {
    const memory = {
      entities: [
        entity('lamp', { type: 'lamp' }), entity('pick', { type: 'boolean-select' }), entity('keep', { type: 'latch' }),
        entity('set', { type: 'switch' }), entity('reset', { type: 'switch' }), entity('other', { type: 'switch' }), entity('choice', { type: 'switch' }),
      ],
      links: [link('pick', 'lamp'), link('keep', 'pick', 'a'), link('other', 'pick', 'b'), link('choice', 'pick', 'select'), link('set', 'keep', 'set'), link('reset', 'keep', 'reset')],
    };
    const tree = explain(memory, reader({ lamp: false, pick: false, keep: false, set: false, reset: false, other: false, choice: false }), 'lamp')!;
    // Branch `a` is selected: the latch must be set; `other` and `reset` are not blamed.
    expect(ids(causes(tree))).toEqual(['set']);
  });

  it('s’arrête sur une boucle passant par une mémoire', () => {
    const loop = {
      entities: [entity('keep', { type: 'latch' }), entity('gate', { type: 'and' }), entity('button', { type: 'switch' })],
      links: [link('gate', 'keep', 'set'), link('keep', 'gate', 'a'), link('button', 'gate', 'b')],
    };
    const tree = explain(loop, reader({ keep: false, gate: false, button: false }), 'keep')!;
    const again = tree.inputs[0]!.node!.inputs[0]!.node!;
    expect(again).toMatchObject({ id: 'keep', repeated: true, inputs: [] });
    expect(ids(causes(tree))).toEqual(['button']);
  });

  it('joint au récepteur la fin des trajets laser qui le concernent', () => {
    const optics = { entities: [entity('door', { type: 'door' }), entity('cell', { type: 'receiver' })], links: [link('cell', 'door')] };
    const ends = [
      { source: 'laser', end: { reason: 'wrong-colour', entity: 'cell' } as const },
      { source: 'other', end: { reason: 'range' } as const },
    ];
    const tree = explain(optics, reader({ door: false, cell: false }), 'door', true, ends)!;
    expect(tree.inputs[0]!.node).toMatchObject({ id: 'cell', cause: true, ends: [ends[0]] });
  });

  it('renvoie undefined pour un objet sans mécanisme', () => {
    expect(explain(room, reader({}), 'wall')).toBeUndefined();
  });

  it('lit les valeurs du monde sans le modifier : une porte derrière une porte logique ET', () => {
    const demo = demoRoom();
    const world = new World(demo);
    const before = JSON.stringify(world.snapshot());
    const tree = explain(demo, id => world.signalValue(id), 'door', true, world.opticalResult.ends)!;
    expect(tree).toMatchObject({ id: 'door', blocking: true });
    expect(tree.inputs[0]!.node).toMatchObject({ id: 'power', type: 'and', need: 'all' });
    expect(ids(causes(tree)).sort()).toEqual(['socket', 'wall-switch']);
    expect(JSON.stringify(world.snapshot())).toBe(before);
  });

  it('écrit l’arbre en lignes lisibles, les causes marquées « à faire »', () => {
    const demo = demoRoom();
    const world = new World(demo);
    const tree = explain(demo, id => world.signalValue(id), 'door')!;
    const lines = whyLines(demo, tree);
    expect(lines.map(line => [line.depth, line.state, line.text])).toEqual([
      [0, 'blocking', 'Porte · Porte : inactif — attendu : actif'],
      [1, 'blocking', 'entrée ← Autorisation de la porte · Porte logique ET : inactif — attendu : actif (toutes les entrées signalées sont nécessaires)'],
      [2, 'cause', expect.stringMatching(/^entrée a ← .+ · Socle : inactif — attendu : actif ← à faire$/)],
      [2, 'cause', 'entrée b ← Interrupteur de la porte · Interrupteur : inactif — attendu : actif ← à faire'],
    ]);
    expect(whySummary(tree, causes(tree).length)).toBe('2 points bloquent, marqués « à faire ».');
  });

  it('dit pourquoi un détecteur de rayon reste éteint et ce qu’attend un comparateur', () => {
    const scene = {
      entities: [
        { ...entity('exit', { type: 'exit' }), label: 'Sortie' }, { ...entity('both', { type: 'and' }), label: 'Accord' },
        { ...entity('cell', { type: 'receiver' }), label: 'Cellule' }, { ...entity('code', { type: 'compare', mode: 'between', value: 2, max: 4 }), label: 'Code' },
        { ...entity('dial', { type: 'selector' }), label: 'Molette' }, { ...entity('laser', { type: 'projector' }), label: 'Laser' }, { ...entity('crate', {}), label: 'Caisse' },
      ],
      links: [link('both', 'exit'), link('cell', 'both', 'a'), link('code', 'both', 'b'), link('dial', 'code')],
    };
    const tree = explain(scene, reader({ exit: false, both: false, cell: false, code: false, dial: 1 }), 'exit', true,
      [{ source: 'laser', end: { reason: 'blocked', entity: 'crate' } }])!;
    const texts = whyLines(scene, tree).map(line => line.text);
    expect(texts).toContain('entrée b ← Code · Comparateur (attend de 2 à 4) : inactif — attendu : actif');
    expect(texts).toContain('entrée ← Molette · Sélecteur rotatif : cran 1 — une autre valeur est attendue ← à faire');
    expect(texts).toContain('entrée a ← Cellule · Détecteur de rayon : inactif — attendu : actif ← à faire');
    // A beam stopped on the way never reached the cell: its end is the lead.
    expect(texts).toContain('rayon de « Laser » arrêté par « Caisse »');
    const dark = explain(scene, reader({ exit: false, both: false, cell: false, code: true, dial: 3 }), 'exit')!;
    expect(whyLines(scene, dark).map(line => line.text)).toContain('aucun rayon ne l’atteint');
  });

  it('détaille un capteur de lumière éteint, lumière par lumière', () => {
    const scene = {
      entities: [
        { ...entity('door', { type: 'door' }), label: 'Porte' }, { ...entity('eye', { type: 'light-sensor' }), label: 'Capteur' },
        { ...entity('spot', { type: 'light' }), label: 'Spot' }, { ...entity('bulb', { type: 'light' }), label: 'Ampoule' },
      ],
      links: [link('eye', 'door')],
    };
    const tree = explain(scene, reader({ door: false, eye: false }), 'door')!;
    const lines = whyLines(scene, tree, () => [{ light: 'spot', reason: 'cone' }, { light: 'bulb', reason: 'off' }]);
    expect(lines.slice(1).map(line => [line.depth, line.state, line.text])).toEqual([
      [1, 'cause', 'entrée ← Capteur · Capteur de lumière : inactif — attendu : actif ← à faire'],
      [2, 'cause', 'lumière « Spot » : ne pointe pas vers lui'],
      [2, 'cause', 'lumière « Ampoule » : éteinte'],
    ]);
    // Lit sensors need no detail.
    const lit = explain(scene, reader({ door: true, eye: true }), 'door')!;
    expect(whyLines(scene, lit, () => { throw new Error('non demandé'); })).toHaveLength(2);
  });
  it('« au moins N » : dit combien d’entrées doivent encore changer, et ne compte pas « c » et « d » tant qu’elles sont libres', () => {
    const wide = {
      entities: [entity('lamp', { type: 'lamp' }), entity('two', { type: 'or', atLeast: 2 }), entity('p', { type: 'switch' }), entity('q', { type: 'switch' }), entity('r', { type: 'switch' }), entity('s', { type: 'switch' })],
      links: [link('two', 'lamp'), link('p', 'two', 'a'), link('q', 'two', 'b'), link('r', 'two', 'c')],
    };
    const off = explain(wide, reader({ lamp: false, two: false, p: false, q: false, r: false }), 'lamp')!.inputs[0]!.node!;
    // Three inputs count, none is on: two of the three must change.
    expect(off.inputs.map(input => input.port)).toEqual(['a', 'b', 'c']);
    expect(off.need).toBe(2);
    expect(whyLines(wide as unknown as Room, explain(wide, reader({ lamp: false, two: false, p: false, q: false, r: false }), 'lamp')!).map(line => line.text).join('\n')).toContain('(2 des entrées signalées suffisent)');
    const one = explain(wide, reader({ lamp: false, two: false, p: true, q: false, r: false }), 'lamp')!.inputs[0]!.node!;
    expect(one.need).toBe('any');
    // To turn it off while all three are on: two of them must drop.
    const on = explain(wide, reader({ lamp: true, two: true, p: true, q: true, r: true }), 'lamp', false)!.inputs[0]!.node!;
    expect(on.need).toBe(2);
  });
});

