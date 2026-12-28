import * as T from 'three';
import { describe, expect, it } from 'vitest';
import { followPlan, planLights } from '../src/content/light-budget';
import { LAMP_UP, lampFalloff, lampGain, lampRange, SPOT_PENUMBRA, visualAngle, visualRange } from '../src/content/light-shape';
import { createClosedRoom } from '../src/content/room-builder';
import { type Entity } from '../src/content/room';
import { roomSchema } from '../src/content/room-migrations';
import { FIXED_DECAY, FIXED_GRID, reachedByLamps, patchFixedLights, patchScene, writeFixedLights } from '../src/rendering/fixed-lights';
import { RoomLights } from '../src/rendering/room-lights';
import { World } from '../src/runtime/world';

const plain = { clue: false, wantsShadow: false };
const shadowed = { clue: false, wantsShadow: true };
const clue = { clue: true, wantsShadow: true };

describe('plan de lumière : le chemin fixe (ADR 0056)', () => {
  it('Éco : une lampe sans ombre ne prend aucun créneau dynamique et n’est jamais éteinte par le budget ; Normal dessine comme Qualité (ADR 0149)', () => {
    const plan = planLights([plain, plain, plain, plain], 'eco', true);
    expect(plan.enabled).toEqual([false, false, false, false]);
    expect(plan.fixed).toEqual([true, true, true, true]);
    expect(plan.culled).toBe(0);
    expect(planLights([plain, plain, plain, plain], 'normal', true)).toEqual(planLights([plain, plain, plain, plain], 'fluid', true));
  });

  it('les lampes à ombre gardent les créneaux dynamiques, que les lampes sans ombre ne leur prennent plus', () => {
    // Normal (the image of Qualité, ADR 0149): five room lights beside the head lamp, the plain
    // lamps per pixel too; only those asking for a shadow cast one.
    const normal = planLights([plain, plain, shadowed, shadowed], 'normal', false);
    expect(normal.enabled).toEqual([true, true, true, true]);
    expect(normal.casting).toEqual([false, false, true, true]);
    expect(normal.fixed).toEqual([false, false, false, false]);
    // Éco: one room light, one shadow; the second lamp that asks for a shadow is lit without one.
    const eco = planLights([plain, shadowed, shadowed], 'eco', false);
    expect(eco.enabled).toEqual([false, true, false]);
    expect(eco.casting).toEqual([false, true, false]);
    expect(eco.fixed).toEqual([true, false, true]);
    expect(eco.culled).toBe(0);
  });

  it('Qualité garde ses reflets : par pixel dans son budget, le reste par le chemin fixe', () => {
    const lights = Array.from({ length: 8 }, () => plain);
    const plan = planLights(lights, 'fluid', true);
    expect(plan.enabled.filter(Boolean).length).toBe(5);
    expect(plan.fixed).toEqual([false, false, false, false, false, true, true, true]);
    expect(plan.culled).toBe(0);
  });

  it('un spot d’indice n’est jamais sur le chemin fixe ; toutes les autres lampes y ont leur place, sans limite (docs/209)', () => {
    const lights = [clue, ...Array.from({ length: 200 }, () => plain)];
    const plan = planLights(lights, 'eco', false);
    expect(plan.enabled[0]).toBe(true);
    expect(plan.casting[0]).toBe(true);
    expect(plan.fixed[0]).toBe(false);
    expect(plan.fixed.slice(1).every(Boolean)).toBe(true);
    expect(plan.culled).toBe(0);
    // A lamp is never both a dynamic light and a fixed one.
    for (const profile of ['eco', 'normal', 'fluid'] as const) {
      const mixed = planLights([clue, plain, shadowed, plain, shadowed, plain, plain, plain, shadowed], profile, true);
      mixed.enabled.forEach((on, index) => expect(on && mixed.fixed[index]).toBe(false));
    }
  });

  it('vue d’édition : sans chemin fixe, le plan est celui d’avant (budget par pixel, lampes en trop éteintes)', () => {
    const lights = [plain, plain, plain, shadowed];
    const normal = planLights([...lights, plain, plain], 'normal', false, 'budget', false);
    // Five room lights beside the head lamp, in the order of the room; nothing at the vertices.
    expect(normal.enabled).toEqual([true, true, true, true, true, false]);
    expect(normal.fixed.some(Boolean)).toBe(false);
    expect(normal.culled).toBe(1);
    const eco = planLights(lights, 'eco', false, 'budget', false);
    expect(eco.enabled).toEqual([true, false, false, false]);
    expect(eco.fixed.some(Boolean)).toBe(false);
    expect(eco.culled).toBe(3);
  });

  it('R-01 change de pièce : les lumières par pixel changent de lampe, celles qui restent sont toutes éclairées au sommet', () => {
    const lights = Array.from({ length: 20 }, () => ({ ...shadowed, group: 'point|true' }));
    const base = planLights(lights, 'normal', false);
    const next = followPlan(lights, base, lights.map((_, index) => lights.length - index));
    expect(next.enabled.filter(Boolean).length).toBe(base.enabled.filter(Boolean).length);
    expect(next.enabled.at(-1)).toBe(true);
    next.fixed.forEach((fixed, index) => expect(fixed).toBe(!next.enabled[index]));
    // The editor's view has no fixed path: a swap gives none.
    const edit = planLights(lights, 'normal', false, 'budget', false);
    expect(followPlan(lights, edit, lights.map((_, index) => -index)).fixed.some(Boolean)).toBe(false);
  });
});

