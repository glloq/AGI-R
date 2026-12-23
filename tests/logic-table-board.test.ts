import { beforeAll, describe, expect, it } from 'vitest';
import { buildKitAsset, KIT_TRIANGLE_BUDGET } from '../src/rendering/kit/build';
import { loadKitAssets } from '../src/rendering/kit/decor-lots';
import { KitLibrary } from '../src/rendering/kit/scene';
import { emptyWiring, logicTable, solutionWiring, tableOf, type Gate, type Wiring } from '../src/content/logic-table';
import type { Entity, Mechanism } from '../src/content/room';

const size = [0.8, 0.5, 0.56] as [number, number, number], color = '#4a6472';
type Circuit = NonNullable<Extract<Mechanism, { type: 'terminal' }>['circuit']>;
const terminal = (circuit: Circuit): Mechanism => ({ type: 'terminal', prompt: 'Câbler', answers: ['circuit'], circuit });
const triangles = (circuit: Circuit, board?: Wiring) => buildKitAsset('logic-table', { size, color, mechanism: terminal(circuit), ...(board ? { board } : {}) }).triangles;

describe('Table à composants : le montage du joueur en 3D (CIRCUIT-3, docs/164)', () => {
  beforeAll(() => loadKitAssets(['logic-table']));

  it('dans le budget du kit, même la plaque la plus chargée', () => {
    const drawer: Gate[] = ['and', 'and', 'or', 'or', 'xor', 'xor', 'xor'];
    const circuit = { level: 5, seed: 1, own: { result: '0'.repeat(15) + '1', drawer } };
    const table = tableOf(circuit);
    // Six components on six sockets, every pin fed.
    const full: Wiring = { chips: [0, 1, 2, 3, 4, 5], wires: Array.from({ length: 13 }, (_, pin) => pin === 12 ? 9 : pin < 4 ? pin : (pin >> 1) + 3 - pin % 2) };
    expect(table.sockets).toBe(6);
    expect(triangles(circuit, full)).toBeLessThanOrEqual(KIT_TRIANGLE_BUDGET);
    for (let level = 0; level < 6; level++) {
      const drawn = logicTable(level, 3);
      const [rest, wired] = [triangles({ level, seed: 3 }), triangles({ level, seed: 3 }, solutionWiring(drawn))];
      expect(triangles({ level, seed: 3 }, emptyWiring(drawn))).toBe(rest);
      expect(wired).toBeGreaterThan(rest);
    }
  });

  it('reste le même objet : un corps et un voyant, sans dessin de plus ; sa géométrie lui est propre', () => {
    const kit = new KitLibrary();
    const entity = { id: 'table', label: 'Table', position: [0, 0.25, 0], size, color, solid: true, model: 'logic-table', mechanism: terminal({ level: 1, seed: 1 }) } as Entity;
    const before = kit.instantiate(entity), cached = kit.geometries;
    const after = kit.instantiate(entity, solutionWiring(logicTable(1, 1)));
    expect(after.object.children).toHaveLength(before.object.children.length);
    expect(kit.geometries).toBe(cached);
    // Another circuit is another table: they never share one model.
    kit.instantiate({ ...entity, id: 'other', mechanism: terminal({ level: 5, seed: 1 }) } as Entity);
    expect(kit.geometries).toBe(cached + 1);
    kit.releaseInstance(after.object);
    kit.dispose();
  });
});
