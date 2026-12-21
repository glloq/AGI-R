import { describe, expect, it } from 'vitest';
import * as T from 'three';
import { GLOW_HIT, glowRadius, glowStrength, GLOW_RADIUS, GLOW_STRENGTH, INDICATOR_GLOW, LampGlows, type GlowLamp } from '../src/rendering/lamp-glows';

describe('halos des lampes (GR-13)', () => {
  const lamp = (power: number, level: number, color = '#ffffff') => ({ position: new T.Vector3(1, 2.5, 0), color: new T.Color(color), power, level });

  it('un seul dessin pour toutes les lampes, rien d’allumé : rien de dessiné', () => {
    const lamps: { -readonly [K in keyof GlowLamp]: GlowLamp[K] }[] = [lamp(1, 0), lamp(3, 0, '#ff0000')];
    const glows = new LampGlows(lamps);
    expect(glows.mesh).toBeInstanceOf(T.InstancedMesh);
    expect(glows.mesh.count).toBe(2);
    glows.update();
    expect(glows.mesh.visible).toBe(false);
    expect(glows.lit).toBe(0);
    // Switched on: one change, then nothing to write while it stays as it is.
    lamps[1]!.level = 1;
    expect(glows.update()).toBe(true);
    expect(glows.mesh.visible).toBe(true);
    expect(glows.lit).toBe(1);
    expect(glows.update()).toBe(false);
    const glow = glows.mesh.geometry.getAttribute('agiGlow');
    expect(glow.getX(1)).toBeCloseTo(glowStrength(3), 5);
    expect(glow.getY(1)).toBeCloseTo(0, 5);
    expect(glow.getW(1)).toBeCloseTo(glowRadius(3), 5);
    // Dimmed by half by an animation: the glow follows.
    lamps[1]!.level = 0.5;
    expect(glows.update()).toBe(true);
    expect(glow.getX(1)).toBeCloseTo(glowStrength(3) / 2, 5);
    // Never cast, never picked, never in the depth buffer.
    expect(glows.mesh.castShadow).toBe(false);
    expect((glows.mesh.material as T.Material).depthWrite).toBe(false);
    expect((glows.mesh.material as T.Material).blending).toBe(T.AdditiveBlending);
    glows.dispose();
  });

  it('taille et éclat bornés, croissants avec la puissance', () => {
    expect(glowRadius(1)).toBeCloseTo(GLOW_RADIUS.base, 6);
    expect(glowRadius(5)).toBeGreaterThan(glowRadius(1));
    expect(glowRadius(100)).toBe(GLOW_RADIUS.max);
    expect(glowStrength(5)).toBeGreaterThan(glowStrength(1));
    expect(glowStrength(100)).toBe(GLOW_STRENGTH.max);
  });

  it('la lampe de tête suit le robot, et ne brille pas quand elle est éteinte', () => {
    const head = { position: new T.Vector3(0, 0.5, 0), color: new T.Color('#e0faff'), power: 2, level: 1, moving: true };
    const glows = new LampGlows([head]);
    glows.update();
    head.position.set(2, 0.5, 1);
    expect(glows.update()).toBe(true);
    const matrix = new T.Matrix4();
    glows.mesh.getMatrixAt(0, matrix);
    expect(new T.Vector3().setFromMatrixPosition(matrix).toArray()).toEqual([2, 0.5, 1]);
    expect(glows.update()).toBe(false);
    head.level = 0;
    glows.update();
    expect(glows.mesh.visible).toBe(false);
    glows.dispose();
  });

  it('un voyant allumé : un petit halo à lui, compté à part (GR-15)', () => {
    const voyant = { ...lamp(1, 1, '#33ff66'), ...INDICATOR_GLOW, indicator: true };
    const glows = new LampGlows([lamp(2, 1), voyant]);
    expect(glows.update()).toBe(true);
    expect([glows.lit, glows.indicators]).toEqual([1, 1]);
    const glow = glows.mesh.geometry.getAttribute('agiGlow');
    expect(glow.getW(1)).toBeCloseTo(INDICATOR_GLOW.radius, 5);
    expect(glow.getY(1)).toBeCloseTo(INDICATOR_GLOW.strength * new T.Color('#33ff66').g, 5);
    expect(INDICATOR_GLOW.radius).toBeLessThan(GLOW_RADIUS.base);
  });

  it('un clic sur un halo allumé choisit sa lampe, un halo éteint laisse passer le clic', () => {
    const near = { ...lamp(2, 1), id: 'lampe-proche', position: new T.Vector3(0, 2, -3) };
    const far = { ...lamp(2, 1), id: 'lampe-loin', position: new T.Vector3(0, 2, -6) };
    const glows = new LampGlows([far, near]);
    glows.update();
    const origin = new T.Vector3(0, 2, 0);
    const ahead = new T.Vector3(0, 0, -1);
    expect(glows.hit(origin, ahead)).toEqual({ id: 'lampe-proche', distance: 3 });
    // Beside the bright heart (past GLOW_HIT of the radius): nothing.
    expect(glows.hit(new T.Vector3(glowRadius(2) * GLOW_HIT + 0.01, 2, 0), ahead)).toBeUndefined();
    // Behind the eye: nothing.
    expect(glows.hit(origin, new T.Vector3(0, 0, 1))).toBeUndefined();
    near.level = 0;
    glows.update();
    expect(glows.hit(origin, ahead)?.id).toBe('lampe-loin');
    glows.dispose();
  });
});
