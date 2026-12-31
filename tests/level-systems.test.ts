// Les systèmes à la demande (docs/153) : un niveau ne charge que ce qu'il utilise, et il se joue alors
// exactement comme avec tout chargé, quelle que soit la combinaison.
import { readFileSync } from 'node:fs';
import { describe, expect, it, vi } from 'vitest';
import { Systems } from '../src/core/systems';
import { campaignRooms } from '../src/content/campaign';
import { complexeRoom } from '../src/content/maps/complexe';
import { roomSchema } from '../src/content/room-migrations';
import { createClosedRoom } from '../src/content/room-builder';
import { fromTemplate } from '../src/content/terminal-templates';
import { visuals } from '../src/rendering/visuals';
import { families, type FamilyId } from '../src/runtime/families';
import { World } from '../src/runtime/world';

type Part = { entities?: object[]; [key: string]: unknown };
const body = (id: string, mechanism: object, position = [0, 0.1, -1.5], size = [1, 0.2, 1]) => ({ id, label: id, position, size, color: '#445566', solid: true, mechanism });
const reaction = (id: string, steps: object[]) => ({ id, label: id, when: [{ on: 'level-starts' }], do: steps });

/** One piece of level per system; every combination is their union. */
const PARTS: Record<string, { part: Part; uses: FamilyId[] }> = {
  lift: { uses: ['machines'], part: { entities: [body('lift', { type: 'elevator', travel: 1, speed: 0.5, mode: 'cycle', dwell: 0.2 })] } },
  belt: { uses: ['machines'], part: { entities: [body('belt', { type: 'conveyor', axis: 'x', speed: 1 }, [2, 0.1, 0])] } },
  parts: { uses: ['parts', 'machines'], part: { entities: [
    body('line', { type: 'conveyor', axis: 'x', speed: 0.6 }, [0, 0.45, 2.5], [4, 0.1, 0.6]),
    { ...body('source', { type: 'part-source', shape: 'cone', colors: ['#ff0000'], count: 3, every: 0.5, size: 0.3 }, [-1.4, 2, 2.5], [0.7, 1, 0.7]), solid: false },
  ] } },
  watch: { uses: ['machines'], part: { entities: [body('watch', { type: 'security-camera' }, [-2, 2, -2], [0.2, 0.2, 0.2])] } },
  ai: { uses: ['animation', 'reactions', 'ai'], part: { reactions: [reaction('hello', [{ do: 'zia', say: 'hello' }, { do: 'zia', text: 'Ça va ?', mood: 'happy' }])] } },
  crate: { uses: ['blocks'], part: { entities: [body('crate', { type: 'push-block', weight: 10 }, [-1, 0.25, 1], [0.5, 0.5, 0.5])] } },
  photo: { uses: ['photo'], part: { settings: { capabilities: { camera: 'start', projector: 'start' } } } },
  laser: { uses: ['laser'], part: { settings: { capabilities: { laser: 'start' } } } },
  // Lot MAINS-1: a thing to take brings R-01's hands.
  thing: { uses: ['hands'], part: { entities: [{ id: 'thing', label: 'thing', position: [1, 0.04, 1], size: [0.08, 0.08, 0.08], color: '#445566', solid: false, grippable: true }] } },
};
const OFF = { settings: { capabilities: { camera: 'off', projector: 'off' } } };

function level(names: readonly string[]) {
  const shell = createClosedRoom('systemes', 'Systèmes', { width: 8, depth: 8, height: 3 });
  const parts = names.map(name => PARTS[name]!.part);
  return {
    ...shell, ...Object.assign({}, ...parts),
    settings: { capabilities: Object.assign({}, OFF.settings.capabilities, ...parts.map(part => (part.settings as { capabilities: object } | undefined)?.capabilities)) },
    entities: [...shell.entities, ...parts.flatMap(part => part.entities ?? [])],
    ...(parts.some(part => part.reactions) ? { reactions: parts.flatMap(part => part.reactions as object[] ?? []) } : {}),
  };
}

/** Plays a level a while, saves it, takes it up again and plays on: what the world is at each point. */
function play(WorldClass: typeof World, room: unknown, seconds: number) {
  const world = new WorldClass(structuredClone(room));
  const run = (played: World) => { for (let tick = 0; tick < seconds * 60; tick++) played.step(0, 0, 1 / 60); return played.snapshot(); };
  const saved = JSON.parse(JSON.stringify(run(world)));
  const again = WorldClass.restore(structuredClone(room), saved);
  expect(again, 'la sauvegarde se reprend').toBeDefined();
  return { saved, later: JSON.parse(JSON.stringify(run(again!))) };
}

/** The game's modules anew, with only what this level uses. */
async function lean(room: unknown) {
  vi.resetModules();
  const fresh = await import('../src/runtime/families');
  const { World: LeanWorld } = await import('../src/runtime/world');
  expect(fresh.families.ids.filter(id => fresh.familyLoaded(id))).toEqual([]);
  await fresh.families.load([room]);
  return { LeanWorld: LeanWorld as unknown as typeof World, loaded: fresh.families.ids.filter(id => fresh.familyLoaded(id)) };
}

async function samePlay(room: unknown, seconds: number) {
  const { LeanWorld, loaded } = await lean(room);
  expect(play(LeanWorld, room, seconds)).toEqual(play(World, room, seconds));
  return loaded;
}

