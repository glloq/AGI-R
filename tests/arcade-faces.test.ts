import { describe, expect, it } from 'vitest';
import { ARCADE_CABINET_TRIANGLES } from '../src/content/arcade-cabinet-model';
import { arcadeMarqueeLayout } from '../src/content/terminal-screen';
import { cabinetGame } from '../src/rendering/kit/arcade-faces';

describe('borne d’arcade paramétrique (BA-1)', () => {
  it('pose le titre sur le fronton lumineux, tourné vers le joueur', () => {
    const size = [0.62, 1.5, 0.6] as const;
    const layout = arcadeMarqueeLayout(size, 0);
    const marquee = ARCADE_CABINET_TRIANGLES.marquee;
    const ys = marquee.filter((_, i) => i % 3 === 1).map(y => y * size[1] / 1000);
    const zs = marquee.filter((_, i) => i % 3 === 2).map(z => z * size[2] / 1000);
    expect(layout.center[1]).toBeCloseTo((Math.min(...ys) + Math.max(...ys)) / 2, 5);
    expect(layout.center[2]).toBeCloseTo((Math.min(...zs) + Math.max(...zs)) / 2, 5);
    expect(layout.normal[2]).toBeGreaterThan(0.5);
    expect(layout.normal[1]).toBeLessThan(0);
    expect(layout.width).toBeLessThan(size[0]);
  });

  it('lit le jeu de la borne, raquettes par défaut', () => {
    expect(cabinetGame({ type: 'terminal', grid: { game: 'snake' } })).toBe('snake');
    expect(cabinetGame({ type: 'terminal', grid: { game: 'nope' } })).toBe('paddle');
    expect(cabinetGame(undefined)).toBe('paddle');
  });
});
