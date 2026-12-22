import { describe, expect, it } from 'vitest';
import { keepPrograms } from '../src/rendering/shader-release';

type Info = Parameters<typeof keepPrograms>[0];
const renderer = (...keys: string[]) => {
  const programs = keys.map(cacheKey => ({ cacheKey, usedTimes: 1 }));
  return { programs, renderer: { info: { programs } } as unknown as Info };
};

describe('programmes gardés d’une salle à l’autre', () => {
  it('compte un usage de plus, une seule fois par programme', () => {
    const { programs, renderer: view } = renderer('physical,a', 'basic,b');
    keepPrograms(view);
    keepPrograms(view);
    expect(programs.map(program => program.usedTimes)).toEqual([2, 2]);
  });

  it('laisse partir ceux d’un ShaderMaterial, dont la clé ne sert qu’une fois', () => {
    const { programs, renderer: view } = renderer('12,13,x', 'physical,a');
    keepPrograms(view);
    expect(programs.map(program => program.usedTimes)).toEqual([1, 2]);
  });

  it('ne dépasse pas la limite, même en plusieurs salles', () => {
    const { programs, renderer: view } = renderer('physical,a', 'physical,b', 'physical,c');
    keepPrograms(view, 2);
    keepPrograms(view, 2);
    expect(programs.map(program => program.usedTimes)).toEqual([2, 2, 1]);
  });
});
