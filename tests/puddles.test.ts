import { ShaderLib } from 'three';
import { describe, expect, it } from 'vitest';
import type { Entity } from '../src/content/room';
import { Puddles } from '../src/rendering/puddles';
import { visuals } from '../src/rendering/visuals';

const puddle = (more: object = {}) => ({ id: 'flaque', label: 'Flaque', model: 'puddle', color: '#7d95a3', position: [2, 0.005, 3], size: [1.2, 0.01, 0.8], solid: false, ...more }) as unknown as Entity;
const compiled = (puddles: Puddles) => {
  const shader = { vertexShader: ShaderLib.standard.vertexShader, fragmentShader: ShaderLib.standard.fragmentShader, uniforms: {} };
  puddles.material.onBeforeCompile(shader as never, undefined as never);
  return shader;
};

describe('flaques (GRAPHISME-11)', () => {
  it('un seul matériau pour toutes, l’huile écrite dans la forme', () => {
    const puddles = new Puddles(true), water = puddles.build(puddle()), oil = puddles.build(puddle({ liquid: 'oil' }));
    expect(water.material).toBe(oil.material);
    expect(water.geometry.attributes.agiPool!.getW(0)).toBe(0);
    expect(oil.geometry.attributes.agiPool!.getW(0)).toBe(1);
    expect(water.geometry.index!.count).toBe(6);
  });

  it('accroche son film et son reflet au shader de Three.js', () => {
    const { vertexShader, fragmentShader } = compiled(new Puddles(true));
    expect(vertexShader).toContain('vAgiPool = agiPool;');
    expect(fragmentShader).toContain('agiDepth < 0.0');
    expect(fragmentShader.indexOf('agiBounce )')).toBeGreaterThan(0);
    expect(fragmentShader).toContain('#include <opaque_fragment>');
  });

  it('perd son reflet en Éco, sans changer de matériau', () => {
    const puddles = new Puddles(true);
    expect('AGI_MIRROR' in puddles.material.defines!).toBe(true);
    puddles.mirror(false);
    expect('AGI_MIRROR' in puddles.material.defines!).toBe(false);
  });

  it('n’est chargée que par un niveau qui a une flaque', () => {
    const needs = (model: string) => visuals.usedBy({ entities: [{ model }] }).includes('puddles');
    expect(needs('puddle')).toBe(true);
    expect(needs('desk')).toBe(false);
  });
});
