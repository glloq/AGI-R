// ORCH-3 (docs/125) : couleur de l'onglet qui écrit un nœud et renvois ↗ vers les autres onglets.
import { describe, expect, it } from 'vitest';
import { nodeJumps, nodeTab, nodeVoices } from '../src/content/logic-links';
import { logicGraph } from '../src/content/logic-graph';
import { complexeRoom } from '../src/content/maps/complexe';
import { complexeValidesRoom } from './fixtures/maps/complexe-valides';
import type { LogicLine } from '../src/content/level-logic';

const line = (system: LogicLine['system'], open: LogicLine['open']): LogicLine => ({
  system, key: 'k', label: 'L', detail: '', objects: new Map(), memories: new Set(), messages: new Set(), open,
});

describe('renvois du graphe d’Orchestrer vers les onglets', () => {
  it('colore un nœud par l’onglet qui l’écrit', () => {
    expect(nodeTab({ system: 'object' })).toBe('construire');
    expect(nodeTab({ system: 'animation' })).toBe('animer');
    expect(nodeTab({ system: 'dialogue' })).toBe('zia');
    expect(nodeTab({ system: 'reaction' })).toBe('orchestrer');
  });

  it('une réaction renvoie vers Sons, ZIA et Animer selon ses actions, même imbriquées', () => {
    const room = {
      entities: [{ id: 'porte', label: 'Porte' }],
      reactions: [{ id: 'r', label: 'R', when: { on: 'start' }, do: [
        { do: 'if', if: { all: [] }, then: [{ do: 'sound', cue: 'success' }, { do: 'dialogue', dialogue: 'd1' }] },
        { do: 'motion', motion: 'm', entity: 'porte' },
      ] }],
    } as unknown as Parameters<typeof nodeJumps>[0];
    const jumps = nodeJumps(room, { system: 'reaction', line: line('reaction', { at: 'reaction', id: 'r' }) });
    expect(jumps.map(jump => jump.tab)).toEqual(['animer', 'zia', 'sons']);
    expect(jumps.find(jump => jump.tab === 'zia')?.dialogue).toBe('d1');
    // Un message n'emprunte pas les renvois de la réaction qui l'envoie.
    expect(nodeJumps(room, { system: 'message', line: { ...line('message', { at: 'reaction', id: 'r' }) } })).toEqual([]);
  });

  it('Complexe : chaque nœud a un onglet, les dialogues renvoient vers ZIA', () => {
    const room = complexeRoom();
    const graph = logicGraph(room);
    expect(graph.nodes.length).toBeGreaterThan(20);
    const withZia = graph.nodes.filter(node => node.system === 'reaction' && nodeJumps(room, node).some(jump => jump.tab === 'zia'));
    expect(withZia.length).toBeGreaterThan(0);
    for (const node of graph.nodes.filter(item => item.system === 'object')) expect(nodeJumps(room, node).some(jump => jump.tab === 'construire')).toBe(false);
  });

  it('Complexe : les nœuds disent quelles IA parlent (ORCH-5)', () => {
    const room = complexeValidesRoom();
    const graph = logicGraph(room);
    const voices = new Set(graph.nodes.flatMap(node => nodeVoices(room, node)));
    expect([...voices]).toEqual(expect.arrayContaining(['zia', 'gris', 'roux']));
    for (const node of graph.nodes.filter(item => item.system === 'object')) expect(nodeVoices(room, node)).toEqual([]);
  });

  it('Complexe : la sortie de boîte joue son animation, la réaction renvoie vers Animer', () => {
    const room = complexeValidesRoom();
    const graph = logicGraph(room);
    const animer = graph.nodes.filter(node => node.system === 'reaction' && nodeJumps(room, node).some(jump => jump.tab === 'animer' && jump.clip));
    expect(animer.length).toBeGreaterThan(0);
  });

  it('Complexe : « Quand… » a ses instants sans objet, dont le début du niveau et l’humeur d’une IA (ORCH-11)', () => {
    const room = complexeValidesRoom();
    const graph = logicGraph(room);
    const start = graph.nodes.find(node => node.id === 'event:level-starts');
    expect(start?.label).toBe('Début du niveau');
    expect(graph.edges.filter(edge => edge.from === 'event:level-starts').length).toBeGreaterThan(1);
    const moods = graph.nodes.filter(node => node.id.startsWith('event:mood:'));
    expect(moods.length).toBeGreaterThan(0);
    expect(nodeVoices(room, moods[0]!).length).toBe(1);
  });

  it('Complexe : hors des pièces, la logique se range par énigme (« ZIA », « IA ») (ORCH-12)', () => {
    const graph = logicGraph(complexeRoom());
    const topics = new Set(graph.nodes.map(node => node.topic).filter(Boolean));
    expect(topics.has('ZIA')).toBe(true);
    expect(topics.has('IA')).toBe(true);
    // Un instant qui ne lance que des réactions de ZIA va dans sa bande ; le début du niveau reste commun.
    expect(graph.nodes.find(node => node.id === 'event:stat:bumps')?.topic).toBe('ZIA');
    expect(graph.nodes.find(node => node.id === 'event:level-starts')?.topic).toBeUndefined();
    expect(graph.nodes.every(node => !(node.piece && node.topic))).toBe(true);
  });
});