/** A standard material patched and compiled against the real Three.js shader. */
function compiled() {
  const material = new T.MeshStandardMaterial();
  expect(patchFixedLights(material)).toBe(true);
  expect(patchFixedLights(material)).toBe(false);
  const shader = { uniforms: {} as Record<string, { value: unknown }>, vertexShader: T.ShaderLib.standard.vertexShader, fragmentShader: T.ShaderLib.standard.fragmentShader };
  material.onBeforeCompile(shader as never, {} as never);
  return { material, shader };
}

type Compiled = ReturnType<typeof compiled>['shader'];
/** The table of the lamps the shaders read, and one of its texels. */
const table = (shader: Compiled) => shader.uniforms.agiFixedLamps!.value as T.DataTexture;
const texel = (shader: Compiled, column: number, row: number) => [...(table(shader).image.data as Float32Array).slice((row * 4 + column) * 4, (row * 4 + column) * 4 + 4)];

describe('chemin fixe : correctif des matériaux éclairés', () => {
  it('calcule la lumière au sommet et l’ajoute au diffus, dans le shader de Three.js tel qu’installé', () => {
    const { material, shader } = compiled();
    expect(shader.vertexShader).toContain('vAgiFixed = agiFixedLight( agiFixedWorld.xyz, inverseTransformDirection( transformedNormal, viewMatrix ), agiFixedWorld.xyz + mat3( modelMatrix ) * agiFixedCell );');
    expect(shader.vertexShader).toContain('attribute vec3 agiFixedCell;');
    expect(shader.vertexShader).toContain('for ( int i = 0; i < everywhere + own.y; i ++ )');
    expect(shader.fragmentShader).toContain('reflectedLight.directDiffuse += vAgiFixed * BRDF_Lambert( material.diffuseColor );\n#endif\n#include <lights_fragment_maps>');
    // Inside a duct (GR-11), the lamps lit at the vertices do not reach either.
    expect(shader.fragmentShader).toContain('reflectedLight.directDiffuse += vAgiFixed * agiOpenAir * BRDF_Lambert( material.diffuseColor );');
    // One program for the patched materials, another for the others.
    expect(material.customProgramCacheKey()).toContain('agiFixedLights');
    // Nothing per pixel but the sum: no lamp loop in the fragment shader.
    expect(shader.fragmentShader).not.toContain('agiFixedCount');
  });

  it('les trois matériaux éclairés ont les points d’ancrage ; les autres ne sont pas touchés', () => {
    for (const name of ['standard', 'physical', 'lambert', 'phong'] as const) {
      const shader = T.ShaderLib[name];
      expect(shader.vertexShader).toContain('#include <project_vertex>');
      expect(shader.vertexShader).toContain('#include <common>');
      expect(shader.fragmentShader).toContain('#include <lights_fragment_maps>');
    }
    expect(patchFixedLights(new T.MeshBasicMaterial())).toBe(false);
    expect(patchFixedLights(new T.LineBasicMaterial())).toBe(false);
    const scene = new T.Scene();
    const shared = new T.MeshStandardMaterial();
    scene.add(new T.Mesh(new T.BoxGeometry(), shared), new T.Mesh(new T.BoxGeometry(), [shared, new T.MeshLambertMaterial()]), new T.Mesh(new T.BoxGeometry(), new T.MeshBasicMaterial()));
    expect(patchScene(scene)).toBe(2);
    expect(patchScene(scene)).toBe(0);
  });

  it('même atténuation et même cône que les lumières de Three.js', () => {
    const chunk = T.ShaderChunk.lights_pars_begin;
    // The formulas the vertex code repeats: a Three.js that changes them fails here.
    expect(chunk).toContain('float distanceFalloff = 1.0 / max( pow( lightDistance, decayExponent ), 0.01 );');
    expect(chunk).toContain('distanceFalloff *= pow2( saturate( 1.0 - pow4( lightDistance / cutoffDistance ) ) );');
    expect(chunk).toContain('return smoothstep( coneCosine, penumbraCosine, angleCosine );');
    const { shader } = compiled();
    expect(shader.vertexShader).toContain(`max( pow( away, ${FIXED_DECAY.toFixed(1)} ), 0.01 )`);
    expect(shader.vertexShader).toContain('smoothstep( cone.w, color.w, dot( - toLight, cone.xyz ) )');
    // A dynamic lamp and a fixed one decay alike.
    expect(new T.PointLight('#fff', 1, 6, FIXED_DECAY).decay).toBe(FIXED_DECAY);
  });

  it('une lampe de pièce éclaire en douceur : ni disque blanc tout près, ni bord net au bout (LUMIERE-3)', () => {
    const range = 3;
    const at = (distance: number) => lampGain(range) * lampFalloff(distance, lampRange(range));
    // Before, twenty times the light of the floor at 20 cm; now it never passes four times it.
    const brightest = Math.max(...Array.from({ length: 60 }, (_, step) => at(0.05 * (step + 1))));
    expect(brightest / at(2.5)).toBeLessThan(4);
    expect(at(0.1)).toBeLessThan(brightest);
    expect(at(lampRange(range))).toBe(0);
    // The end fades: under 1 % of the brightest in the last tenth.
    expect(at(lampRange(range) * 0.95) / brightest).toBeLessThan(0.01);
  });

  it('range les lampes allumées par pièce : un sommet ne lit que celles de la sienne, et celles hors des pièces (docs/209)', () => {
    const { shader } = compiled();
    const lamp = (x: number, power: number, room = 0) => ({ position: new T.Vector3(x, 2, 0), color: new T.Color(power, power, power), range: 6, room });
    writeFixedLights([lamp(1, 0), lamp(2, 3, 2), lamp(3, 0, 1), lamp(4, 5, 1), lamp(5, 1), lamp(6, 1, 2.4)]);
    expect(shader.uniforms.agiFixedCount!.value).toBe(4);
    expect(shader.uniforms.agiFixedCommon!.value).toBe(1);
    // Rooms 0, 1, 2 in turn; the order of the level inside a room.
    expect([0, 1, 2, 3].map(row => texel(shader, 0, row)[0])).toEqual([5, 4, 2, 6]);
    // The fourth column: first lamp and count of a room; a room without a lamp has none.
    expect([0, 1, 2, 3].map(room => texel(shader, 3, room).slice(0, 2))).toEqual([[0, 1], [1, 1], [2, 2], [0, 0]]);
    // A spot gives its cone, a point lamp the « no cone » mark, a strip of a duct its own.
    expect(texel(shader, 1, 1)[3]).toBe(-2);
    expect(texel(shader, 1, 3)[3]).toBe(-3);
    writeFixedLights([{ ...lamp(0, 1), spot: { axis: new T.Vector3(0, -1, 0), coneCos: 0.8, penumbraCos: 0.9 }, room: 2 }]);
    expect([...texel(shader, 1, 0), texel(shader, 2, 0)[3]!].map(value => Number(value.toFixed(4)))).toEqual([0, -1, 0, 0.8, 0.9]);
    writeFixedLights([]);
    expect(shader.uniforms.agiFixedCount!.value).toBe(0);
    expect(texel(shader, 3, 2)).toEqual([0, 0, 0, 0]);
  });

  it('la table grandit avec le niveau, sans rien recompiler ; la même liste ne la renvoie pas', () => {
    const { shader } = compiled();
    const many = Array.from({ length: 300 }, (_, index) => ({ position: new T.Vector3(index, 2, 0), color: new T.Color(1, 1, 1), range: 6, room: 1 + index % 100 }));
    writeFixedLights(many);
    expect(shader.uniforms.agiFixedCount!.value).toBe(300);
    expect(table(shader).image.height).toBeGreaterThanOrEqual(300);
    expect(texel(shader, 3, 100).slice(0, 2)).toEqual([297, 3]);
    const { version } = table(shader);
    writeFixedLights(many);
    expect(table(shader).version).toBe(version);
    writeFixedLights([]);
  });
});

