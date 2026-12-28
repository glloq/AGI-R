import type { Prefab } from './prefabs';
import type { Entity } from './room';

/*
 * Lot GROUPE-1 (greg, 2026-12-27): the cabinet of a transformer room and its diesel set. The front of
 * the cabinet is its own wiring diagram: the mains (dead) and the set both come down to one bar, three
 * feeders leave it. The order follows from the diagram and its three rules, never written as a list:
 * cut the mains, start the set, wait for the green light, couple it, then close the feeders. Any
 * other order trips it, and one starts again.
 *
 * Against a wall along x at local z = 0, front +z. Its signals to link: `on` (all three feeders on),
 * `feeder-1` to `feeder-3` (a zone each), `voltage`, `fault`. Nothing hidden from the author: the
 * checks are logic blocks shown in the editor (backstage), listed in « Orchestrer ».
 */

const part = (entity: Record<string, unknown>) => entity as unknown as Entity;
/** Seconds the set takes to give a steady voltage, and that a trip lasts. */
export const DIESEL_WARM = 5, DIESEL_TRIP = 1.5;
/** The zones its feeders serve, from left to right. */
export const FEEDERS = ['ZONE 1', 'ZONE 2', 'ZONE 3'] as const;

const FRONT = 0.36, BAR = 0.68, KEYS = 0.48, MAINS = -0.78, SET = -0.36, FEEDER_X = [0.12, 0.46, 0.8] as const;
const AMBER = '#ffa53a', GREEN = '#45e07a', RED = '#ff4a3d';

const text = (id: string, label: string, [x, y, z]: readonly [number, number, number], [w, h]: readonly [number, number], value: string, more: Record<string, unknown> = {}, color = '#f2efe6') =>
  part({ id, label, position: [x, y, z], size: [w, h, 0.004], color, solid: false,
    mechanism: { type: 'decal', facing: '+z', content: 'text', text: value, textStyle: { font: 'condensed', bold: true, align: 'center' }, clue: false, reveal: 'always', frame: 'none', ...more } });
const name = (id: string, x: number, y: number, value: string, width = 0.3) => text(id, `Nom · ${value}`, [x, y, FRONT + 0.004], [width, 0.055], value);
const lamp = (id: string, label: string, x: number, y: number, color: string) =>
  part({ id, label, position: [x, y, FRONT + 0.02], size: [0.07, 0.07, 0.04], color, solid: false, model: 'panel-lamp', mechanism: { type: 'lamp' } });
const press = (id: string, label: string, x: number, y: number, color: string, model = 'button-round') =>
  part({ id, label, position: [x, y, FRONT + 0.03], size: [0.12, 0.12, 0.06], color, solid: false, model, mechanism: { type: 'timed-button', seconds: 0.4 } });
const logic = (id: string, label: string, mechanism: Record<string, unknown>, k: number) =>
  part({ id, label, position: [-0.9 + (k % 10) * 0.2, 0.01, 0.6 + Math.floor(k / 10) * 0.12], size: [0.05, 0.02, 0.05], color: '#444444', solid: false, mechanism, backstage: true });

/** The lines of the diagram, one object per colour: boxes [x, y, width, height] on the front. */
function lines(id: string, label: string, color: string, all: readonly (readonly [number, number, number, number])[]): Entity {
  const low = [Math.min(...all.map(([x, , w]) => x - w / 2)), Math.min(...all.map(([, y, , h]) => y - h / 2))] as const;
  const size = [Math.max(...all.map(([x, , w]) => x + w / 2)) - low[0], Math.max(...all.map(([, y, , h]) => y + h / 2)) - low[1]] as const;
  const share = (value: number) => Math.min(1, Math.max(0, value));
  return part({ id, label, position: [low[0] + size[0] / 2, low[1] + size[1] / 2, FRONT + 0.004], size: [size[0], size[1], 0.008], color, solid: true,
    surface: { material: 'painted', tint: color }, mesh: { robot: false, camera: false, optics: false },
    colliders: all.map(([x, y, w, h]) => ({ min: [share((x - w / 2 - low[0]) / size[0]), share((y - h / 2 - low[1]) / size[1]), 0], max: [share((x + w / 2 - low[0]) / size[0]), share((y + h / 2 - low[1]) / size[1]), 1] })) });
}
const LINE = 0.022, SOURCE = 0.29;
const drop = (x: number, to = SOURCE): readonly [number, number, number, number] => [x, (BAR + to) / 2, LINE, BAR - to];

