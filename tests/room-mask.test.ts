import { readFileSync } from 'node:fs';
import * as T from 'three';
import { describe, expect, it, vi } from 'vitest';
import { officeFloorPlan } from '../src/content/floor-plan';
import { storeyElevation } from '../src/content/floor-plan-storeys';
import { darkRooms } from '../src/content/engine-settings';
import { hangarRoom } from './fixtures/scenes/demos/hangar';
import { reveilRoom } from './fixtures/scenes/demos/reveil';
import { KitLibrary } from '../src/rendering/kit/scene';
import { ROOM_LIGHT_MODES } from '../src/content/floor-plan-data';
import { storeyFloor, STOREY_SLACK, DUCT_CELL, ductBoxes, ductSpills, spills, acrossDark, AHEAD, CELL_ATTRIBUTE, DARK_PART, DARK_SLACK, darkRects, darkRoomIds, darkTints, gridRoom, HALO, LEDS, MAX_DARK_RECTS, patchMaterial, rendererLightOrder, RoomLightMask, roomGrid, roomMaskUniforms } from '../src/rendering/room-mask';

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

  it('un seul parcours : chaque matériau est vu, caché ou non ; seules les lampes visibles comptent (docs/236)', () => {
    const scene = new T.Scene(), camera = new T.PerspectiveCamera();
    const [shown, veiled, second] = [new T.MeshStandardMaterial(), new T.MeshStandardMaterial(), new T.MeshStandardMaterial()];
    const off = new T.Group();
    off.visible = false;
    off.add(new T.Mesh(new T.BoxGeometry(), [veiled, second]), new T.PointLight());
    scene.add(new T.Mesh(new T.BoxGeometry(), shown), off, new T.PointLight());
    const plan = officeFloorPlan();
    const mask = new RoomLightMask(plan);
    const seen: T.Material[] = [];
    mask.prepare(scene, camera, undefined, undefined, material => seen.push(material));
    expect(seen).toEqual([shown, veiled, second]);
    expect(roomMaskUniforms.agiPointRooms.value).toHaveLength(1);
  });

  it('un matériau déjà corrigé pour le même plan n’est plus touché ; un autre plan, ou sa copie, le sont (OPTIM-IMAGE)', () => {
    const material = new T.MeshStandardMaterial();
    expect(patchMaterial(material, true, 2, false, 1)).toBe(true);
    const version = material.version;
    const defines = { ...material.defines };
    // Asked again before every render: nothing moves, nothing recompiles.
    for (let render = 0; render < 3; render++) expect(patchMaterial(material, true, 2, false, 1)).toBe(false);
    expect(material.version).toBe(version);
    expect(material.defines).toEqual(defines);
    // Another plan (a photo, another view): the defines follow, and come back.
    patchMaterial(material, true, 0);
    expect(material.defines).not.toHaveProperty('AGI_DARK');
    expect(material.version).toBeGreaterThan(version);
    patchMaterial(material, true, 2, false, 1);
    expect(material.defines).toEqual(defines);
    // A copy carries the defines of its model: it is still looked at for itself.
    const copy = material.clone();
    patchMaterial(copy, true, 3);
    expect(copy.defines!.AGI_DARK).toBe(3);
    expect(material.defines!.AGI_DARK).toBe(2);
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
    expect(material.customProgramCacheKey()).toContain('agiRoomMask');
  });

  it('les pièces sombres du plan donnent leurs rectangles au shader, pièces composées comprises (ADR 0137)', () => {
    const plan = officeFloorPlan();
    const room = plan.rooms.find(item => item.id === 'bureau-2')!;
    const rects = darkRects(plan, plan.rooms.map(item => item === room));
    // Centre and half size on the ground.
    expect(rects).toEqual([room.x + room.width / 2, room.z + room.depth / 2, room.width / 2, room.depth / 2]);
    expect(darkRects(plan)).toEqual([]);
    const shaped = { rooms: [{ ...room, x: 0, z: 0, width: 4, depth: 2, parts: [{ x: 0, z: 2, width: 2, depth: 2 }] }] };
    expect(darkRects(shaped, [true])).toEqual([2, 1, 2, 1, 1, 3, 1, 1]);
    // Bounded: the test is a loop per vertex.
    const many = { rooms: Array.from({ length: MAX_DARK_RECTS + 4 }, (_, index) => ({ ...room, x: index * 3, z: 0, width: 2, depth: 2 })) };
    expect(darkRects(many, many.rooms.map(() => true))).toHaveLength(MAX_DARK_RECTS * 4);
    // The view hands them to the materials with their number.
    const scene = new T.Scene();
    const mesh = new T.Mesh(new T.BoxGeometry(), new T.MeshStandardMaterial());
    scene.add(mesh);
    const mask = new RoomLightMask(shaped, [true]);
    mask.prepare(scene, new T.PerspectiveCamera());
    expect(mesh.material.defines).toMatchObject({ AGI_ROOMS: '', AGI_DARK: 2 });
    expect([...roomMaskUniforms.agiDarkRooms.value]).toEqual([2, 1, 2, 1, 1, 3, 1, 1]);
    expect([...roomMaskUniforms.agiDarkTints.value].map(value => Math.round(value * 100) / 100)).toEqual([DARK_PART, DARK_PART, DARK_PART, DARK_PART, DARK_PART, DARK_PART]);
    mask.dispose();
  });

  it('une pièce en mode d’éclairage teinte son ambiance, sombre ou non (EX-1)', () => {
    const plan = officeFloorPlan();
    const [first, second] = plan.rooms;
    const moded = { rooms: [{ ...first!, light: 'emergency' as const }, { ...second!, light: 'warm' as const }, ...plan.rooms.slice(2)] };
    // A room with a mode is tinted even when it is not dark; a dark room without one is grey.
    const dark = moded.rooms.map((_, index) => index === 2);
    expect(darkRects(moded, dark)).toHaveLength(12);
    const tints = darkTints(moded, dark);
    expect(tints.slice(0, 3)).toEqual([...ROOM_LIGHT_MODES.emergency.tint]);
    expect(tints.slice(3, 6)).toEqual([...ROOM_LIGHT_MODES.warm.tint]);
    expect(tints.slice(6, 9)).toEqual([DARK_PART, DARK_PART, DARK_PART]);
    // The pitch dark mode leaves almost nothing of the ambience.
    expect(Math.max(...ROOM_LIGHT_MODES.dark.tint)).toBeLessThan(0.05);
  });

  it('le correctif baisse l’ambiance d’une pièce sombre et donne son halo à la lampe du robot (ADR 0137)', () => {
    const material = new T.MeshLambertMaterial();
    patchMaterial(material, true, 2);
    expect(material.defines).toMatchObject({ AGI_ROOMS: '', AGI_DARK: 2 });
    const shader = { uniforms: {} as Record<string, unknown>, vertexShader: T.ShaderLib.lambert.vertexShader, fragmentShader: T.ShaderLib.lambert.fragmentShader };
    material.onBeforeCompile(shader as never, {} as never);
    expect(shader.uniforms).toHaveProperty('agiRoomDim');
    expect(shader.uniforms).toHaveProperty('agiDarkRooms');
    expect(shader.uniforms).toHaveProperty('agiDarkTints');
    // Full strength in the game (the work light of the editor sets 0).
    expect(roomMaskUniforms.agiRoomDim.value).toBe(1);
    // Black where no lamp reaches (lot GR-5a, docs/61): it was 0.3.
    expect(DARK_PART).toBe(0);
    // The test is made at the vertices, at the centre of the cell of the decor, just in front of
    // the face; a fragment only multiplies its ambience (tested per fragment, it cost 5 to 15 %
    // of the frame rate in software rendering).
    expect(shader.vertexShader).toContain(`vec3 agiFront = vAgiWorld + inverseTransformDirection( transformedNormal, viewMatrix ) * ${AHEAD.toFixed(2)};
vAgiAmbient = agiAmbientAt( agiFront + mat3( modelMatrix ) * ${CELL_ATTRIBUTE}, agiFront, ${DARK_SLACK} );`);
    // The light of an opening fades from vertex to vertex, never by whole cells (SEUIL-1).
    expect(shader.vertexShader).toContain('abs( agiFrom - vec3( agiSpills[ i ].x');
    expect(shader.vertexShader).toContain(`attribute vec3 ${CELL_ATTRIBUTE};`);
    const test = shader.vertexShader.slice(shader.vertexShader.indexOf('vec3 agiAmbientAt'), shader.vertexShader.indexOf('varying vec3 vAgiAmbient;'));
    expect(test).toContain('vec2 away = abs( p - agiDarkRooms[ i ].xy ) - agiDarkRooms[ i ].zw;');
    expect(test).toContain('float agiInside = step( max( away.x, away.y ), slack );');
    expect(test).toContain('tint = mix( tint, agiDarkTints[ i ], agiInside );');
    expect(test).toContain('return mix( vec3( 1.0 ), tint, agiRoomDim );');
    expect(test).not.toMatch(/texture2D|agiRoomAt|\bif\b/);
    const dim = shader.fragmentShader.slice(shader.fragmentShader.indexOf('#if defined( AGI_DARK ) && defined( RE_IndirectDiffuse )'));
    expect(dim.replace(/\s+/g, ' ')).toContain('irradiance *= agiRoomAmbient;');
    expect(shader.fragmentShader.replace(/\s+/g, ' ')).toContain('#ifdef AGI_DARK_EXACT vec3 agiRoomAmbient = agiAmbientAt( vAgiWorld, vAgiWorld, 0.0 ); #else vec3 agiRoomAmbient = vAgiAmbient; #endif #ifdef AGI_DUCTS agiRoomAmbient = mix( agiRoomAmbient, vec3( 1.0 ), agiInDuct ); #endif');
    // The light of the environment (reflections, Normal and Qualité) follows the ambience, after its maps (GR-5a).
    const end = shader.fragmentShader.indexOf('#include <lights_fragment_end>');
    const before = shader.fragmentShader.slice(0, end).replace(/\s+/g, ' ');
    expect(before).toContain('iblIrradiance *= agiRoomAmbient;');
    expect(before).toContain('radiance *= agiRoomAmbient;');
    expect(before.lastIndexOf('#include <lights_fragment_maps>')).toBeLessThan(before.lastIndexOf('iblIrradiance *= agiRoomAmbient;'));
    // The LEDs of R-01 (GR-5b): a window on the distance to two points, no light of Three.js.
    expect(shader.uniforms).toHaveProperty('agiLed');
    expect(shader.fragmentShader).toContain('vec3 agiToLed = agiLed.xyz - geometryPosition;');
    // The editor does not cut its decor: its materials test per fragment (`exact`), only with dark rooms.
    const exact = new T.MeshLambertMaterial();
    patchMaterial(exact, true, 2, true);
    expect(exact.defines).toEqual({ AGI_ROOMS: '', AGI_DARK: 2, AGI_DARK_EXACT: '' });
    patchMaterial(exact, true, 0, true);
    expect(exact.defines).toEqual({ AGI_ROOMS: '' });
    // A plan without a dark room does not test anything; a room without a plan has neither define.
    const lit = new T.MeshLambertMaterial();
    patchMaterial(lit, true, 0);
    expect(lit.defines).toEqual({ AGI_ROOMS: '' });
    patchMaterial(lit, false, 2);
    expect(lit.defines).toEqual({});
    // The halo: a share of the lamp all around it, a window on the squared distance (no root, no
    // power), in the lamp's room only (the room test comes after it), and no second light.
    const halo = shader.fragmentShader.indexOf(`directLight.color = max( directLight.color, spotLight.color * ( ${HALO.share} * agiNear * agiNear ) );`);
    expect(halo).toBeGreaterThan(0);
    expect(shader.fragmentShader).toContain(`float agiNear = max( 0.0, 1.0 - dot( agiTo, agiTo ) * ${(1 / HALO.range ** 2).toFixed(4)} );`);
    expect(shader.fragmentShader.indexOf('directLight.color *= agiLit( agiSpotRooms[ i ], agiFragmentRoom );')).toBeGreaterThan(halo);
    expect(shader.fragmentShader).not.toContain('getDistanceAttenuation( max(');
    expect(HALO.share).toBeLessThanOrEqual(0.2);
  });

  it('seule la lampe désignée porte un halo ; une salle sans plan garde le correctif, test de pièce éteint', () => {
    const scene = new T.Scene();
    const camera = new T.PerspectiveCamera();
    const head = new T.SpotLight();
    const clue = new T.SpotLight();
    const mesh = new T.Mesh(new T.BoxGeometry(), new T.MeshStandardMaterial());
    scene.add(clue, head, mesh);
    scene.updateMatrixWorld(true);
    const mask = new RoomLightMask(undefined);
    mask.prepare(scene, camera, head);
    expect(mask.patched).toBe(1);
    // Without a plan the room test is not compiled: no define, hence no varying and no texture fetch.
    expect(mesh.material.defines).not.toHaveProperty('AGI_ROOMS');
    expect(roomMaskUniforms.agiRoomOn.value).toBe(0);
    expect([...roomMaskUniforms.agiSpotRooms.value]).toEqual([0, 0.25]);
    mask.prepare(scene, camera);
    expect([...roomMaskUniforms.agiSpotRooms.value]).toEqual([0, 0]);
    mask.dispose();
    // The same material drawn in a room with a plan gets the test, and loses it again without.
    const planned = new RoomLightMask(officeFloorPlan());
    const version = mesh.material.version;
    planned.prepare(scene, camera, head);
    expect(mesh.material.defines).toHaveProperty('AGI_ROOMS');
    expect(mesh.material.version).toBeGreaterThan(version);
    expect(planned.patched).toBe(0);
    const settled = mesh.material.version;
    planned.prepare(scene, camera, head);
    expect(mesh.material.version).toBe(settled);
    planned.dispose();
  });

  it('la lampe du robot qui a son ombre passe les portes ; les LED suivent le robot, éteintes sans lui (GR-5b, GR-5d)', () => {
    const plan = officeFloorPlan();
    const scene = new T.Scene();
    const camera = new T.PerspectiveCamera();
    const head = new T.SpotLight();
    const other = new T.SpotLight();
    // Both inside a room of the plan.
    const [first] = plan.rooms;
    const inside = [first!.x + first!.width / 2, 1, first!.z + first!.depth / 2] as const;
    head.position.set(...inside);
    other.position.set(...inside);
    scene.add(other, head, new T.Mesh(new T.BoxGeometry(), new T.MeshStandardMaterial()));
    scene.updateMatrixWorld(true);
    const mask = new RoomLightMask(plan);
    mask.prepare(scene, camera, head);
    const [kept, lamp] = [...roomMaskUniforms.agiSpotRooms.value];
    expect(kept).toBeGreaterThan(0.5);
    expect(lamp).toBeCloseTo(kept! + 0.25, 6);
    // With its shadow map, the walls stop it: no room cut, the halo kept.
    head.castShadow = true;
    mask.prepare(scene, camera, head);
    // (the renderer puts the lights with a shadow first)
    expect([...roomMaskUniforms.agiSpotRooms.value]).toEqual([0.25, kept]);
    // The LED of the head, in view space, lit only with a robot; its aim turned with the view.
    camera.position.set(0, 0, 5);
    camera.updateMatrixWorld();
    mask.prepare(scene, camera, head, { at: new T.Vector3(1, 0, 0), aim: new T.Vector3(0, 0, -1) });
    expect(roomMaskUniforms.agiLed.value.toArray()).toEqual([1, 0, -5, 1]);
    expect(roomMaskUniforms.agiLedAim.value.toArray().map(value => Math.round(value * 1e6) / 1e6 + 0)).toEqual([0, 0, -1]);
    mask.prepare(scene, camera, head);
    expect(roomMaskUniforms.agiLed.value.w).toBe(0);
    // A faint LED, about a metre (greg, 2026-12-10): the head lamp lights far.
    expect(LEDS.range).toBeGreaterThanOrEqual(0.5);
    expect(LEDS.range).toBeLessThanOrEqual(1);
    mask.dispose();
  });

  it('le test de pièce tient dans des blocs AGI_ROOMS : sans plan, ni variation ni lecture de texture', () => {
    const material = new T.MeshStandardMaterial();
    patchMaterial(material, false);
    expect(material.defines).not.toHaveProperty('AGI_ROOMS');
    const shader = { uniforms: {} as Record<string, unknown>, vertexShader: T.ShaderLib.standard.vertexShader, fragmentShader: T.ShaderLib.standard.fragmentShader };
    material.onBeforeCompile(shader as never, {} as never);
    // Every line that reads the room stands between `#ifdef AGI_ROOMS` and its `#endif`.
    const outside = (source: string) => {
      let depth = 0;
      return source.split('\n').filter(line => {
        const text = line.trim();
        if (depth > 0) {
          if (text.startsWith('#if')) depth++;
          else if (text.startsWith('#endif')) depth--;
          return false;
        }
        // The dark rooms are tested only with a plan: `AGI_DARK` is never defined without `AGI_ROOMS`.
        if (/^#if.*AGI_(ROOMS|DARK)/.test(text)) depth = 1;
        return true;
      }).join('\n');
    };
    for (const source of [shader.vertexShader, shader.fragmentShader]) {
      expect(outside(source)).not.toMatch(/vAgiWorld|agiRoomAt|agiRoomMap|agiFragmentRoom|agiRoomCell/);
    }
    expect(outside(shader.fragmentShader)).toContain('agiNear');
    // The dark rooms (and the dark ducts, GR-11) are read only between `AGI_DARK` (`AGI_DUCTS`) blocks, themselves inside `AGI_ROOMS`.
    const lit = (source: string) => {
      let depth = 0;
      return source.split('\n').filter(line => {
        const text = line.trim();
        if (depth > 0) {
          if (text.startsWith('#if')) depth++;
          else if (text.startsWith('#endif') || (depth === 1 && text === '#else')) depth--;
          return false;
        }
        if (/^#if.*AGI_(DARK|DUCTS)/.test(text)) depth = 1;
        return true;
      }).join('\n');
    };
    for (const source of [shader.vertexShader, shader.fragmentShader]) expect(lit(source)).not.toMatch(/agiDark|agiRoomDim|vAgiAmbient|agiAmbientAt/);
  });
});

