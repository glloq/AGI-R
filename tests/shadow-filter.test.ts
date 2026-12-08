import { describe, expect, it } from 'vitest';
import { DirectionalLight, Group, PointLight, ShaderChunk, SpotLight } from 'three';
import { darkRoom, engineSettingsSchema, lampShadowRule, shadowFilter } from '../src/content/engine-settings';
import { planLights } from '../src/content/light-budget';
import { applyShadowFilter, patchShadowChunk, SHADOW_RADIUS } from '../src/rendering/shadow-filter';

describe('filtrage des ombres à une lecture (ADR 0046)', () => {
  it('ajoute une branche par uniforme dans les deux fonctions d’ombre de Three.js', () => {
    const source = ShaderChunk.shadowmap_pars_fragment;
    const patched = patchShadowChunk(source);
    // Two branches (spot/sun and point), the five reads kept in the other arm.
    expect(patched.split('if ( shadowRadius <= 0.0 ) {').length - 1).toBe(2);
    expect(patched).toContain('shadow = texture( shadowMap, shadowCoord.xyz );');
    expect(patched).toContain('vogelDiskSample( 4, 5, phi )');
    expect(patched).toContain('for ( int i = 0; i < 5; i ++ )');
    // Nothing else moved: without the added lines the chunk is the original, brace for brace.
    const braces = (text: string, brace: string) => text.split(brace).length - 1;
    expect(braces(patched, '{') - braces(source, '{')).toBe(4);
    expect(braces(patched, '}') - braces(source, '}')).toBe(4);
    expect(patched.length).toBeGreaterThan(source.length);
  });

  it('refuse un Three.js dont le filtrage a changé', () => {
    expect(() => patchShadowChunk('float getShadow() { return 1.0; }')).toThrow(/shadow-filter/);
  });

  it('règle le rayon de chaque ombre sans toucher au reste', () => {
    const root = new Group();
    const lights = [new SpotLight(), new PointLight(), new DirectionalLight()];
    root.add(...lights, new Group());
    expect(applyShadowFilter(root, 'fast')).toBe(true);
    expect(lights.map(light => light.shadow.radius)).toEqual([0, 0, 0]);
    expect(applyShadowFilter(root, 'fast')).toBe(false);
    expect(applyShadowFilter(root, 'soft')).toBe(true);
    expect(lights.map(light => light.shadow.radius)).toEqual([SHADOW_RADIUS.soft, SHADOW_RADIUS.soft, SHADOW_RADIUS.soft]);
  });
});

describe('réglages moteur du niveau', () => {
  it('donne l’ombre franche à tous les profils, sauf décision du niveau (ADR 0130)', () => {
    for (const profile of ['eco', 'normal', 'fluid'] as const) {
      expect(shadowFilter(profile)).toBe('fast');
      expect(shadowFilter(profile, { softShadows: 'off' })).toBe('fast');
      expect(shadowFilter(profile, { softShadows: 'required' })).toBe('soft');
    }
  });

  it('reconnaît une salle sombre aux données de la salle (ADR 0045 § 2)', () => {
    expect(darkRoom(undefined)).toBe(false);
    expect(darkRoom({ ambient: 0.2, sun: true })).toBe(false);
    // The fill suns count in the ambience (ADR 0132).
    expect(darkRoom({ ambient: 0.2, sun: false, fill: { intensity: 0.35 } })).toBe(false);
    expect(darkRoom({ ambient: 0.2, sun: false, fill: { intensity: 0.1 } })).toBe(true);
    expect(darkRoom({ ambient: 0.2, sun: false })).toBe(true);
    expect(darkRoom({ ambient: 0.4, sun: false })).toBe(false);
  });

  it('donne à la lampe du robot son ombre dans le noir dans tous les profils', () => {
    const dark = { ambient: 0.1, sun: false };
    expect(lampShadowRule(dark)).toBe('always');
    expect(lampShadowRule({ ambient: 2, sun: false })).toBe('budget');
    expect(lampShadowRule(dark, { lampShadow: 'off' })).toBe('never');
    expect(lampShadowRule({ ambient: 2, sun: false }, { lampShadow: 'required' })).toBe('always');
    // A plan with a dark room counts as dark (ADR 0132).
    expect(lampShadowRule({ ambient: 2, sun: false }, undefined, true)).toBe('always');
    for (const profile of ['eco', 'normal', 'fluid'] as const) {
      expect(planLights([], profile, false, 'always').robotLamp).toBe(true);
      expect(planLights([], profile, true, 'never').robotLamp).toBe(false);
    }
    // The profile's own rule is unchanged: none in eco, a slot left after the sun otherwise.
    expect(planLights([], 'eco', true).robotLamp).toBe(false);
    expect(planLights([], 'normal', true).robotLamp).toBe(true);
    // An extra slot never takes one from the author's lights.
    const lights = [{ clue: true, wantsShadow: true }, { clue: false, wantsShadow: true }];
    expect(planLights(lights, 'eco', false, 'always').casting).toEqual(planLights(lights, 'eco', false).casting);
  });

  it('refuse une politique inconnue', () => {
    expect(engineSettingsSchema.safeParse({ softShadows: 'required', lampShadow: 'off', adaptiveResolution: 'off' }).success).toBe(true);
    expect(engineSettingsSchema.safeParse({ softShadows: 'ultra' }).success).toBe(false);
    expect(engineSettingsSchema.safeParse({ adaptiveResolution: 'required' }).success).toBe(false);
    expect(engineSettingsSchema.safeParse({ shadows: 'off' }).success).toBe(false);
  });
});
