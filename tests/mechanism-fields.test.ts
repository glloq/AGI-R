import { describe, expect, it } from 'vitest';
import { mechanismSchema, roomSchema, type Mechanism } from '../src/content/room';
import { makeTravel, mechanismFields, readTravel, resizePattern, shownNumber, storedNumber, type Field } from '../src/content/mechanism-fields';
import { loadLabScenes } from './lab-scenes';

type Shape = { _zod: { def: { shape?: Record<string, unknown>; options?: readonly Shape[] } } };
/** Keys of each mechanism in the room schema itself (zod definition), without `type`. */
const schemaKeys = new Map((mechanismSchema as unknown as Shape)._zod.def.options!.map(option => {
  const shape = option._zod.def.shape!;
  const type = ((shape.type as Shape)._zod.def as unknown as { values: string[] }).values[0]!;
  return [type, Object.keys(shape).filter(key => key !== 'type').sort()] as const;
}));

describe('descripteurs des champs de mécanisme (INS-2)', () => {
  it('chaque champ de chaque mécanisme du schéma dit comment il s’édite', () => {
    expect([...schemaKeys.keys()].sort()).toEqual(Object.keys(mechanismFields).sort());
    for (const [type, keys] of schemaKeys) expect(Object.keys(mechanismFields[type as Mechanism['type']]).sort(), type).toEqual(keys);
  });

  it('libellés en français, plages cohérentes, lieu d’édition nommé', () => {
    for (const [type, fields] of Object.entries(mechanismFields)) {
      for (const [key, field] of Object.entries(fields) as [string, Field][]) {
        const where = `${type}.${key}`;
        if (field.kind === 'custom') expect(field.section, where).toMatch(/^[A-ZÉ]/);
        else if (field.kind === 'elsewhere') expect(field.where, where).toMatch(/›/);
        else {
          expect(field.label, where).toMatch(/^[A-ZÉ]/);
          expect(field.label, where).not.toContain(key);
          if (field.kind === 'number') expect(field.min, where).toBeLessThan(field.max);
          if (field.kind === 'choice') expect(field.options.every(([, label]) => /^[A-ZÉ]/.test(label)), where).toBe(true);
        }
      }
    }
  });

  it('degrés et pourcentages : aller et retour sans dérive', () => {
    const angle = mechanismFields.threshold.radians as Extract<Field, { kind: 'number' }>;
    expect(shownNumber(angle, Math.PI / 2)).toBe(90);
    expect(storedNumber(angle, 90)).toBeCloseTo(Math.PI / 2, 4);
    const share = mechanismFields.splitter.reflect as Extract<Field, { kind: 'number' }>;
    expect(shownNumber(share, 0.5)).toBe(50);
    expect(storedNumber(share, 35)).toBe(0.35);
    const presses = mechanismFields.counter.presses as Extract<Field, { kind: 'number' }>;
    expect(storedNumber(presses, 3.4)).toBe(3);
  });

  it('toutes les valeurs des scènes livrées s’affichent dans les plages de leur champ', async () => {
    for (const scene of await loadLabScenes()) {
      for (const entity of roomSchema.parse(scene.room).entities) {
        const mechanism = entity.mechanism;
        if (!mechanism) continue;
        const fields = mechanismFields[mechanism.type] as Record<string, Field>;
        for (const [key, value] of Object.entries(mechanism)) {
          const field = fields[key];
          if (key === 'type') continue;
          expect(field, `${scene.key}/${entity.id}.${key}`).toBeDefined();
          if (field?.kind === 'number' && typeof value === 'number') {
            const shown = shownNumber(field, value);
            expect(shown, `${scene.key}/${entity.id}.${key}`).toBeGreaterThanOrEqual(field.min);
            expect(shown, `${scene.key}/${entity.id}.${key}`).toBeLessThanOrEqual(field.max);
          }
          if (field?.kind === 'choice' && typeof value === 'string') expect(field.options.some(([option]) => option === value), `${scene.key}/${entity.id}.${key}`).toBe(true);
        }
      }
    }
  }, 60_000);

  it('ouverture d’une porte ou d’une coulisse : direction et distance', () => {
    expect(readTravel([0, 1.05, 0])).toEqual({ direction: 'up', distance: 1.05 });
    expect(readTravel([-0.8, 0, 0])).toEqual({ direction: 'west', distance: 0.8 });
    expect(makeTravel('north', 0.5)).toEqual([0, 0, -0.5]);
  });

  it('matrice photosensible : redimensionnée, chaque case garde sa place', () => {
    expect(resizePattern('000010000', 3, 3, 4, 3)).toBe('000?010?000?');
    expect(resizePattern('100000000', 3, 3, 2, 2)).toBe('1000');
    expect(resizePattern('000010000', 3, 3, 2, 2)).toBe('0001');
    // At least one lit cell (schema rule): the first one when the lit cells were cut off.
    expect(resizePattern('000000001', 3, 3, 2, 2)).toBe('1000');
  });
});