describe('pièce sombre testée aux sommets (ADR 0137)', () => {
  it('seules les faces à cheval sur la limite d’une pièce sombre sont découpées', () => {
    // One dark room: x 0…4, z 0…2.
    const across = acrossDark([2, 1, 2, 1]);
    const face = (x0: number, z0: number, x1: number, z1: number) => [[x0, 0, z0], [x1, 0, z0], [x1, 0, z1], [x0, 0, z1]];
    expect(across(face(0, 0, 4, 2), [0, 1, 0])).toBe(false);
    expect(across(face(1, 0.5, 2, 1), [0, 1, 0])).toBe(false);
    expect(across(face(4, 0, 8, 2), [0, 1, 0])).toBe(false);
    expect(across(face(-3, 5, 8, 9), [0, 1, 0])).toBe(false);
    expect(across(face(2, 0, 8, 2), [0, 1, 0])).toBe(true);
    expect(across(face(-6, -6, 6, 6), [0, 1, 0])).toBe(true);
    // A wall face is a segment on the ground: inside, on the limit (it faces one room), across.
    expect(across(face(0.1, 0, 0.1, 2), [1, 0, 0])).toBe(false);
    expect(across(face(0, 0, 0, 2), [1, 0, 0])).toBe(false);
    expect(across(face(0.1, -3, 0.1, 2), [1, 0, 0])).toBe(true);
    // On the limit and longer than the room: the side that faces the dark room is across, the other is out.
    expect(across(face(0, -3, 0, 2), [1, 0, 0])).toBe(true);
    expect(across(face(0, -3, 0, 2), [-1, 0, 0])).toBe(false);
    expect(acrossDark([])(face(0, 0, 4, 2), [0, 1, 0])).toBe(false);
  });

  it.each([['reveil', reveilRoom], ['hangar', hangarRoom]] as const)('« %s » : chaque triangle du décor est tout sombre ou tout éclairé, comme au pixel', (_, build) => {
    const room = build();
    const plan = room.floorPlan!;
    const rects = darkRects(plan, darkRooms(plan, room.entities));
    expect(rects.length).toBeGreaterThan(0);
    const inside = (x: number, z: number, slack = 0) => {
      for (let i = 0; i < rects.length; i += 4) if (Math.abs(x - rects[i]!) <= rects[i + 2]! + slack && Math.abs(z - rects[i + 1]!) <= rects[i + 3]! + slack) return true;
      return false;
    };
    // Painted surfaces ask for a canvas: none here, they stay without a texture.
    vi.stubGlobal('document', { createElement: () => ({ width: 0, height: 0, getContext: () => null }) });
    const kit = new KitLibrary();
    const statics = room.entities.filter(entity => entity.structure && !entity.mechanism);
    const whole = kit.buildStatic(statics).reduce((sum, mesh) => sum + mesh.geometry.getAttribute('position').count, 0);
    const meshes = kit.buildStatic(statics, { maxEdge: 0.5, wanted: acrossDark(rects) });
    let vertices = 0;
    let dark = 0;
    let mixed = 0;
    let wrong = 0;
    for (const mesh of meshes) {
      const position = mesh.geometry.getAttribute('position');
      const normal = mesh.geometry.getAttribute('normal');
      const cell = mesh.geometry.getAttribute(CELL_ATTRIBUTE);
      expect(cell).toBeDefined();
      expect(mesh.geometry.index).toBeNull();
      vertices += position.count;
      for (let triangle = 0; triangle < position.count; triangle += 3) {
        // What the vertex shader computes: the centre of the cell, just in front of the face.
        const flags = [0, 1, 2].map(corner => {
          const vertex = triangle + corner;
          return inside(position.getX(vertex) + cell.getX(vertex) + normal.getX(vertex) * AHEAD, position.getZ(vertex) + cell.getZ(vertex) + normal.getZ(vertex) * AHEAD, DARK_SLACK);
        });
        if (flags[0] !== flags[1] || flags[1] !== flags[2]) mixed++;
        if (flags[0]) dark++;
        // What a fragment in the middle of the triangle would find, away from the limits (a cell is 0.5 m).
        const x = (position.getX(triangle) + position.getX(triangle + 1) + position.getX(triangle + 2)) / 3 + normal.getX(triangle) * AHEAD;
        const z = (position.getZ(triangle) + position.getZ(triangle + 1) + position.getZ(triangle + 2)) / 3 + normal.getZ(triangle) * AHEAD;
        if ((inside(x, z, -0.3) && !flags[0]) || (!inside(x, z, 0.3) && flags[0])) wrong++;
      }
    }
    vi.unstubAllGlobals();
    expect(mixed).toBe(0);
    expect(wrong).toBe(0);
    expect(dark).toBeGreaterThan(0);
    // The cut stays local: the limits of the dark room, not the whole level.
    expect(vertices).toBeGreaterThan(whole);
    expect(vertices).toBeLessThan(whole + 2000);
  });
});

