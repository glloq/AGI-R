import { expect, test } from 'vitest';
import { LineBasicMaterial, MeshBasicMaterial, MeshLambertMaterial, MeshPhongMaterial, MeshStandardMaterial, MeshToonMaterial, ShaderMaterial, ShadowMaterial, SpriteMaterial } from 'three';
import { needsLights } from '../src/rendering/lit-material';

test('seuls les matériaux éclairés changent de programme avec les lumières (préchauffage)', () => {
  for (const lit of [new MeshStandardMaterial(), new MeshLambertMaterial(), new MeshPhongMaterial(), new MeshToonMaterial(), new ShadowMaterial(), new ShaderMaterial({ lights: true })]) {
    expect(needsLights(lit), lit.type).toBe(true);
  }
  for (const unlit of [new MeshBasicMaterial(), new LineBasicMaterial(), new SpriteMaterial(), new ShaderMaterial()]) {
    expect(needsLights(unlit), unlit.type).toBe(false);
  }
});
