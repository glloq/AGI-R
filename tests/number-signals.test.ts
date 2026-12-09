import { describe, expect, it } from 'vitest';
import alignment from './fixtures/scenes/alignment-lab.json';
import slider from './fixtures/scenes/slider-lab.json';
import { type Room } from '../src/content/room';
import { roomSchema } from '../src/content/room-migrations';
import { describePositions, positionAt, positionsOfDetents } from '../src/content/positions';
import { toNumberSignals } from '../src/content/signal-migration';
import { compareNumber } from '../src/content/signal-compare';
import { lightingRoom } from './fixtures/scenes/lighting-lab';
import { focusRoom } from './fixtures/scenes/focus-lab';
import { World } from '../src/runtime/world';

const entity = (room: Room, id: string) => room.entities.find(item => item.id === id)!;

describe('signaux en nombres (SN-1, docs/35)', () => {
  it('positions : régulières ou en tableau, au cran le plus proche hors des crans', () => {
    expect(positionAt({ start: 0, step: 15 }, 3)).toBe(30);
    expect(positionAt({ table: [0, 40, -10] }, 2)).toBe(40);
    expect(positionAt({ table: [0, 40, -10] }, 0)).toBe(0);
    expect(positionAt({ table: [0, 40, -10] }, 9)).toBe(-10);
    expect(describePositions([10, 20, 30])).toEqual({ start: 10, step: 10 });
    expect(describePositions([0, 40, -10])).toEqual({ table: [0, 40, -10] });
    expect(positionsOfDetents([-Math.PI / 2, 0])).toEqual({ start: -90, step: 90 });
  });

  it('comparateur : égal, au moins, au plus, entre, l’un de', () => {
    expect(compareNumber({ mode: 'equal', value: 3 }, 3)).toBe(true);
    expect(compareNumber({ mode: 'at-least', value: 3 }, 2)).toBe(false);
    expect(compareNumber({ mode: 'at-most', value: 3 }, 2)).toBe(true);
    expect(compareNumber({ mode: 'between', value: 2, max: 4 }, 4)).toBe(true);
    expect(compareNumber({ mode: 'one-of', values: [4, 12] }, 12)).toBe(true);
  });

  it('deux manivelles additionnées : la fenêtre d’angle (modulo un tour) devient « l’un de »', () => {
    const room = roomSchema.parse(alignment);
    expect(entity(room, 'sum').mechanism).toEqual({ type: 'sum', operation: 'add' });
    // Former window π/2 ± 0,05 on (i + j) × π/4, i and j from 0 to 7: steps i + 1 and j + 1 adding up to 4 or 12.
    expect(entity(room, 'alignment').mechanism).toEqual({ type: 'compare', mode: 'one-of', values: [4, 12] });
    // The needle turns 45° per added step, from −90° (both cranks on step 1: sum 2 → 0°).
    expect(entity(room, 'needle').mechanism).toMatchObject({ positions: { start: -45, step: 45 } });
  });

  it('sélecteur : la coulisse suit la manivelle par ses positions, fermée quand l’autre entrée est choisie', () => {
    const room = roomSchema.parse(slider);
    expect(entity(room, 'routing').mechanism).toEqual({ type: 'number-select' });
    const gate = entity(room, 'gate').mechanism!;
    expect(gate.type === 'slider' && gate.positions).toBeTruthy();
    expect(room.links.every(link => !('factor' in link))).toBe(true);
  });

  it('une transmission garde son orientation visible (silhouette qui fait l’ombre)', () => {
    const world = new World(lightingRoom());
    // Crank on step 1 → quarter turn; step 4 → a full turn (former phase π/2 + 3 × π/2).
    expect(world.angle('glyph')).toBeCloseTo(Math.PI / 2, 9);
    expect(world.apply({ type: 'set-step', entity: 'glyph-crank', index: 3 })).toBe(false); // out of reach: from the spawn
    const inner = world as unknown as { outputs: Map<string, unknown>; refreshSignals(): void };
    inner.outputs.set('glyph-crank', 4);
    inner.refreshSignals();
    expect(world.angle('glyph')).toBeCloseTo(2 * Math.PI, 9);
    expect(world.active('glyph-aligned')).toBe(true);
  });

  it('une sauvegarde d’avant v16 (angles) est convertie en crans', () => {
    const world = new World(focusRoom());
    const snapshot = JSON.parse(JSON.stringify(world.snapshot()));
    expect(snapshot.version).toBe(2);
    // Version 1: the lever held its detent angle, the crank its angle.
    const old = { ...snapshot, version: 1, outputs: { ...snapshot.outputs, lever: 0.6, crank: 3 * Math.PI / 4 } };
    const restored = World.restore(focusRoom(), old)!;
    expect(restored.signalValue('lever')).toBe(3);
    expect(restored.signalValue('crank')).toBe(4);
    expect(restored.active('lever-lamp')).toBe(true);
    expect(restored.active('crank-lamp')).toBe(true);
  });

  it('une salle impossible à traduire exactement est refusée, jamais changée en silence', () => {
    // Two levers with different detents added up: the same sum would give two angles.
    const document = {
      schemaVersion: 15, entities: [
        { id: 'a', mechanism: { type: 'lever', axis: 'x', detents: [0, 0.3] } },
        { id: 'b', mechanism: { type: 'lever', axis: 'x', detents: [0, 0.5] } },
        { id: 'sum', mechanism: { type: 'angle-sum' } },
        { id: 'mirror', mechanism: { type: 'mirror', axis: 'y' } },
      ],
      links: [{ from: 'a', to: 'sum', input: 'a' }, { from: 'b', to: 'sum', input: 'b' }, { from: 'sum', to: 'mirror' }],
    };
    expect(() => toNumberSignals(document)).toThrow(/Migration v16 impossible pour « mirror »/);
  });
});