describe('lumière qui déborde par les ouvertures (GR-5c, docs/61)', () => {
  const plan = {
    rooms: [
      { id: 'a', label: 'A', x: 0, z: 0, width: 4, depth: 4 },
      { id: 'b', label: 'B', x: 4, z: 0, width: 4, depth: 4, light: 'warm' as const },
      { id: 'c', label: 'C', x: 0, z: 4, width: 4, depth: 4 },
    ],
    doors: [
      { id: 'ab', x: 4, z: 2, kind: 'passage' as const, width: 0.9, height: 2.1, auto: true },
      { id: 'ac', x: 2, z: 4, kind: 'door' as const, width: 0.9, height: 2.1, auto: true },
    ],
  };

  it('une ouverture entre deux pièces de lumière différente déborde, de la teinte du côté éclairé', () => {
    // A dark (no lamp), B warm and lit, C lit: AB spills warm light into A, AC spills white.
    const found = spills(plan as never, [true, false, false]);
    expect(found).toHaveLength(2);
    expect(found[0]).toMatchObject({ x: 4, z: 2, tint: [1.08, 0.86, 0.62] });
    expect(found[0]).not.toHaveProperty('leaf');
    expect(found[1]).toMatchObject({ x: 2, z: 4, tint: [1, 1, 1], leaf: 'plan-door-ac' });
    // The light goes only into the darker side (A, index + 1), not through the walls around.
    expect(found.map(item => item.room)).toEqual([1, 1]);
    expect(darkRoomIds(plan as never, [true, false, false])).toEqual([1, 2]);
    // Two rooms of the same light: nothing spills.
    expect(spills(plan as never, [false, false, false]).map(item => item.x)).toEqual([4]);
  });

  it('le battant ferme la lumière ; les faces proches de l’ouverture sont découpées', () => {
    const mask = new RoomLightMask(plan as never, [true, false, false]);
    expect(mask.spills).toHaveLength(2);
    expect(mask.openSpills(leaf => leaf === 'plan-door-ac' ? 0.5 : undefined)).toBe(true);
    expect(mask.openSpills(() => 0.5)).toBe(false);
    const cut = acrossDark(mask.dark, undefined, mask.spills);
    const floor = (x: number, z: number) => [[x, 0, z], [x + 0.5, 0, z], [x + 0.5, 0, z + 0.5]];
    // In A (dark) near the passage: cut; far from both openings and inside A: whole.
    expect(cut(floor(3, 1.8), [0, 1, 0])).toBe(true);
    expect(cut(floor(0.1, 0.1), [0, 1, 0])).toBe(false);
    // In the lit rooms beside A the opening changes nothing: with the rooms known, their faces stay whole.
    const known = acrossDark(mask.dark, undefined, mask.spills, mask.ids);
    expect(known(floor(3, 1.8), [0, 1, 0])).toBe(true);
    expect(cut(floor(2, 4.2), [0, 1, 0])).toBe(true);
    expect(known(floor(2, 4.2), [0, 1, 0])).toBe(false);
    expect(known([[-1, 0, 4], [9, 0, 4], [9, 0, 12]], [0, 1, 0])).toBe(false);
    const material = new T.MeshLambertMaterial();
    patchMaterial(material, true, mask.dark.length / 4, false, mask.spills.length);
    expect(material.defines).toMatchObject({ AGI_SPILLS: 2 });
    mask.dispose();
  });
});

