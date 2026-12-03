import { describe, expect, it } from 'vitest';
import { BoxGeometry, Group, Mesh, MeshBasicMaterial, MeshStandardMaterial, ShaderChunk, Texture } from 'three';
import { finishDefaults, proceduralMaterialIds } from '../src/content/surface-materials';
import { FINISHES } from '../src/rendering/kit/scene';
import { applyReflections, patchReflectionChunk, reflective, REFLECTIVE } from '../src/rendering/reflections';

describe('reflets de l’environnement sur les seuls matériaux qui les montrent', () => {
  it('lisse ou métallique : reflète ; peint, mat ou rouillé : non', () => {
    expect(REFLECTIVE).toEqual({ roughness: 0.45, metalness: 0.4 });
    expect(reflective({ roughness: 0.45, metalness: 0 })).toBe(true);
    expect(reflective({ roughness: 0.46, metalness: 0.39 })).toBe(false);
    expect(reflective({ roughness: 1, metalness: 0.4 })).toBe(true);
    // Finishes of the kit: metal and gloss read the environment, paint and matte do not.
    expect(Object.entries(FINISHES).filter(([, finish]) => reflective(finish)).map(([name]) => name).sort()).toEqual(['gloss', 'metal']);
  });

  it('surfaces du catalogue : le métal, le marbre et le terrazzo, ni le béton ni la moquette', () => {
    const shown = proceduralMaterialIds.filter(id => reflective(finishDefaults(id))).sort();
    expect(shown).toEqual(['brushed-metal', 'corrugated', 'grating', 'marble', 'perforated', 'terrazzo', 'tread-plate']);
    // An imported texture is rough by default: an author lowers its roughness to make it shine.
    expect(reflective(finishDefaults('tex-0123456789abcdef'))).toBe(false);
  });

  it('donne l’environnement aux matériaux réfléchissants, le retire aux autres, sans recompiler deux fois', () => {
    const environment = new Texture();
    const wall = new MeshStandardMaterial({ roughness: 0.9 });
    const steel = new MeshStandardMaterial({ roughness: 0.38, metalness: 0.6 });
    const glass = new MeshStandardMaterial({ roughness: 0.3 });
    const screen = new MeshBasicMaterial();
    const root = new Group();
    const box = new BoxGeometry();
    root.add(new Mesh(box, wall), new Mesh(box, steel), new Mesh(box, [glass, wall]), new Mesh(box, screen), new Mesh(box, steel));
    const versions = () => [wall, steel, glass].map(material => material.version);
    const before = versions();
    expect(applyReflections(root, environment, 0.3)).toBe(2);
    expect([wall.envMap, steel.envMap, glass.envMap]).toEqual([null, environment, environment]);
    expect([steel.envMapIntensity, glass.envMapIntensity]).toEqual([0.3, 0.3]);
    // Only the materials that changed are compiled again, once each (shared materials included).
    expect(versions()).toEqual([before[0], before[1]! + 1, before[2]! + 1]);
    const applied = versions();
    expect(applyReflections(root, environment, 0.5)).toBe(2);
    expect(versions()).toEqual(applied);
    expect(steel.envMapIntensity).toBe(0.5);
    // Another profile, or a room without reflections: nothing reads it any more.
    expect(applyReflections(root, null, 0)).toBe(0);
    expect([wall.envMap, steel.envMap, glass.envMap]).toEqual([null, null, null]);
    expect(versions()).toEqual([before[0], applied[1]! + 1, applied[2]! + 1]);
  });

  it('reflet seul : la lumière diffuse de l’environnement est retirée du shader, le reflet reste', () => {
    const source = ShaderChunk.lights_fragment_maps;
    const patched = patchReflectionChunk(source);
    expect(patched).not.toContain('getIBLIrradiance');
    expect(patched).toContain('radiance += iblRadiance;');
    // The light map of a material is not the environment: kept.
    expect(patched).toContain('irradiance += lightMapIrradiance;');
    // A Three.js that changed this code is reported, never patched blindly.
    expect(() => patchReflectionChunk('void main() {}')).toThrow(/reflections/);
  });
});
