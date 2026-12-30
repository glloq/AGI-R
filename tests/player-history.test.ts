import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { loadStudioDecor } from '../src/apps/studio-decor';
import { complexeRoom } from '../src/content/maps/complexe';
import { freshHistory, parseHistory, startPlay } from '../src/content/player-history';
import { roomDocumentSchema } from '../src/content/room';
import { stepText, termText } from '../src/content/reaction-words';
import { World } from '../src/runtime/world';
import { openPlayerHistory } from '../src/apps/player-history-store';

beforeAll(loadStudioDecor);
afterEach(() => vi.unstubAllGlobals());

const settle = (world: World, seconds: number) => { for (let t = 0; t < seconds * 30; t++) world.step(0, 0, 1 / 30); };
const firstWords = (world: World) => world.zia.state.posts[0]?.text;

describe('mémoire du joueur entre les parties (lot Z-11)', () => {
  it('se lit sans erreur, compte la partie, garde la fin et les chutes de la précédente', () => {
    expect(parseHistory('pas du json')).toEqual(freshHistory());
    expect(parseHistory('{"plays":-3}')).toEqual(freshHistory());
    const { read, stored } = startPlay({ ...freshHistory(), plays: 2, ending: 'battery', lastFalls: 3 });
    expect(read).toMatchObject({ plays: 3, ending: 'battery', lastFalls: 3 });
    expect(stored).toMatchObject({ plays: 3, ending: 'quit', lastFalls: 0 });
  });

  it('Complexe : ZIA accueille selon la partie précédente (batterie vide, chute, réussite)', () => {
    const play = (history: Parameters<World['useHistory']>[0]) => {
      const world = new World(complexeRoom());
      world.useHistory(history);
      settle(world, 3.5);
      return world;
    };
    expect(firstWords(play({ ...freshHistory(), plays: 1 }))?.length).toBeGreaterThan(3);
    expect(firstWords(play({ ...freshHistory(), plays: 2, ending: 'battery' }))).toContain('Batterie vide');
    expect(firstWords(play({ ...freshHistory(), plays: 2, ending: 'restart', lastFalls: 2 }))).toContain('tombé dans un trou');
    const back = play({ ...freshHistory(), plays: 4, ending: 'won', mood: 'sulky' });
    settle(back, 3);
    expect(back.zia.state.posts.some(post => post.text?.includes('déjà réussi'))).toBe(true);
  });

  it('une mémoire « gardée entre les parties » revient, et l’humeur de ZIA aussi', () => {
    const world = new World(complexeRoom());
    world.useHistory({ ...freshHistory(), plays: 3, mood: 'sleepy', kept: { 'zia-oui-dits': 4, inconnue: 2 } });
    expect(world.zia.state.mood).toBe('sleepy');
    expect(world.keptMemories()).toEqual({ 'zia-oui-dits': 4 });
    const room = complexeRoom();
    expect(termText(room, { played: 'falls', compare: 'at-least', value: 2 })).toContain('chutes dans un trou');
    expect(termText(room, { lastEnding: 'battery', is: true })).toContain('batterie vide');
    expect(stepText(room, { do: 'zia', say: 'yes' })).toContain('dire oui');
    expect(roomDocumentSchema.safeParse({ ...room, memories: [...(room.memories ?? []), { id: 'm', label: 'M', kind: 'flag', initial: false, keep: true }] }).success).toBe(true);
  });

  it('sur la machine du joueur : une partie comptée à l’ouverture, sa fin écrite une fois', () => {
    const store = new Map<string, string>();
    vi.stubGlobal('localStorage', { getItem: (key: string) => store.get(key) ?? null, setItem: (key: string, value: string) => { store.set(key, value); } });
    const room = complexeRoom();
    const first = new World(room);
    const one = openPlayerHistory(room.id, first)!;
    first.falls = 2;
    one.update();
    one.end('battery');
    one.end('restart');
    const saved = parseHistory(store.get(`agi-r.player-history.${room.id}`));
    expect(saved).toMatchObject({ plays: 1, battery: 1, restarts: 0, falls: 2, lastFalls: 2, ending: 'battery' });
    const second = new World(room);
    openPlayerHistory(room.id, second);
    expect(second.history?.history).toMatchObject({ plays: 2, ending: 'battery', lastFalls: 2 });
    expect(parseHistory(store.get(`agi-r.player-history.${room.id}`))).toMatchObject({ plays: 2, ending: 'quit', lastFalls: 0 });
  });

  it('une seule victoire quand la sortie s’ouvre puis que R-01 la prend, aux valeurs de l’écran de fin ; aucun choc est un record de 0', () => {
    const store = new Map<string, string>();
    vi.stubGlobal('localStorage', { getItem: (key: string) => store.get(key) ?? null, setItem: (key: string, value: string) => { store.set(key, value); } });
    const room = complexeRoom();
    const world = new World(room);
    const play = openPlayerHistory(room.id, world)!;
    world.stats.state.values = { time: 60, distance: 10 };
    play.end('won');
    world.stats.state.values = { time: 75, distance: 14 };
    play.end('won');
    expect(play.history()).toMatchObject({ wins: 1, ending: 'won', records: { time: 75, bumps: 0 }, totals: { distance: 14 } });
    play.end('restart');
    expect(play.history()).toMatchObject({ restarts: 0, ending: 'won' });
    // The record of before stays when this play is slower.
    const again = new World(room);
    const next = openPlayerHistory(room.id, again)!;
    again.stats.state.values = { time: 90, bumps: 3 };
    next.end('won');
    expect(next.history()).toMatchObject({ wins: 2, records: { time: 75, bumps: 0 } });
  });

  it('stockage refusé (jeu dans la page d’un autre site) : un redémarrage reste connu jusqu’à la fermeture de la page', () => {
    const refuse = () => { throw new DOMException('refusé', 'SecurityError'); };
    vi.stubGlobal('localStorage', { getItem: refuse, setItem: refuse });
    const room = { ...complexeRoom(), id: 'stockage-refuse' };
    openPlayerHistory(room.id, new World(room))!.end('restart');
    expect(openPlayerHistory(room.id, new World(room))!.history()).toMatchObject({ plays: 2, restarts: 1 });
  });

  it('SOUVENIR-1 : une humeur retrouvée au niveau suivant sous le même nom, et rien d’écrit sans cela', () => {
    const store = new Map<string, string>();
    vi.stubGlobal('localStorage', { getItem: (key: string) => store.get(key) ?? null, setItem: (key: string, value: string) => { store.set(key, value); } });
    const level = (id: string, values: string[], carry?: string) => ({
      ...complexeRoom(), id,
      memories: [...(complexeRoom().memories ?? []), { id: 'humeur', label: 'Humeur', kind: 'steps' as const, values, ...(carry ? { carry } : {}) }],
    });
    const plain = new World(level('sans', ['Neutre', 'Méfiant']));
    openPlayerHistory('sans', plain).update();
    expect(plain.carriedMemories()).toBeUndefined();
    expect(store.has('agi-r.carried')).toBe(false);
    store.set('agi-r.carried', '{"Autre":3}');
    const first = new World(level('un', ['Neutre', 'Méfiant', 'Ami'], 'Rex'));
    const play = openPlayerHistory('un', first);
    first.reactions!.writeMemory('humeur', 'Ami', 'set');
    play.end('won');
    expect(JSON.parse(store.get('agi-r.carried')!)).toEqual({ Autre: 3, Rex: 'Ami' });
    // The next level lists its moods in another order.
    const second = new World(level('deux', ['Ami', 'Méfiant', 'Neutre'], 'Rex'));
    openPlayerHistory('deux', second);
    expect(second.carriedMemories()).toEqual({ Rex: 'Ami' });
    // A mood this level does not have, or something unreadable: it starts as the author wrote it.
    const third = new World(level('trois', ['Calme', 'Vexé'], 'Rex'));
    openPlayerHistory('trois', third);
    expect(third.carriedMemories()).toEqual({ Rex: 'Calme' });
    store.set('agi-r.carried', 'illisible');
    openPlayerHistory('deux', new World(level('deux', ['Ami', 'Neutre'], 'Rex'))).update();
    expect(JSON.parse(store.get('agi-r.carried')!)).toEqual({ Rex: 'Ami' });
  });
});
