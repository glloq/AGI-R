import { describe, expect, it } from 'vitest';
import { usineRoom } from '../src/content/maps/usine';
import { productionLines } from '../src/content/production-line';
import { lineSheet, sheetGraph } from '../src/content/logic-sheet';
import { levelLogic } from '../src/content/level-logic';
import { roomSchema } from '../src/content/room-migrations';

const usine = roomSchema.parse(usineRoom());
const [line, ...others] = productionLines(usine);
const logic = levelLogic(usine).sections.flatMap(section => section.lines);
const steps = line!.sections.flatMap(section => section.steps);
const titled = (part: string) => steps.find(step => `${step.title} ${step.label}`.includes(part))!;

describe('the production line of a level (LOGIQUE-1)', () => {
  it('reads one line, without a warning, in the order the parts meet its machines', () => {
    expect(others).toEqual([]);
    expect(line!.warnings).toEqual([]);
    const next = (id: string) => line!.links.find(link => link.kind === 'parts' && link.from === id)?.to;
    const seen: string[] = [];
    for (let at: string | undefined = steps.find(step => step.kind === 'source')!.id; at && !seen.includes(at); at = next(at)) seen.push(at);
    expect(seen.map(id => steps.find(step => step.id === id)!.kind)).toEqual(['source', 'merge', ...Array.from({ length: 6 }, () => 'station'), 'arm', 'place', 'arm', 'vehicle', 'exit']);
  });
  it('says what the start switches, and gathers what is alike', () => {
    const [arrivals, whole] = steps.filter(step => step.kind === 'run').map(step => step.lines.join(' '));
    expect(arrivals).toMatch(/5 arrivées en marche/);
    expect(whole).toMatch(/20 tapis, 6 machines, 2 bras/);
    // The buttons behind the logic are said too.
    for (const said of ['Marche de la ligne', 'Arrêt d’urgence', 'Arrivées ouvertes']) expect(arrivals).toContain(said);
    expect(whole).not.toContain('Arrivées ouvertes');
    expect(steps.filter(step => step.kind === 'source')).toHaveLength(1);
    expect(steps.find(step => step.kind === 'source')!.members).toHaveLength(5);
  });
  it('covers every machine of the level: nothing hidden', () => {
    for (const entity of usine.entities) if (entity.mechanism?.type.startsWith('part-')) expect(line!.entities.has(entity.id), entity.label).toBe(true);
  });
  it('follows the empty pallets and the doors too', () => {
    expect(line!.links.some(link => link.kind === 'pallets')).toBe(true);
    expect(steps.filter(step => step.kind === 'door').length).toBeGreaterThan(0);
    const ids = new Set(steps.map(step => step.id));
    for (const link of line!.links) expect([ids.has(link.from), ids.has(link.to)]).toEqual([true, true]);
  });
  it('warns about an arm that puts its parts nowhere', () => {
    const arm = usine.entities.find(entity => entity.mechanism?.type === 'part-arm')!;
    const broken = { ...usine, entities: usine.entities.map(entity => entity === arm ? { ...entity, mechanism: { ...entity.mechanism, onto: [] } as typeof arm.mechanism } : entity) };
    expect(productionLines(broken).flatMap(item => item.warnings).map(item => item.entity)).toContain(arm.id);
  });
  it('has no line in a level without machines', () => expect(productionLines({ ...usine, entities: [], links: [] })).toEqual([]));
});

describe('the sheets of « Orchestrer »', () => {
  it('draws the line as nodes that do not overlap', () => {
    const graph = lineSheet(line!);
    expect(graph.nodes).toHaveLength(steps.length);
    expect(new Set(graph.nodes.map(node => `${node.row},${node.column}`)).size).toBe(steps.length);
    // What a wire cannot show without crossing the sheet is a named reference: nothing is lost.
    const named = graph.nodes.flatMap(node => node.refs?.filter(ref => ref.dir === 'out') ?? []);
    expect(graph.edges.length + named.length).toBe(line!.links.length);
    expect(graph.nodes.map(node => node.entity)).toContain(titled('Four').id);
  });
  it('gathers the links that share one source in one chain', () => {
    const lines = logic.filter(item => item.system !== 'builtin');
    const graph = sheetGraph(usine, lines, lines);
    expect(graph.nodes.some(node => (node.members?.length ?? 0) >= 25)).toBe(true);
    expect(graph.nodes.filter(node => node.kind === 'while').length).toBeLessThan(40);
  });
  it('ties an arm to what it unloads and loads in « Tout le niveau »', () => {
    const arm = usine.entities.find(entity => entity.mechanism?.type === 'part-arm' && entity.mechanism.from)!;
    if (arm.mechanism?.type !== 'part-arm') throw new Error('no arm');
    const load = arm.mechanism.onto[0]!;
    const objects = logic.find(item => item.system === 'builtin' && item.objects.get(load)?.has('commands') && item.objects.has(arm.id))!.objects;
    expect(objects.get(load)).toContain('commands');
    expect(objects.get(arm.mechanism.from![0]!)).toContain('listens');
  });
});