describe('un niveau avec seulement ses systèmes se joue comme avec tous', () => {
  const names = Object.keys(PARTS);
  const combinations = [
    [], ...names.map(name => [name]),
    ...names.flatMap((a, i) => names.slice(i + 1).map(b => [a, b])),
    names,
  ];
  it.each(combinations.map(list => [list.join(' + ') || 'aucun', list] as const))('%s', async (_, list) => {
    const uses = new Set(list.flatMap(name => PARTS[name]!.uses));
    expect(await samePlay(level(list), 1.5)).toEqual(families.ids.filter(id => uses.has(id)));
  });

  it('les systèmes chargés agissent vraiment : ascenseur monté, tapis en marche, IA qui a parlé', async () => {
    const room = level(['lift', 'belt', 'ai']);
    const { saved } = play((await lean(room)).LeanWorld, room, 1.5);
    expect(saved).toMatchObject({ elevators: { lift: { offset: expect.closeTo(0.65, 1) } }, conveyors: { belt: { speed: 1 } }, zia: { seq: 2, mood: 'happy' } });
  });

  it('un terminal qui fait parler une IA, une réaction qui commande un ascenseur', async () => {
    const program = fromTemplate('password', 'programme', 'term');
    const first = program.dialogues[0]!;
    const spoken = { ...program, dialogues: [{ ...first, nodes: [...first.nodes, { id: 'parle', type: 'zia', say: 'hint' }] }, ...program.dialogues.slice(1)] };
    const room = level([]);
    const mixed = {
      ...room,
      entities: [...room.entities, body('lift', { type: 'elevator', travel: 1, speed: 0.5, mode: 'signal' }),
        body('term', { type: 'terminal', prompt: 'Code ?', answers: ['1234'] }, [0, 0.6, 2.5], [0.6, 1.2, 0.4])],
      terminals: [spoken],
      reactions: [reaction('monte', [{ do: 'set', entity: 'lift', input: 'in', value: true }])],
    };
    expect(await samePlay(mixed, 1.5)).toEqual(['terminals', 'animation', 'reactions', 'machines', 'ai']);
  });

  it('les vrais niveaux : N1, Complexe et la campagne', async () => {
    const n1 = JSON.parse(readFileSync('tests/fixtures/jeu-n1/levels/niveau-n1.json', 'utf8'));
    for (const room of [n1, complexeRoom(), ...campaignRooms]) await samePlay(room, 0.5);
  }, 60_000);
});

it('un niveau validé demande les mêmes systèmes que son document', () => {
  for (const room of [complexeRoom(), ...campaignRooms, level(Object.keys(PARTS))]) {
    const parsed = roomSchema.parse(structuredClone(room));
    expect(families.usedBy(parsed)).toEqual(families.usedBy(room));
    expect(visuals.usedBy(parsed)).toEqual(visuals.usedBy(room));
  }
});

it('chaque système nommé par une salle se charge, et tous ensemble', async () => {
  await visuals.loadAll();
  for (const id of visuals.ids) expect(visuals.get(id), id).toBeTypeOf('object');
});

describe('le registre', () => {
  const rows = (load: () => Promise<number>) => new Systems<{ one: number }>({ one: { label: 'essai', load, needs: ({ text }) => text.includes('one') } });

  it('refuse un niveau qui utilise un système absent, laisse les autres', () => {
    const systems = rows(async () => 1);
    expect(() => systems.of('one', { a: 'one' })).toThrow('Mécanisme non chargé : essai');
    expect(systems.of('one', { a: 'two' })).toBeUndefined();
    expect(systems.usedBy(null)).toEqual([]);
  });

  it('charge une seule fois, et réessaie après un échec', async () => {
    const load = vi.fn<() => Promise<number>>().mockRejectedValueOnce(new Error('réseau')).mockResolvedValue(1);
    const systems = rows(load);
    await expect(systems.load([{ a: 'one' }])).rejects.toThrow('réseau');
    await Promise.all([systems.load([{ a: 'one' }]), systems.load([{ b: 'one' }]), systems.loadOne('one')]);
    expect(load).toHaveBeenCalledTimes(2);
    expect(systems.get('one')).toBe(1);
  });

  it('ouvre le niveau sans un décor facultatif qui ne se télécharge pas', async () => {
    const load = async () => { throw new Error('réseau'); };
    const systems = new Systems<{ one: number }>({ one: { label: 'essai', optional: true, load, needs: () => true } });
    await expect(systems.load([{}])).resolves.toBeUndefined();
    await expect(systems.loadAll()).resolves.toBeUndefined();
    expect(systems.loaded('one')).toBeUndefined();
  });
});

it('ce que la vue dessine à la demande suit le niveau : animations avec leur moteur, repères au sol avec les trous, reprises et fins (OPTIM-11)', () => {
  const zone = (mechanism: object) => ({ entities: [{ ...body('repere', mechanism), solid: false }] });
  for (const mechanism of [{ type: 'zone', pit: true }, { type: 'zone', checkpoint: true }, { type: 'exit', mark: true }]) expect(visuals.usedBy(zone(mechanism))).toContain('marks');
  expect(visuals.usedBy(level([]))).toEqual(expect.not.arrayContaining(['marks', 'animated']));
  for (const room of [level(['ai']), level(['lift']), complexeRoom(), ...campaignRooms]) {
    expect(visuals.usedBy(room).includes('animated')).toBe(families.usedBy(room).includes('animation'));
    if (new World(structuredClone(room)).animation) expect(visuals.usedBy(room)).toContain('animated');
  }
});