describe('intérieur des conduits noir, lumière aux bouches (GR-11, docs/61)', () => {
  // Salle de test « conduit » : un conduit du hall au local, trappe à son premier bout.
  const room = JSON.parse(readFileSync('tests/e2e/fixtures/salles/conduit.json', 'utf8')) as { floorPlan: never; entities: { id: string; position: [number, number, number]; size: [number, number, number]; solid?: boolean; mechanism?: { type: string } }[] };
  const plan = room.floorPlan as { rooms: never[] };
  const entities = room.entities;

  it('chaque côté du conduit est une boîte noire ; chaque bouche sur une pièce éclairée en reçoit la lumière', () => {
    const boxes = ductBoxes(entities as never);
    expect(boxes).toEqual([{ x: 0, z: 0.5, halfX: 0.3, halfZ: 2.5, bottom: 0, top: 0.34, axis: 'z', duct: 'conduit-1' }]);
    const mouths = ductSpills(plan, entities as never, [false, false]);
    expect(mouths).toEqual([
      { x: 0, y: 0.15, z: 3, tint: [1, 1, 1], hatch: 'plan-duct-conduit-1-hatch-1' },
      { x: 0, y: 0.15, z: -2, tint: [1, 1, 1] },
    ]);
    // Une bouche sur une pièce sombre n'apporte rien.
    expect(ductSpills(plan, entities as never, [true, true])).toEqual([]);
    // Un conduit éclairé par ses propres bandeaux n'est pas noir.
    expect(ductBoxes([...entities, { id: 'plan-duct-conduit-1-light-1', position: [0, 0.3, 0.5], size: [0.1, 0.03, 1], solid: false }] as never)).toEqual([]);
    // Un bout fermé par une pièce pleine du conduit (bouchon) n'est pas une bouche.
    const capped = [...entities, { id: 'plan-duct-conduit-1-8', position: [0, 0.17, -2.025], size: [0.7, 0.34, 0.05], solid: true }];
    expect(ductSpills(plan, capped as never, [false, false]).map(item => item.z)).toEqual([3]);
  });

  it('sans pièce sombre, le conduit active son test ; la trappe ferme sa bouche', () => {
    const mask = new RoomLightMask(plan as never, [false, false], false, entities as never);
    expect(mask.dark).toHaveLength(0);
    expect(mask.ducts).toHaveLength(1);
    const material = new T.MeshLambertMaterial();
    const scene = new T.Scene();
    scene.add(new T.Mesh(new T.BoxGeometry(), material));
    const camera = new T.PerspectiveCamera();
    camera.updateMatrixWorld();
    mask.prepare(scene, camera);
    expect(material.defines).toMatchObject({ AGI_DUCTS: 1, AGI_DUCT_SPILLS: 2 });
    expect(material.defines).not.toHaveProperty('AGI_DARK');
    expect(roomMaskUniforms.agiDucts.value).toHaveLength(12);
    const hatch = mask.ductSpills.findIndex(item => item.hatch);
    expect(roomMaskUniforms.agiDuctSpills.value[hatch * 4 + 3]).toBe(0);
    expect(mask.openSpills(leaf => leaf === 'plan-duct-conduit-1-hatch-1' ? 1 : undefined)).toBe(true);
    expect(roomMaskUniforms.agiDuctSpills.value[hatch * 4 + 3]).toBe(1);
    mask.dispose();
    // Sans conduit ni pièce sombre : rien n'est compilé.
    const plain = new RoomLightMask({ rooms: plan.rooms } as never, [false, false]);
    const other = new T.MeshLambertMaterial();
    const lone = new T.Scene();
    lone.add(new T.Mesh(new T.BoxGeometry(), other));
    plain.prepare(lone, camera);
    expect(other.defines).not.toHaveProperty('AGI_DARK');
    expect(other.defines).not.toHaveProperty('AGI_DUCTS');
    plain.dispose();
  });

  it('seuls les fragments au-dessus d’un conduit testent ses boîtes, au pixel : le décor n’est pas découpé pour lui', () => {
    const boxes = ductBoxes(entities as never);
    const grid = roomGrid(plan as never, boxes);
    // Au-dessus du conduit : la pièce, plus le repère du conduit ; la pièce reste lue sans lui.
    const at = (x: number, z: number) => grid.data[Math.floor((z - grid.z) / grid.cell) * grid.columns + Math.floor((x - grid.x) / grid.cell)]!;
    expect(at(0, 1)).toBe(1 + DUCT_CELL);
    expect(gridRoom(grid, 0, 1)).toBe(1);
    expect(at(-2, 1)).toBe(1);
    expect(gridRoom(grid, 0, -1)).toBe(2);
    const material = new T.MeshLambertMaterial();
    patchMaterial(material, true, 0, false, 0, 1, 2);
    const shader = { uniforms: {} as Record<string, unknown>, vertexShader: T.ShaderLib.lambert.vertexShader, fragmentShader: T.ShaderLib.lambert.fragmentShader };
    material.onBeforeCompile(shader as never, {} as never);
    expect(shader.fragmentShader).toContain(`if ( agiFragmentCell > ${DUCT_CELL - 0.5} ) {`);
    expect(shader.fragmentShader).toContain('irradiance = irradiance * agiDuctAmbient + agiDuctGlow;');
    // Ni le soleil ni les reflets de la pièce n'y entrent.
    expect(shader.fragmentShader).toMatch(/getDirectionalLightInfo[^;]*;\s*#if defined\( AGI_ROOMS \) && defined\( AGI_DUCTS \)\s*directLight\.color \*= agiOpenAir;/);
    expect(shader.fragmentShader).toContain('radiance *= agiOpenAir;');
    // Les lampes des pièces s'arrêtent à la paroi ; la lampe du robot (son halo) passe.
    expect(shader.fragmentShader).toContain('if ( agiSpotRooms[ i ] > 0.5 && fract( agiSpotRooms[ i ] ) < 0.1 ) {');
    expect(shader.vertexShader).not.toContain('agiInDuctAt');
  });
});

describe('étages tenus à part (GR-12, docs/61 § 11)', () => {
  // Deux pièces l'une au-dessus de l'autre : en bas éclairée, en haut sombre, une porte à chaque étage.
  const plan = {
    height: 2.6,
    storeys: [{ label: 'Rez-de-chaussée' }, { label: 'Étage 1' }],
    rooms: [
      { id: 'bas', label: 'Bas', x: 0, z: 0, width: 4, depth: 4 },
      { id: 'cote', label: 'Côté', x: 4, z: 0, width: 4, depth: 4, light: 'warm' as const },
      { id: 'haut', label: 'Haut', x: 0, z: 0, width: 4, depth: 4, storey: 1 },
    ],
    doors: [
      { id: 'p0', x: 4, z: 2, kind: 'passage' as const, width: 0.9, height: 2.1, auto: true },
    ],
  };

  it('la grille garde chaque étage dans ses rangées ; une hauteur dit l’étage', () => {
    const grid = roomGrid(plan as never);
    expect(grid.fold.levels).toEqual([2.76 - STOREY_SLACK]);
    expect(grid.fold.stride).toBeGreaterThanOrEqual(5);
    expect(gridRoom(grid, 2, 2, 0)).toBe(1);
    expect(gridRoom(grid, 2, 2, 1.5)).toBe(1);
    expect(gridRoom(grid, 2, 2, 2.6)).toBe(1);
    expect(gridRoom(grid, 2, 2, 2.76)).toBe(3);
    expect(gridRoom(grid, 2, 2, 4)).toBe(3);
    // À l'étage, rien au-dessus de la pièce voisine du bas.
    expect(gridRoom(grid, 6, 2, 3)).toBe(0);
    expect(gridRoom(grid, 6, 2, 1)).toBe(2);
    // La hauteur d'un étage est celle du plan (écrite deux fois : le jeu ne charge pas l'éditeur).
    const tall = { ...plan, storeys: [...plan.storeys, { label: 'Étage 2' }], rooms: [...plan.rooms, { id: 'grand', label: 'G', x: 0, z: 0, width: 2, depth: 2, height: 3.4, raise: 0.3 }, { id: 'h2', label: 'H2', x: 0, z: 0, width: 2, depth: 2, storey: 2 }] };
    for (const storey of [1, 2]) expect(storeyFloor(tall as never, storey)).toBe(storeyElevation(tall as never, storey));
    // Une salle d'un étage : rien ne bouge.
    expect(roomGrid({ rooms: plan.rooms.slice(0, 2) } as never).fold).toEqual({ levels: [], stride: 0 });
  });

  it('une pièce sombre à l’étage n’assombrit pas celle du dessous ; la porte du bas déborde en bas', () => {
    const grid = roomGrid(plan as never);
    const rects = darkRects(plan as never, [false, false, true], grid.fold);
    // Le haut (sombre) et le côté (teinté) : le haut est déplacé d'un pas.
    expect(rects).toEqual([6, 2, 2, 2, 2, 2 + grid.fold.stride, 2, 2]);
    const found = spills(plan as never, [false, false, true], grid.fold);
    expect(found).toHaveLength(1);
    expect(found[0]).toMatchObject({ x: 4, z: 2 });
  });

  it('le dessin est coupé sous l’étage du dessus tant que le robot est dessous', () => {
    const mask = new RoomLightMask(plan as never, [false, false, true]);
    expect(mask.storeyed).toBe(true);
    expect(mask.cutAbove(0)).toBeCloseTo(2.755, 3);
    expect(mask.cutAbove(1.5)).toBeCloseTo(2.755, 3);
    // Sur les dernières marches, puis à l'étage : plus rien au-dessus.
    expect(mask.cutAbove(2)).toBeUndefined();
    expect(mask.cutAbove(2.76)).toBeUndefined();
    mask.dispose();
    const single = new RoomLightMask({ rooms: plan.rooms.slice(0, 2) } as never, []);
    expect(single.storeyed).toBe(false);
    expect(single.cutAbove(0)).toBeUndefined();
    single.dispose();
  });

  it('les shaders lisent la grille à l’étage du point', () => {
    const material = new T.MeshLambertMaterial();
    patchMaterial(material, true, 1);
    const shader = { uniforms: {} as Record<string, unknown>, vertexShader: T.ShaderLib.lambert.vertexShader, fragmentShader: T.ShaderLib.lambert.fragmentShader };
    material.onBeforeCompile(shader as never, {} as never);
    expect(shader.uniforms).toHaveProperty('agiStoreys');
    expect(shader.vertexShader).toContain('vec2 p = agiFlat( at ).xz;');
    expect(shader.fragmentShader).toContain('vec2 uv = ( agiFlat( p ).xz - agiRoomBox.xy ) / agiRoomBox.zw;');
    // Déclaré une fois par shader, quel que soit le morceau qui le demande d'abord.
    expect(shader.fragmentShader).toContain('#ifndef AGI_FLAT\n#define AGI_FLAT\nuniform vec4 agiStoreys;');
  });
});