const light = (id: string, kind: 'point' | 'spot', shadows: boolean, x = 0, on = true): Entity => ({
  id, label: id, position: [x, 2.3, 0], size: [0.3, 0.1, 0.3], color: '#fff4e0', solid: false,
  mechanism: { type: 'light', kind, style: kind === 'spot' ? 'spot' : 'bulb', intensity: 4, range: 6, angle: 0.5, yaw: 0, pitch: -Math.PI / 2, on, shadows },
} as Entity);

function room(...extra: Entity[]) {
  const shell = createClosedRoom('fixes', 'Lampes fixes', { width: 6, depth: 6, height: 2.6 });
  const world = new World(roomSchema.parse({ ...shell, entities: [...shell.entities, ...extra] }));
  const scene = new T.Scene();
  return { lights: new RoomLights(scene, world), scene, world };
}
const visibleLights = (scene: T.Scene) => scene.children.filter(child => (child as T.Light).isLight && child.visible).length;

describe('lampes de la salle sur le chemin fixe', () => {
  it('Éco : aucune lumière Three.js pour une lampe sans ombre, toutes allumées ; Normal et Qualité ne gardent par pixel que le spot (LUMIERE-3)', () => {
    const { lights, scene, world } = room(light('a', 'point', false, -1), light('b', 'point', false, 1), light('c', 'spot', false, 2));
    const { shader } = compiled();
    lights.setBudget('eco', true);
    lights.update(world);
    expect(visibleLights(scene)).toBe(0);
    expect(lights.fixedCount).toBe(3);
    expect(lights.culled).toBe(0);
    lights.prepare(scene);
    expect(shader.uniforms.agiFixedCount!.value).toBe(3);
    lights.setBudget('normal', true);
    lights.update(world);
    expect(visibleLights(scene)).toBe(1);
    expect(lights.fixedCount).toBe(2);
    lights.setBudget('fluid', true);
    lights.update(world);
    expect(visibleLights(scene)).toBe(1);
    expect(lights.fixedCount).toBe(2);
    lights.prepare(scene);
    expect(shader.uniforms.agiFixedCount!.value).toBe(2);
    lights.setBudget('eco', true);
    expect(lights.fixable.length).toBe(3);
  });

  it('vue d’édition : les lampes restent des lumières du moteur de rendu, rien n’est à découper', () => {
    const { lights, scene, world } = room(light('a', 'point', false, -1), light('b', 'point', false, 1));
    lights.setBudget('normal', true, 'budget', false);
    lights.update(world);
    expect(visibleLights(scene)).toBe(2);
    expect(lights.fixedCount).toBe(0);
    expect(lights.fixable).toEqual([]);
  });

  it('vue d’édition : les lampes de l’auteur suivent la vue, celles du bout du niveau s’allument aussi (docs/209)', () => {
    const { lights, scene, world } = room(...Array.from({ length: 20 }, (_, index) => light(`l${index}`, 'point', false, index)));
    const lit = () => scene.children.filter(child => (child as T.Light).isLight && child.visible).map(child => child.position.x).sort((a, b) => a - b);
    lights.setBudget('normal', true, 'budget', false);
    lights.update(world);
    lights.follow([19, 2, 0]);
    expect(lit()).toEqual([15, 16, 17, 18, 19]);
    lights.follow([0, 2, 0]);
    expect(lit()).toEqual([0, 1, 2, 3, 4]);
  });

  it('une lampe éteinte quitte la table sans rien compiler ; rallumée, elle y revient', () => {
    const { lights, scene, world } = room(light('a', 'point', false, -1), light('b', 'point', false, 1, false));
    const { shader } = compiled();
    lights.setBudget('eco', true);
    expect(lights.update(world)).toBe(true);
    lights.prepare(scene);
    // Two lamps on the fixed path, one of them lit.
    expect(lights.fixedCount).toBe(2);
    expect(shader.uniforms.agiFixedCount!.value).toBe(1);
    // Colour times candela (4 × 9 for a point lamp), brought to the soft law (`lampGain`).
    expect(texel(shader, 2, 0)[0]).toBeCloseTo(new T.Color('#fff4e0').r * 36 * lampGain(6), 5);
    expect(lights.update(world)).toBe(false);
    // The editor's « everything lit » preview lights the second one.
    expect(lights.update(world, true)).toBe(true);
    lights.prepare(scene);
    expect(shader.uniforms.agiFixedCount!.value).toBe(2);
  });

  it('l’ombre douce du robot s’étire à l’opposé d’une lampe du chemin fixe ; un spot d’indice seul ne fait rien couper', () => {
    const { lights, world } = room(light('a', 'point', false, -2));
    lights.setBudget('eco', false);
    lights.update(world);
    const towards = lights.towardsNearestLit([1, 0, 0])!;
    expect(towards.x).toBeLessThan(0);
    expect(towards.y).toBeGreaterThan(0);
    const clueOnly = room(light('clue', 'spot', true)).lights;
    clueOnly.setBudget('eco', false);
    expect(clueOnly.fixable).toEqual([]);
    const none = room().lights;
    none.setBudget('normal', true);
    expect(none.fixable).toEqual([]);
  });

  it('le spot donne son axe et son cône comme le fait le moteur de rendu', () => {
    const { lights, scene, world } = room(light('s', 'spot', false, 0));
    const { shader } = compiled();
    lights.setBudget('eco', true);
    lights.update(world);
    lights.prepare(scene);
    // Pitch −90°: straight down.
    expect(texel(shader, 1, 0)[1]).toBeCloseTo(-1, 5);
    // The visual shape, wider than the logical one (range 6, half-angle 0.5): the same as the
    // light of the renderer it stands for (content/light-shape.ts).
    const reference = scene.children.find(child => (child as T.SpotLight).isSpotLight) as T.SpotLight;
    // Single precision, as the shader reads them (the vectors of before were sent the same way).
    const [range, cone, full] = [texel(shader, 0, 0)[3], texel(shader, 1, 0)[3], texel(shader, 2, 0)[3]];
    expect(range).toBe(Math.fround(reference.distance));
    expect(range).toBeCloseTo(visualRange(6), 5);
    expect(cone).toBeCloseTo(Math.cos(reference.angle), 6);
    expect(cone).toBeCloseTo(Math.cos(visualAngle(0.5, SPOT_PENUMBRA)), 6);
    expect(full).toBeCloseTo(Math.cos(reference.angle * (1 - reference.penumbra)), 6);
    expect(full!).toBeGreaterThan(cone!);
  });
});

