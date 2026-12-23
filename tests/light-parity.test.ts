import { readFileSync } from 'node:fs';
import * as T from 'three';
import { describe, expect, it } from 'vitest';
import { HEAD_LAMP_PENUMBRA, LAMP_CORE, lampFalloff, lampRange, RANGE_SHARE, SPOT_PENUMBRA, coneFade, rangeWindow, visualAngle, visualRange } from '../src/content/light-shape';
import { createClosedRoom } from '../src/content/room-builder';
import { type Entity } from '../src/content/room';
import { roomSchema } from '../src/content/room-migrations';
import { RoomLights } from '../src/rendering/room-lights';
import { ROBOT_LAMP, illumination, lightEmitter, type Emitter } from '../src/runtime/lighting';
import { World } from '../src/runtime/world';

/**
 * Parity of light between the logic and the image (docs/engine/23, ADR 0057), on the model of
 * `optics-parity`: the logic decides from geometry alone; the image must show light where the
 * logic says « lit », and must not show full light where it says « unlit ».
 */

const lamp = (id: string, kind: 'point' | 'spot', angle = 0.6, range = 6): Entity => ({
  id, label: id, position: [0, 2, 0], size: [0.3, 0.1, 0.3], color: '#fff4e0', solid: false,
  mechanism: { type: 'light', kind, style: kind === 'spot' ? 'spot' : 'bulb', intensity: 4, range, angle, yaw: 0, pitch: -Math.PI / 2, on: true, shadows: false },
});

/** The shape the renderer is given for a lamp of the room. */
function rendered(entity: Entity) {
  const shell = createClosedRoom('parite', 'Parité', { width: 12, depth: 12, height: 2.6 });
  const room = roomSchema.parse({ ...shell, entities: [...shell.entities, entity] });
  const scene = new T.Scene();
  new RoomLights(scene, new World(room));
  return scene.children.find(child => (child as T.Light).isLight) as T.PointLight | T.SpotLight;
}

/** Share of the lamp's light the image keeps at a point: range window times cone fade. */
function shown(light: T.PointLight | T.SpotLight, emitter: Emitter, point: [number, number, number]) {
  const delta = point.map((value, axis) => value - emitter.origin[axis]!);
  const distance = Math.hypot(...delta);
  // A point lamp (LUMIERE-3): the window of `lampFalloff`, without its core.
  let share = (light as T.PointLight).isPointLight
    ? lampFalloff(distance, light.distance) * (distance ** 2 + (LAMP_CORE * light.distance) ** 2) / distance
    : rangeWindow(distance, light.distance);
  if (emitter.cone && (light as T.SpotLight).isSpotLight) {
    const spot = light as T.SpotLight;
    const cos = delta.reduce((sum, value, axis) => sum + value * emitter.cone!.direction[axis]!, 0) / distance;
    share *= coneFade(Math.acos(Math.min(1, Math.max(-1, cos))), spot.angle, spot.penumbra);
  }
  return share;
}

/** Points all around a lamp at [0, 2, 0], out to beyond its visual range. */
function samples(range: number) {
  const points: [number, number, number][] = [];
  for (let radius = 0.25; radius <= range * 1.4; radius += range / 24) {
    for (let polar = 0; polar <= Math.PI; polar += Math.PI / 48) {
      for (const turn of [0, 1.3, 2.9]) points.push([Math.sin(polar) * Math.cos(turn) * radius, 2 - Math.cos(polar) * radius, Math.sin(polar) * Math.sin(turn) * radius]);
    }
  }
  return points;
}
const open = () => 1;

