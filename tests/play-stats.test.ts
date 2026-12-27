import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { loadStudioDecor } from '../src/apps/studio-decor';
import { openPlayerHistory } from '../src/apps/player-history-store';
import { complexeRoom } from '../src/content/maps/complexe';
import { parseHistory } from '../src/content/player-history';
import { betterStat, DEFAULT_SHOWN_STATS, recordedStats, shownStats, statIds, statText } from '../src/content/play-stats';
import { stepText, termText, triggerText } from '../src/content/reaction-words';
import { roomDocumentSchema } from '../src/content/room';
import { PlayStats, type StatsSource } from '../src/runtime/play-stats';
import { World } from '../src/runtime/world';
import { consoleRoom } from './fixtures/scenes/console-lab';

beforeAll(loadStudioDecor);
afterEach(() => vi.unstubAllGlobals());

const source = (patch: Partial<StatsSource>): StatsSource => ({
  player: [0, 0, 0], time: 0, fall: 0, battery: 1, boosting: false, holding: false, objectives: 0, room: undefined, ziaMessages: 0, ...patch,
});

describe('statistiques de la partie (lot Z-12)', () => {
  it('compte la distance (sans les téléportations), les chutes selon la hauteur, la batterie, les pièces', () => {
    const stats = new PlayStats(new Set(statIds));
    stats.observe(source({ room: 'a' }));
    stats.observe(source({ player: [0.5, 0, 0], room: 'a' }));
    stats.observe(source({ player: [9, 0, 0], room: 'b' }));
    expect(stats.value('distance')).toBeCloseTo(0.5);
    expect(stats.value('rooms')).toBe(2);
    // A flight from 3 m: one drop, one high drop, the highest 3 m.
    stats.observe(source({ player: [9, 3, 0], fall: 1 }));
    stats.observe(source({ player: [9, 1, 0], fall: -5 }));
    stats.observe(source({ player: [9, 0, 0] }));
    stats.observe(source({ player: [9, 0.6, 0], fall: 1 }));
    stats.observe(source({ player: [9, 0, 0] }));
    expect(stats.value('drops')).toBe(2);
    expect(stats.value('high-drops')).toBe(1);
    expect(stats.value('drop-max')).toBeCloseTo(3);
    stats.observe(source({ player: [9, 0, 0], battery: 0.8 }));
    stats.observe(source({ player: [9, 0, 0], battery: 0.9 }));
    stats.observe(source({ player: [9, 0, 0], battery: 0.95, boosting: true, holding: true }));
    expect(stats.value('battery-used')).toBeCloseTo(20);
    expect(stats.value('charges')).toBe(1);
    expect(stats.value('lamp-boosts')).toBe(1);
    expect(stats.value('pickups')).toBe(1);
  });

  it('ne compte que les statistiques enregistrées, et se rejoue à l’identique depuis une sauvegarde', () => {
    const only = new PlayStats(new Set(['jumps'] as const));
    only.add('bumps');
    only.add('jumps', 2);
    expect(only.state.values).toEqual({ jumps: 2 });
    const a = new PlayStats(new Set(statIds));
    a.observe(source({ player: [0, 2, 0], fall: 1 }));
    const b = new PlayStats(new Set(statIds));
    b.restore(a.snapshot());
    for (const stats of [a, b]) stats.observe(source({ player: [0.3, 0, 0] }));
    expect(b.state).toEqual(a.state);
  });

  it('dans le monde : sauts, temps, distance, sauvegarde ; la logique les lit', () => {
    const world = new World(consoleRoom());
    expect(world.apply({ type: 'jump' })).toBe(true);
    for (let t = 0; t < 60; t++) world.step(0, -1, 1 / 30);
    expect(world.stats.value('jumps')).toBe(1);
    expect(world.stats.value('time')).toBeGreaterThan(1.9);
    expect(world.stats.value('distance')).toBeGreaterThan(0.5);
    expect(world.snapshot().stats?.values.jumps).toBe(1);
    const room = complexeRoom();
    expect(termText(room, { stat: 'bumps', compare: 'at-least', value: 5 })).toContain('Chocs');
    expect(room.reactions?.some(reaction => reaction.id === 'zia-chocs')).toBe(true);
    expect(stepText(room, { do: 'zia', say: 'yes' })).toBeTruthy();
  });

  it('Complexe : ZIA se moque après cinq chocs', () => {
    const world = new World(complexeRoom());
    world.stats.add('bumps', 5);
    for (let t = 0; t < 90; t++) world.step(0, 0, 1 / 30);
    expect(world.zia.state.posts.some(post => post.text?.includes('Cinq chocs'))).toBe(true);
  });

  it('déclencheur « statistique atteint » : dès le passage du seuil, sans horloge (docs/97)', () => {
    const room = complexeRoom();
    const chocs = room.reactions!.find(reaction => reaction.id === 'zia-chocs')!;
    expect(chocs.when).toEqual([{ on: 'stat-reaches', stat: 'bumps', compare: 'at-least', value: 5 }]);
    expect(triggerText(room, chocs.when[0]!)).toBe('le compteur « Chocs contre un mur ou un objet » vaut au moins 5');
    const world = new World(room);
    world.stats.add('bumps', 4);
    for (let t = 0; t < 3; t++) world.step(0, 0, 1 / 30);
    expect(world.zia.state.posts.some(post => post.text?.includes('Cinq chocs'))).toBe(false);
    world.stats.add('bumps', 1);
    world.step(0, 0, 1 / 30);
    world.step(0, 0, 1 / 30);
    expect(world.zia.state.posts.some(post => post.text?.includes('Cinq chocs'))).toBe(true);
  });

  it('réglages de l’auteur : enregistrées et affichées, sans champ quand tout est par défaut', () => {
    expect(recordedStats(undefined)).toEqual(statIds);
    expect(shownStats(undefined)).toEqual(DEFAULT_SHOWN_STATS);
    expect(shownStats({ record: ['jumps', 'time'], show: ['jumps', 'bumps'] })).toEqual(['jumps']);
    const room = complexeRoom();
    expect(roomDocumentSchema.safeParse({ ...room, stats: { show: ['inconnue'] } }).success).toBe(false);
    expect(statText('time', 75)).toBe('1 min 15 s');
    expect(betterStat('time', 80, 75)).toBe(75);
    expect(betterStat('time', 70, 75)).toBe(70);
  });

  it('historique : totaux de toutes les parties, records des parties réussies', () => {
    const store = new Map<string, string>();
    vi.stubGlobal('localStorage', { getItem: (key: string) => store.get(key) ?? null, setItem: (key: string, value: string) => { store.set(key, value); } });
    const room = complexeRoom();
    const key = `agi-r.player-history.${room.id}`;
    const first = new World(room);
    const one = openPlayerHistory(room.id, first)!;
    first.stats.add('jumps', 3);
    first.stats.state.values.time = 100;
    one.end('won');
    const second = new World(room);
    const two = openPlayerHistory(room.id, second)!;
    second.stats.add('jumps', 2);
    second.stats.state.values.time = 80;
    one.end('won');
    two.end('won');
    const saved = parseHistory(store.get(key));
    expect(saved.totals.jumps).toBe(5);
    expect(saved.records.time).toBe(80);
    expect(two.previousRecords().time).toBe(100);
  });
});
