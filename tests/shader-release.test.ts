import { describe, expect, it } from 'vitest';
import { releaseLinkedShaders } from '../src/rendering/shader-release';

type Renderer = Parameters<typeof releaseLinkedShaders>[0];

describe('shaders des programmes préchauffés', () => {
  it('marque pour suppression les deux shaders de chaque programme, sans toucher aux programmes', () => {
    const deleted: unknown[] = [];
    const programs = [
      { vertexShader: 'v1', fragmentShader: 'f1' },
      { vertexShader: 'v2', fragmentShader: 'f2' },
    ];
    const renderer = {
      info: { programs },
      getContext: () => ({ deleteShader: (shader: unknown) => deleted.push(shader) }),
    } as unknown as Renderer;
    releaseLinkedShaders(renderer);
    expect(deleted).toEqual(['v1', 'f1', 'v2', 'f2']);
    expect(programs).toHaveLength(2);
  });

  it('ne fait rien tant que le rendu n’a construit aucun programme', () => {
    const renderer = { info: { programs: null }, getContext: () => ({ deleteShader: () => { throw new Error('inattendu'); } }) } as unknown as Renderer;
    expect(() => releaseLinkedShaders(renderer)).not.toThrow();
  });
});