describe('parité d’éclairage entre la logique et l’image', () => {
  it('au bord logique du cône, il reste la moitié de la lumière ; au bout de la portée logique, un tiers', () => {
    for (const penumbra of [SPOT_PENUMBRA, HEAD_LAMP_PENUMBRA]) {
      for (const angle of [0.1, 0.3, 0.5, 0.8]) {
        expect(coneFade(angle, visualAngle(angle, penumbra), penumbra)).toBeCloseTo(0.5, 6);
        // Wider than the logical cone, never by more than the whole penumbra.
        expect(visualAngle(angle, penumbra)).toBeGreaterThan(angle);
        expect(visualAngle(angle, penumbra)).toBeLessThanOrEqual(angle / (1 - penumbra) + 1e-9);
        // Full light well inside, none beyond the visual cone.
        expect(coneFade(angle * 0.5, visualAngle(angle, penumbra), penumbra)).toBeCloseTo(1, 6);
        expect(coneFade(visualAngle(angle, penumbra) + 0.01, visualAngle(angle, penumbra), penumbra)).toBe(0);
      }
    }
    for (const range of [1, 4, 6, 20]) {
      expect(rangeWindow(range, visualRange(range))).toBeCloseTo((1 - RANGE_SHARE ** 4) ** 2, 9);
      expect(rangeWindow(visualRange(range), visualRange(range))).toBe(0);
    }
    expect((1 - RANGE_SHARE ** 4) ** 2).toBeGreaterThan(0.3);
    // The renderer takes no cone wider than a half-space: a very wide spot keeps what it can.
    expect(visualAngle(1.5, SPOT_PENUMBRA)).toBeLessThan(Math.PI / 2);
    expect(coneFade(1.5, visualAngle(1.5, SPOT_PENUMBRA), SPOT_PENUMBRA)).toBeGreaterThan(0);
  });

  it('les formules du moteur de rendu sont celles que la parité suppose', () => {
    const chunk = T.ShaderChunk.lights_pars_begin;
    expect(chunk).toContain('distanceFalloff *= pow2( saturate( 1.0 - pow4( lightDistance / cutoffDistance ) ) );');
    expect(chunk).toContain('return smoothstep( coneCosine, penumbraCosine, angleCosine );');
    // How the renderer turns a spot's angle and penumbra into the two cosines of its fade.
    const lights = readFileSync('node_modules/three/src/renderers/webgl/WebGLLights.js', 'utf8');
    expect(lights).toContain('uniforms.coneCos = Math.cos( light.angle );');
    expect(lights).toContain('uniforms.penumbraCos = Math.cos( light.angle * ( 1 - light.penumbra ) );');
  });

  it('les lampes de la salle reçoivent la forme élargie, la logique garde ses nombres', () => {
    const spot = rendered(lamp('s', 'spot', 0.5, 6)) as T.SpotLight;
    expect(spot.angle).toBeCloseTo(visualAngle(0.5, SPOT_PENUMBRA), 9);
    expect(spot.angle).toBeGreaterThan(0.59);
    expect(spot.angle).toBeLessThan(0.66); // wider edge since GR-5e (penumbra 0.5): half the light still at 0.5 rad
    expect(spot.penumbra).toBe(SPOT_PENUMBRA);
    expect(spot.distance).toBeCloseTo(7.5, 9);
    const point = rendered(lamp('p', 'point', 0.6, 4)) as T.PointLight;
    expect(point.distance).toBeCloseTo(lampRange(4), 9);
    expect(point.shadow.camera.far).toBeCloseTo(lampRange(4), 9);
    const emitter = lightEmitter(lamp('s', 'spot', 0.5, 6), [0, 2, 0]);
    expect(emitter.range).toBe(6);
    expect(emitter.cone!.angle).toBe(0.5);
  });

  it('un point que la logique éclaire paraît éclairé ; un point en pleine lumière est éclairé pour la logique', () => {
    const cases = [lamp('p', 'point', 0.6, 4), lamp('s1', 'spot', 0.3, 6), lamp('s2', 'spot', 0.6, 5), lamp('s3', 'spot', 1.1, 3)];
    for (const entity of cases) {
      const light = rendered(entity);
      const emitter = lightEmitter(entity, [0, 2, 0]);
      let lit = 0;
      let dim = 0;
      let before = 0;
      for (const point of samples(emitter.range)) {
        const state = illumination(emitter, point, open);
        const share = shown(light, emitter, point);
        if (state === 'lit') {
          lit++;
          // The worst corner: the edge of the cone at the end of the range (0.5 × 0.35).
          if (share < 0.15) dim++;
          // The same point with the logical numbers given to the renderer, as before.
          const delta = point.map((value, axis) => value - emitter.origin[axis]!);
          const distance = Math.hypot(...delta);
          const cos = emitter.cone ? delta.reduce((sum, value, axis) => sum + value * emitter.cone!.direction[axis]!, 0) / distance : 1;
          const old = rangeWindow(distance, emitter.range) * (emitter.cone ? coneFade(Math.acos(Math.min(1, cos)), emitter.cone.angle, SPOT_PENUMBRA) : 1);
          if (old < 0.15) before++;
        } else {
          // Never full light where the logic says « unlit ».
          expect(share, `${entity.id} ${state} ${point.map(value => value.toFixed(2)).join()}`).toBeLessThan(0.6);
        }
      }
      expect(lit).toBeGreaterThan(50);
      expect(dim, `${entity.id} : points éclairés pour la logique, sombres à l’image`).toBe(0);
      // Before the alignment, a good share of the lit points looked dark.
      expect(before / lit, entity.id).toBeGreaterThan(0.1);
      console.log(`parité ${entity.id} : ${lit} points éclairés pour la logique ; sombres à l’image avant ${(before / lit * 100).toFixed(0)} %, après ${(dim / lit * 100).toFixed(0)} %`);
    }
  });

  it('la lampe du robot suit la même règle', () => {
    const angle = visualAngle(ROBOT_LAMP.angle, HEAD_LAMP_PENUMBRA);
    expect(coneFade(ROBOT_LAMP.angle, angle, HEAD_LAMP_PENUMBRA)).toBeCloseTo(0.5, 6);
    // Before: the image was dark at the logical edge (30°), in full light only within 12°.
    expect(coneFade(ROBOT_LAMP.angle, ROBOT_LAMP.angle, HEAD_LAMP_PENUMBRA)).toBe(0);
    expect(rangeWindow(ROBOT_LAMP.range, visualRange(ROBOT_LAMP.range))).toBeGreaterThan(0.3);
  });
});
