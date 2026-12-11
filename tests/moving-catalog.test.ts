// Lot OU-2 (réponse 305): « En mouvement » of the catalogue lists what moves once placed, read from
// the mechanisms each entry creates.
import { describe, expect, it } from 'vitest';
import { catalogEntries } from '../src/apps/studio-catalog';
import { movingSections, movingType } from '../src/content/moving-catalog';
import { itemValues } from '../src/content/catalog-sections';

describe('catalogue « En mouvement »', () => {
  const values = movingSections().flatMap(section => section.items.flatMap(itemValues));

  it('range ce qui bouge par ce qui bouge', () => {
    expect(movingSections().map(section => section.label)).toEqual(['Portes, trappes et coulisses', 'Portes prêtes (assemblages)', 'Ascenseurs et plateformes', 'Machines et bras']);
    expect(movingType('kit:swing-door')).toBe('door');
    expect(movingType('lift')).toBe('elevator');
    expect(movingType('conveyor')).toBe('conveyor');
    expect(movingType('prefab:robot-arm-cell')).toBe('articulated');
    expect(values).toEqual(expect.arrayContaining(['kit:swing-door', 'slider', 'prefab:door-office', 'lift', 'conveyor', 'prefab:robot-arm-cell']));
  });

  it('laisse ce qui ne bouge pas et les énigmes de porte', () => {
    for (const value of ['block', 'switch', 'kit:table', 'decal', 'prefab:bench']) expect(movingType(value)).toBeUndefined();
    // A puzzle whose prize is a door stays a logic assembly (« Assemblages » only).
    expect(values).not.toContain('prefab:door-key');
    expect(values).not.toContain('prefab:photo-lock');
  });

  it('ne propose que des entrées du catalogue, chacune une fois', () => {
    const known = new Set(catalogEntries().map(entry => entry.value));
    for (const value of values) expect(known.has(value), value).toBe(true);
    expect(new Set(values).size).toBe(values.length);
  });
});
