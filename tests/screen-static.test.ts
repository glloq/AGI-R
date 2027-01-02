import { describe, expect, it, vi } from 'vitest';
import { paintStatic, staticStep } from '../src/rendering/console/static';

const steps = (level: 0 | 1 | 2 | 3 | undefined) => Array.from({ length: 720 }, (_, k) => staticStep(level, k / 20));
const disturbed = (level: 0 | 1 | 2 | 3) => steps(level).filter(Boolean).length / 720;

describe('parasites sur l’image des IA (GRAPHISME-14)', () => {
  it('rien sur un bon réseau, ni sans réglage', () => {
    for (const level of [2, 3, undefined] as const) expect(steps(level).every(step => step === '')).toBe(true);
  });

  it('par à-coups sur un réseau faible, plus souvent sans réseau', () => {
    expect(disturbed(1)).toBeGreaterThan(0.1);
    expect(disturbed(1)).toBeLessThan(0.3);
    expect(disturbed(0)).toBeGreaterThan(0.5);
    expect(disturbed(0)).toBeLessThan(0.8);
  });

  it('au plus 8 images par seconde', () => {
    expect(new Set(steps(0).slice(0, 20).filter(Boolean)).size).toBeLessThanOrEqual(8);
  });

  it('se peint sur la toile de l’écran, la même image pour le même pas', () => {
    const calls = () => {
      const g = { save: vi.fn(), restore: vi.fn(), drawImage: vi.fn(), fillRect: vi.fn(), fillStyle: '', globalAlpha: 1 };
      paintStatic({ width: 256, height: 176, getContext: () => g } as unknown as HTMLCanvasElement, 1, 12, '#a6ff3a');
      return [g.drawImage.mock.calls.map(call => call.slice(1)), g.fillRect.mock.calls];
    };
    expect(calls()).toEqual(calls());
    expect(calls()[1]!.length).toBeGreaterThan(20);
  });
});
