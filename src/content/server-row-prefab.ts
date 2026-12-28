import type { Prefab } from './prefabs';
import type { Entity } from './room';

/*
 * Lot BAIES-1 (greg, 2026-12-27): a row of server racks to bring back one by one. The ventilation
 * first, then the network, the storage, the AI: each takes a few seconds from orange to green. The
 * next one switched on too early is in fault, and the one that was starting begins again.
 *
 * Against a wall along x at local z = 0, front +z. Its signals to link: `on` (the three racks are
 * green), `rack-1` to `rack-3`, `cooling`. The checks are logic blocks shown in the editor.
 */

const part = (entity: Record<string, unknown>) => entity as unknown as Entity;
/** Seconds from orange to green, and that a fault shows. */
export const RACK_BOOT = 4, RACK_FAULT = 2;
export const RACKS = ['RÉSEAU', 'STOCKAGE', 'IA'] as const;

const RACK_X = [-1.1, 0, 1.1] as const, FRONT = 1, KEYS = 0.44;
const AMBER = '#ffa53a', GREEN = '#45e07a', RED = '#ff4a3d';
const text = (id: string, x: number, y: number, z: number, [w, h]: readonly [number, number], value: string) =>
  part({ id, label: `Nom · ${value}`, position: [x, y, z], size: [w, h, 0.004], color: '#e9f4ff', solid: false,
    mechanism: { type: 'decal', facing: '+z', content: 'text', text: value, textStyle: { font: 'condensed', bold: true, align: 'center', background: '#14222e' }, clue: false, reveal: 'always', frame: 'none' } });
const lamp = (id: string, label: string, x: number, y: number, z: number, color: string) =>
  part({ id, label, position: [x, y, z], size: [0.08, 0.08, 0.04], color, solid: false, model: 'panel-lamp', mechanism: { type: 'lamp' } });
const press = (id: string, label: string, x: number, y: number, z: number, color: string) =>
  part({ id, label, position: [x, y, z], size: [0.13, 0.13, 0.06], color, solid: false, model: 'button-round', mechanism: { type: 'timed-button', seconds: 0.4 } });
const logic = (id: string, label: string, mechanism: Record<string, unknown>, k: number) =>
  part({ id, label, position: [-1.4 + (k % 8) * 0.2, 0.01, 1.3 + Math.floor(k / 8) * 0.12], size: [0.05, 0.02, 0.05], color: '#444444', solid: false, mechanism, backstage: true });
/** What a rack waits for: the ventilation, then the rack before it. */
const before = (k: number) => (k ? `rack-${k}` : 'cooling');

export const serverRowPrefab: Prefab = {
  label: 'Baies de serveurs à relancer',
  entities: [
    part({ id: 'vent-post', label: 'Coffret de ventilation', position: [-2, 0.35, 0.9], size: [0.36, 0.7, 0.2], color: '#5b6c78', solid: true, surface: { material: 'plaster', tint: '#6d7f8b' } }),
    text('vent-name', -2, 0.61, 1.004, [0.34, 0.08], 'VENTILATION'),
    press('vent', 'Ventilation des baies', -2, KEYS, 1.03, '#3a8fd8'),
    lamp('vent-lamp', 'Voyant · ventilation', -2, 0.28, 1.02, GREEN),
    ...RACKS.flatMap((name, k) => {
      const x = RACK_X[k]!, id = `rack-${k + 1}`;
      return [
        part({ id: `${id}-body`, label: `Baie ${k + 1} · ${name.toLowerCase()}`, position: [x, 1, 0.5], size: [0.8, 2, 0.96], color: '#2c343a', solid: true, model: 'ai-compute-rack', mechanism: { type: 'lamp' } }),
        part({ id: `${id}-plate`, label: `Platine ${k + 1}`, position: [x, 0.54, FRONT], size: [0.46, 0.5, 0.03], color: '#1b2730', solid: true, surface: { material: 'plaster', tint: '#2a3a46' } }),
        text(`${id}-name`, x, 0.73, FRONT + 0.018, [0.42, 0.09], `${k + 1} · ${name}`),
        press(`${id}-key`, `Relance · ${name.toLowerCase()}`, x, KEYS, FRONT + 0.045, '#d9dee2'),
        lamp(`${id}-boot`, `Voyant · ${name.toLowerCase()} démarre`, x - 0.13, 0.6, FRONT + 0.035, AMBER),
        lamp(`${id}-green`, `Voyant · ${name.toLowerCase()} en service`, x, 0.6, FRONT + 0.035, GREEN),
        lamp(`${id}-red`, `Voyant · ${name.toLowerCase()} en défaut`, x + 0.13, 0.6, FRONT + 0.035, RED),
      ];
    }),
    logic('cooling', 'Ventilation en marche', { type: 'latch', initial: false }, 0),
    ...RACKS.flatMap((name, k) => {
      const id = `rack-${k + 1}`, at = 1 + k * 7;
      return [
        logic(`${id}-may`, `${name} : à son tour`, { type: 'and' }, at),
        logic(`${id}-boots`, `${name} : allumée`, { type: 'latch', initial: false }, at + 1),
        logic(id, `${name} : en service`, { type: 'signal-timer', seconds: RACK_BOOT, mode: 'hold' }, at + 2),
        logic(`${id}-not`, `${name} : pas encore en service`, { type: 'not' }, at + 3),
        logic(`${id}-orange`, `${name} : démarre`, { type: 'and' }, at + 4),
        logic(`${id}-early`, `${name} : trop tôt`, { type: 'and' }, at + 5),
        logic(`${id}-fault`, `${name} : défaut`, { type: 'signal-timer', seconds: RACK_FAULT, mode: 'pulse' }, at + 6),
      ];
    }),
    logic('cooling-not', 'Sans ventilation', { type: 'not' }, 22),
    logic('on', 'Toutes les baies en service', { type: 'and' }, 23),
    logic('fault', 'Une baie en défaut', { type: 'or' }, 24),
  ],
  links: ([
    ['vent', 'cooling', 'set'], ['cooling', 'vent-lamp'], ['cooling', 'cooling-not'],
    ...RACKS.flatMap((_, k) => {
      const id = `rack-${k + 1}`;
      return [
        [`${id}-key`, `${id}-may`, 'a'], [before(k), `${id}-may`, 'b'], [`${id}-may`, `${id}-boots`, 'set'], [`${id}-boots`, id], [id, `${id}-not`],
        [`${id}-boots`, `${id}-orange`, 'a'], [`${id}-not`, `${id}-orange`, 'b'], [`${id}-orange`, `${id}-boot`], [id, `${id}-green`], [id, `${id}-body`],
        [`${id}-key`, `${id}-early`, 'a'], [`${before(k)}-not`, `${id}-early`, 'b'], [`${id}-early`, `${id}-fault`], [`${id}-fault`, `${id}-red`],
        // The one that was starting begins again.
        ...(k ? [[`${id}-early`, `rack-${k}-boots`, 'reset']] : []),
        [id, 'on', 'abc'[k]!], [`${id}-fault`, 'fault', 'abc'[k]!],
      ];
    }),
  ] as [string, string, string?][]).map(([from, to, input]) => ({ from, to, ...(input ? { input } : {}) })),
};
