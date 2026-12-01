import * as T from 'three';
import { describe, expect, it } from 'vitest';
import { officeFloorPlan } from '../src/content/floor-plan';
import { gridRoom, patchMaterial, rendererLightOrder, roomGrid } from '../src/rendering/room-mask';

describe('lampes gardées dans leur pièce', () => {
  it('la grille des pièces sépare les deux faces d’un mur et suit les pièces composées', () => {
    const plan = officeFloorPlan();
    const grid = roomGrid(plan);
    const index = (id: string) => plan.rooms.findIndex(room => room.id === id) + 1;
    // The wall between offices 1 and 2 stands on x = −4: 6 cm on each side are different rooms.
    expect(gridRoom(grid, -4.06, -3)).toBe(index('bureau-1'));
    expect(gridRoom(grid, -3.94, -3)).toBe(index('bureau-2'));
    expect(gridRoom(grid, 0, 0)).toBe(index('couloir'));
    expect(gridRoom(grid, 20, 20)).toBe(0);
    expect(gridRoom(grid, -9, 0)).toBe(0);
    const L = { rooms: [{ ...plan.rooms[0]!, x: 0, z: 0, width: 4, depth: 2, parts: [{ x: 0, z: 2, width: 2, depth: 2 }] }] };
    const shaped = roomGrid(L);
    expect(gridRoom(shaped, 1, 3)).toBe(1);
    expect(gridRoom(shaped, 3, 3)).toBe(0);
  });

  it('une très grande salle garde une grille de 1 024 cases au plus de côté', () => {
    const plan = officeFloorPlan();
    const wide = { rooms: [{ ...plan.rooms[0]!, x: -50, z: -50, width: 100, depth: 100 }] };
    const grid = roomGrid(wide);
    expect(Math.max(grid.columns, grid.rows)).toBeLessThanOrEqual(1024);
    expect(gridRoom(grid, 0, 0)).toBe(1);
  });

  it('l’ordre des lumières suit celui du moteur de rendu : parcours visible, puis ombres d’abord', () => {
    const scene = new T.Scene();
    const camera = new T.PerspectiveCamera();
    const a = new T.PointLight();
    const b = new T.SpotLight();
    const c = new T.PointLight();
    const hidden = new T.PointLight();
    hidden.visible = false;
    c.castShadow = true;
    const group = new T.Group();
    group.add(b);
    scene.add(a, group, c, hidden);
    expect(rendererLightOrder(scene, camera)).toEqual([c, a, b]);
  });

  it('le test de pièce s’ajoute aux matériaux éclairés, une fois, après chaque lampe ponctuelle et spot', () => {
    const material = new T.MeshStandardMaterial();
    expect(patchMaterial(material)).toBe(true);
    expect(patchMaterial(material)).toBe(false);
    expect(patchMaterial(new T.MeshBasicMaterial())).toBe(false);
    const shader = {
      uniforms: {} as Record<string, unknown>,
      vertexShader: T.ShaderLib.standard.vertexShader,
      fragmentShader: T.ShaderLib.standard.fragmentShader,
    };
    material.onBeforeCompile(shader as never, {} as never);
    expect(shader.uniforms).toHaveProperty('agiPointRooms');
    expect(shader.vertexShader).toContain('vAgiWorld = ( modelMatrix * agiWorld ).xyz;');
    expect(shader.fragmentShader).toContain('directLight.color *= agiLit( agiPointRooms[ i ], agiFragmentRoom );');
    expect(shader.fragmentShader).toContain('directLight.color *= agiLit( agiSpotRooms[ i ], agiFragmentRoom );');
    expect(material.customProgramCacheKey()).toContain('agi-room-mask');
  });
});
