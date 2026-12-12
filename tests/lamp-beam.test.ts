import { describe, expect, it } from 'vitest';
import * as T from 'three';
import { BEAM, BEAM_HIDE_NEAR, LampBeam } from '../src/rendering/lamp-beam';

describe('faisceau visible de la lampe de tête (GR-14)', () => {
  const setup = () => {
    const lamp = new T.SpotLight(0xe0faff, 0, 8, Math.PI / 6);
    lamp.position.set(0, 0.5, 0);
    lamp.target.position.set(0, 0.5, 2);
    const scene = new T.Scene();
    scene.add(lamp, lamp.target);
    scene.updateMatrixWorld();
    const camera = new T.PerspectiveCamera();
    camera.position.set(0, 1.5, -3);
    return { lamp, camera, beam: new LampBeam(Math.PI / 6) };
  };

  it('allumée : un cône le long de la visée, à la couleur de la lampe, de sa portée bornée', () => {
    const { lamp, camera, beam } = setup();
    expect(beam.update(lamp, camera, true)).toBe(false);
    expect(beam.mesh.visible).toBe(false);
    lamp.intensity = 4;
    expect(beam.update(lamp, camera, true)).toBe(true);
    expect(beam.mesh.visible).toBe(true);
    expect(beam.mesh.position.toArray()).toEqual([0, 0.5, 0]);
    expect(beam.mesh.scale.z).toBeCloseTo(Math.min(BEAM.maxLength, 8 * BEAM.reach), 6);
    // Its +Z (the opening) points where the lamp aims.
    const forward = new T.Vector3(0, 0, 1).applyQuaternion(beam.mesh.quaternion);
    expect(forward.z).toBeCloseTo(1, 5);
    // Nothing moved: nothing to draw again.
    expect(beam.update(lamp, camera, true)).toBe(false);
    const material = beam.mesh.material as T.ShaderMaterial;
    expect(material.depthWrite).toBe(false);
    expect(material.blending).toBe(T.AdditiveBlending);
    expect(beam.mesh.castShadow).toBe(false);
    beam.dispose();
  });

  it('caché vu de l’œil du robot (vue robot) et quand le robot n’est pas dessiné', () => {
    const { lamp, camera, beam } = setup();
    lamp.intensity = 4;
    camera.position.set(0, 0.5, BEAM_HIDE_NEAR / 2);
    beam.update(lamp, camera, true);
    expect(beam.mesh.visible).toBe(false);
    camera.position.set(0, 1.5, -3);
    beam.update(lamp, camera, false);
    expect(beam.mesh.visible).toBe(false);
    beam.dispose();
  });
});
