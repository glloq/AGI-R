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

  it('grains de poussière : dans la vue du robot aussi, éteints avec la lampe, sans jamais sauter', () => {
    const { lamp, beam } = setup();
    beam.float(lamp, true, 0, 360);
    expect(beam.grains.visible).toBe(false);
    lamp.intensity = 4;
    beam.float(lamp, true, 1, 360);
    expect(beam.grains.visible).toBe(true);
    // Brown and faint, never white (greg, 2027-01-02).
    const [red, green, blue] = (beam.grains.material.uniforms.agiBeam!.value as T.Vector3).toArray();
    expect(red).toBeLessThan(0.12);
    expect(red / blue).toBeGreaterThan(2);
    expect(green).toBeLessThan(red);
    const drift = beam.grains.material.uniforms.agiDrift!.value as T.Vector3;
    const before = drift.clone();
    // Ten minutes at rest without a picture: they go on from where they were.
    beam.float(lamp, true, 601, 360);
    expect(drift.distanceTo(before)).toBeLessThan(0.001);
    expect(beam.grains.material.uniforms.agiAim!.value.toArray()).toEqual([0, 0, 1]);
    beam.float(lamp, false, 602, 360);
    expect(beam.grains.visible).toBe(false);
    beam.dispose();
  });
});
