import { describe, expect, it } from 'vitest';
import { describeTransform, parseTransform } from '../src/content/transform-command';

describe('saisie façon Blender (CONSTRUIRE-1)', () => {
  it('lit les exemples de greg', () => {
    expect(parseTransform('g x 10').command).toEqual({ op: 'move', axis: 0, value: 10 });
    expect(parseTransform('s y 2').command).toEqual({ op: 'scale', axis: 1, value: 2 });
    expect(parseTransform('r 20').command).toEqual({ op: 'turn', value: 20 });
    expect(parseTransform('rz20').command).toEqual({ op: 'turn', axis: 2, value: 20 });
    expect(parseTransform('g z -2,5').command).toEqual({ op: 'move', axis: 2, value: -2.5 });
  });
  it('dit ce qui manque', () => {
    expect(parseTransform('g 10').problem).toMatch(/axe/);
    expect(parseTransform('s x').problem).toMatch(/valeur/);
    expect(parseTransform('s 0').problem).toMatch(/plus grand que 0/);
    expect(parseTransform('q').problem).toBeDefined();
  });
  it('se dit en mots', () => {
    expect(describeTransform({ op: 'move', axis: 0, value: 10 })).toBe('Déplacer de 10 cm sur X');
    expect(describeTransform({ op: 'turn', value: 20 })).toBe('Tourner de 20° autour de Y');
    expect(describeTransform({ op: 'scale', value: 2 })).toBe('Étirer ×2 (les trois axes)');
  });
});
