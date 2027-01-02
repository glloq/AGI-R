import { describe, expect, it } from 'vitest';
import { ARCADE_CABINET_TRIANGLES } from '../src/content/arcade-cabinet-model';
import { arcadeMarqueeLayout } from '../src/content/terminal-screen';
import { cabinetGame, screenSpill, SPILL } from '../src/rendering/kit/arcade-faces';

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

describe('lumière de l’écran autour de la borne (JOUEUR-2)', () => {
  it('est au ras du sol, s’éteint au bord et ne prend pas les clics', () => {
    const size = [0.472, 0.345, 0.282] as const;
    const spill = screenSpill(size, 'snake');
    const at = spill.geometry.getAttribute('position'), color = spill.geometry.getAttribute('color');
    for (let k = 0; k < at.count; k++) {
      expect(at.getY(k)).toBeCloseTo(0.005 - size[1] / 2, 5);
      const far = Math.hypot(at.getX(k), at.getZ(k) - size[2] / 2 - 0.1);
      if (far > SPILL.far - 1e-3) expect(color.getX(k) + color.getY(k) + color.getZ(k)).toBe(0);
    }
    expect(Math.max(...color.array)).toBeLessThanOrEqual(SPILL.strong);
    expect(Math.max(...color.array)).toBeGreaterThan(0);
    expect(spill.raycast({} as never, [])).toBeUndefined();
  });
});