describe('cells of the cut decor', () => {
  const lamp = (y: number, range: number) => ({ position: new T.Vector3(0, y, 0), range, up: LAMP_UP });
  /** A floor of 8 m, facing the lamp. */
  const floor = [[-4, 0, -4], [4, 0, -4], [-4, 0, 4], [4, 0, 4]];

  it('are larger far from the lamps, and never smaller than the grid', () => {
    expect(reachedByLamps([lamp(0.8, 4)])(floor, [0, 1, 0])).toBe(FIXED_GRID);
    expect(reachedByLamps([lamp(5, 12)])(floor, [0, 1, 0])).toBeGreaterThanOrEqual(1);
    expect(reachedByLamps([lamp(5, 12), lamp(0.8, 4)])(floor, [0, 1, 0])).toBe(FIXED_GRID);
    expect(reachedByLamps([lamp(5, 12)])(floor, [0, -1, 0])).toBe(false);
  });

  it('keep the light between two vertices within 5 % of its brightest', () => {
    for (const [height, range] of [[2.5, 6], [3, 8], [5, 12], [8, 16]] as const) {
      const cell = reachedByLamps([lamp(height, range)])(floor, [0, 1, 0]) as number;
      const light = (x: number, z: number) => {
        const away = Math.hypot(x, height, z);
        return lampFalloff(away, range) * height / away;
      };
      let worst = 0;
      for (let x = -4; x < 4; x += cell / 2) for (let z = -4; z < 4; z += cell / 2) {
        const between = (light(x, z) + light(x + cell, z) + light(x, z + cell) + light(x + cell, z + cell)) / 4;
        worst = Math.max(worst, Math.abs(between - light(x + cell / 2, z + cell / 2)));
      }
      expect(worst / light(0, 0), `${height} m`).toBeLessThan(0.05);
    }
  });
});