/** The cabinet; `feeders`: what is painted over each of the three. */
export const dieselCabinet = (feeders: readonly [string, string, string] = [...FEEDERS]): Prefab => ({
  label: 'Armoire de secours et groupe diesel',
  entities: [
    part({ id: 'body', label: 'Armoire de secours', position: [0, 0.66, 0.18], size: [2, 1.32, 0.35], color: '#7e8a90', solid: true, surface: { material: 'plaster', tint: '#8b979d' } }),
    part({ id: 'plinth', label: 'Socle de l’armoire', position: [0, 0.06, 0.19], size: [2.06, 0.12, 0.39], color: '#2b3034', solid: true }),
    part({ id: 'cap', label: 'Toit de l’armoire', position: [0, 1.34, 0.19], size: [2.06, 0.05, 0.4], color: '#2b3034', solid: true }),
    text('title', 'Titre de l’armoire', [-0.2, 1.24, FRONT + 0.004], [1.2, 0.08], 'NORMAL / SECOURS'),
    // The rules of the diagram: enough to find the order.
    text('rules', 'Règles du schéma de secours', [0, 0.97, FRONT + 0.004], [1.7, 0.4],
      'Jamais deux sources sur la barre.\nPas de couplage sans tension verte.\nPas de départ sur une barre morte.\nUne erreur, et tout disjoncte.', { textStyle: { font: 'condensed', bold: true, align: 'center', background: '#1d3a52' } }),
    // The two sources and the feeders hang from the bar, every button within reach of R-01.
    lines('line-mains', 'Schéma : ligne du réseau', '#c0453a', [drop(MAINS)]),
    lines('line-set', 'Schéma : ligne du groupe', '#e0b13a', [drop(SET)]),
    lines('line-bar', 'Schéma : barre et départs', '#e9edf0', [[0.01, BAR, 1.602, 0.034], ...FEEDER_X.map(x => drop(x, 0.36))]),
    name('bar-name', -0.57, BAR + 0.05, 'BARRE', 0.2),
    lamp('bar-lamp', 'Voyant · barre alimentée', -0.12, BAR, GREEN),
    name('mains-name', MAINS, 0.19, 'RÉSEAU'),
    lamp('mains-lamp', 'Voyant · réseau en panne', MAINS, 0.29, RED),
    name('mains-key-name', MAINS + 0.14, KEYS, 'Q1', 0.1),
    part({ id: 'mains', label: 'Q1 · arrivée du réseau', position: [MAINS, KEYS, FRONT + 0.035], size: [0.12, 0.16, 0.07], color: '#c0392b', solid: false, model: 'toggle-switch', mechanism: { type: 'switch', initial: true } }),
    name('set-name', SET, 0.19, 'GROUPE DIESEL', 0.42),
    press('start', 'Démarrage du groupe diesel', SET, 0.29, '#35a85c'),
    lamp('warm', 'Voyant · le groupe chauffe', SET - 0.13, 0.29, AMBER),
    lamp('ready', 'Voyant · tension stable', SET + 0.13, 0.29, GREEN),
    name('ready-name', SET + 0.16, 0.36, 'TENSION', 0.18),
    name('couple-name', SET + 0.14, KEYS, 'Q2', 0.1),
    press('couple', 'Q2 · couplage du secours', SET, KEYS, '#e0b13a'),
    ...FEEDER_X.flatMap((x, k) => [
      name(`feeder-${k + 1}-name`, x, 0.24, feeders[k]!, 0.32),
      lamp(`feeder-${k + 1}-lamp`, `Voyant · départ ${feeders[k]!.toLowerCase()}`, x, 0.34, GREEN),
      press(`feeder-${k + 1}-key`, `Départ ${feeders[k]!.toLowerCase()}`, x, KEYS, '#3a8fd8', 'button-square'),
    ]),
    lamp('fault-lamp', 'Voyant · défaut', 0.86, 1.24, RED),
    name('fault-name', 0.68, 1.24, 'DÉFAUT', 0.22),
    // The diesel set: engine, tank below, exhaust through the roof, smoke while it runs.
    part({ id: 'base', label: 'Réservoir du groupe', position: [2.05, 0.1, 0.55], size: [1.6, 0.2, 0.8], color: '#24292c', solid: true, surface: { material: 'plaster', tint: '#3a4146' } }),
    part({ id: 'engine', label: 'Groupe diesel', position: [2.05, 0.6, 0.55], size: [1.4, 0.8, 0.66], color: '#c98a1e', solid: true, model: 'generator' }),
    part({ id: 'exhaust', label: 'Échappement du groupe', position: [1.62, 1.6, 0.36], size: [0.14, 1.2, 0.14], color: '#6b7378', solid: true, model: 'pipe-vertical',
      particles: [{ kind: 'smoke', at: [0, 0.5, 0], amount: 14, size: 0.2, speed: 0.5, life: 2.4, spread: 0.25, when: 'signal', on: 'running' }] }),
    part({ id: 'engine-lamp', label: 'Voyant · groupe en marche', position: [2.55, 1.04, 0.72], size: [0.1, 0.08, 0.1], color: GREEN, solid: false, mechanism: { type: 'lamp' } }),
    // The checks.
    logic('mains-off', 'Réseau coupé', { type: 'not' }, 0),
    logic('start-ok', 'Démarrage, réseau coupé', { type: 'and' }, 1),
    logic('running', 'Groupe en marche', { type: 'latch', initial: false }, 2),
    logic('voltage', 'Tension stable', { type: 'signal-timer', seconds: DIESEL_WARM, mode: 'hold' }, 3),
    logic('voltage-no', 'Pas de tension', { type: 'not' }, 4),
    logic('warming', 'Le groupe chauffe', { type: 'and' }, 5),
    logic('couple-ok', 'Couplage sous tension', { type: 'and' }, 6),
    logic('coupled', 'Barre alimentée', { type: 'latch', initial: false }, 7),
    logic('coupled-no', 'Barre morte', { type: 'not' }, 8),
    ...FEEDER_X.flatMap((_, k) => [
      logic(`feeder-${k + 1}-ok`, `Départ ${k + 1} sur barre alimentée`, { type: 'and' }, 9 + 2 * k),
      logic(`feeder-${k + 1}`, `Départ ${k + 1} enclenché`, { type: 'latch', initial: false }, 10 + 2 * k),
    ]),
    logic('on', 'Tout est alimenté', { type: 'and' }, 15),
    logic('on-no', 'Pas encore tout', { type: 'not' }, 16),
    logic('any-feeder', 'Un départ demandé', { type: 'or' }, 17),
    logic('bad-start', 'Démarrage sans couper le réseau', { type: 'and' }, 18),
    logic('bad-couple', 'Couplage sans tension', { type: 'and' }, 19),
    logic('bad-feeder', 'Départ sur barre morte', { type: 'and' }, 20),
    logic('bad-mains', 'Réseau remis, groupe en marche', { type: 'and' }, 21),
    logic('bad', 'Une erreur', { type: 'or' }, 22),
    logic('bad-now', 'Erreur avant la fin', { type: 'and' }, 23),
    logic('fault', 'Disjonction', { type: 'signal-timer', seconds: DIESEL_TRIP, mode: 'pulse' }, 24),
    logic('mains-dead', 'Réseau en panne', { type: 'latch', initial: true }, 25),
  ],
  links: ([
    ['mains', 'mains-off'], ['start', 'start-ok', 'a'], ['mains-off', 'start-ok', 'b'], ['start-ok', 'running', 'set'], ['fault', 'running', 'reset'],
    ['running', 'voltage'], ['voltage', 'voltage-no'], ['running', 'warming', 'a'], ['voltage-no', 'warming', 'b'], ['warming', 'warm'], ['voltage', 'ready'], ['running', 'engine-lamp'],
    ['couple', 'couple-ok', 'a'], ['voltage', 'couple-ok', 'b'], ['couple-ok', 'coupled', 'set'], ['fault', 'coupled', 'reset'], ['coupled', 'coupled-no'], ['coupled', 'bar-lamp'],
    ...FEEDER_X.flatMap((_, k) => { const id = `feeder-${k + 1}`; return [[`${id}-key`, `${id}-ok`, 'a'], ['coupled', `${id}-ok`, 'b'], [`${id}-ok`, id, 'set'], ['fault', id, 'reset'], [id, `${id}-lamp`], [id, 'on', 'abc'[k]!], [`${id}-key`, 'any-feeder', 'abc'[k]!]]; }),
    ['on', 'on-no'], ['start', 'bad-start', 'a'], ['mains', 'bad-start', 'b'], ['couple', 'bad-couple', 'a'], ['voltage-no', 'bad-couple', 'b'],
    ['any-feeder', 'bad-feeder', 'a'], ['coupled-no', 'bad-feeder', 'b'], ['mains', 'bad-mains', 'a'], ['running', 'bad-mains', 'b'],
    ['bad-start', 'bad', 'a'], ['bad-couple', 'bad', 'b'], ['bad-feeder', 'bad', 'c'], ['bad-mains', 'bad', 'd'], ['bad', 'bad-now', 'a'], ['on-no', 'bad-now', 'b'],
    ['bad-now', 'fault'], ['fault', 'fault-lamp'], ['mains-dead', 'mains-lamp'],
  ] as [string, string, string?][]).map(([from, to, input]) => ({ from, to, ...(input ? { input } : {}) })),
});
