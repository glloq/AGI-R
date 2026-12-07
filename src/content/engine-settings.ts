import * as z from 'zod/mini';
import type { LightProfile } from './light-budget';

/**
 * Engine and performance settings of a level (`room.settings.engine`, schema v20, docs/engine/15).
 * Pure data and functions: the Lab's « Moteur & performances » tab edits them, the view and the
 * session apply them. They only steer presentation: no setting here may change what a sensor
 * reads or how a puzzle is solved (docs/27, docs/03).
 *
 * `auto`: the engine decides from the graphics profile and the room. `off`: never, whatever the
 * profile. `required`: always, whatever the profile (the level needs it to read well).
 */
export const enginePolicies = ['auto', 'off', 'required'] as const;
export type EnginePolicy = typeof enginePolicies[number];

const policy = z.optional(z.enum(enginePolicies));

export const engineSettingsSchema = z.strictObject({
  /** Soft shadow edges (five reads per pixel and per shadowed light instead of one): `auto` is hard in every profile. */
  softShadows: policy,
  /** Shadow cast by the robot's head lamp. */
  lampShadow: policy,
  /**
   * Render resolution lowered by the engine when the frame rate stays under its target, raised
   * back when it holds. `off`: the level is always drawn at the resolution of its profile (fine
   * prints, small symbols). There is no `required`: a machine that holds its rate needs none.
   */
  adaptiveResolution: z.optional(z.enum(['auto', 'off'])),
});
export type EngineSettings = z.infer<typeof engineSettingsSchema>;

export const DEFAULT_ENGINE_SETTINGS = { softShadows: 'auto', lampShadow: 'auto', adaptiveResolution: 'auto' } as const satisfies Required<EngineSettings>;

/** `fast`: one hardware-filtered read of the shadow map. `soft`: five reads on a turned disk. */
export type ShadowFilter = 'fast' | 'soft';

/**
 * Profiles that soften the shadow edges when the level leaves the choice. None since the comic
 * look (ADR 0130: a comic shadow is hard); « Qualité » (`fluid`) before it.
 */
const SOFT_PROFILES: readonly LightProfile[] = [];

/** Hard edges in every profile unless the level decides otherwise (`softShadows: required`). */
export function shadowFilter(profile: LightProfile, settings?: EngineSettings): ShadowFilter {
  const choice = settings?.softShadows ?? DEFAULT_ENGINE_SETTINGS.softShadows;
  if (choice === 'off') return 'fast';
  if (choice === 'required') return 'soft';
  return SOFT_PROFILES.includes(profile) ? 'soft' : 'fast';
}

/**
 * A dark room (ADR 0045 § 2): no overhead sun and an ambience under the threshold `level-checks`
 * already uses. Read from the room's data, never from what the player switched on.
 */
export const DARK_AMBIENT = 0.4;
export function darkRoom(lighting: { readonly ambient?: number; readonly sun?: boolean } | undefined) {
  return lighting?.sun === false && (lighting.ambient ?? 2) < DARK_AMBIENT;
}

/**
 * Strength of the environment reflections of a room that leaves `lighting.reflections` unset.
 * The environment stands for the light around the room: in a dark room it follows the ambience,
 * or the « Qualité » profile alone would light what the other profiles leave black (measured:
 * ten times the luminance of the other profiles, docs/engine/24). An author's value is kept.
 */
export function defaultReflections(lighting: { readonly ambient?: number; readonly sun?: boolean } | undefined, base: number) {
  return darkRoom(lighting) ? base * (lighting?.ambient ?? 2) / DARK_AMBIENT : base;
}

/**
 * Who decides the head lamp's shadow: `always` gives it a slot on top of the profile's budget
 * (dark rooms, in every profile: the lamp is then the only light that shows relief), `never`
 * takes it away, `budget` leaves the profile's rule (a slot left after the room's lights and the
 * sun, none in eco).
 */
export type LampShadowRule = 'always' | 'never' | 'budget';

export function lampShadowRule(lighting: Parameters<typeof darkRoom>[0], settings?: EngineSettings): LampShadowRule {
  const choice = settings?.lampShadow ?? DEFAULT_ENGINE_SETTINGS.lampShadow;
  if (choice === 'off') return 'never';
  if (choice === 'required') return 'always';
  return darkRoom(lighting) ? 'always' : 'budget';
}

/** Whether the session may lower the render resolution of this level under load. */
export function adaptiveResolutionAllowed(settings?: EngineSettings) {
  return (settings?.adaptiveResolution ?? DEFAULT_ENGINE_SETTINGS.adaptiveResolution) === 'auto';
}
