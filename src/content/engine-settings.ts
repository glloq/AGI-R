import * as z from 'zod/mini';
import type { LightProfile } from './light-budget';
import { inRoom } from './room-rects';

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
 * look (ADR 0135: a comic shadow is hard); « Qualité » (`fluid`) before it.
 */
const SOFT_PROFILES: readonly LightProfile[] = [];

/** Hard edges in every profile unless the level decides otherwise (`softShadows: required`). */
export function shadowFilter(profile: LightProfile, settings?: EngineSettings): ShadowFilter {
  const choice = settings?.softShadows ?? DEFAULT_ENGINE_SETTINGS.softShadows;
  if (choice === 'off') return 'fast';
  if (choice === 'required') return 'soft';
  return SOFT_PROFILES.includes(profile) ? 'soft' : 'fast';
}

/** The light of a room these rules read (room schema `lighting`). */
export interface RoomLight {
  readonly ambient: number;
  readonly sun: boolean;
  readonly fill?: { readonly intensity: number };
}

/** Light a room gives everywhere, without any lamp: its ambience and its fill suns (ADR 0137). */
export const ambience = (lighting: RoomLight) => lighting.ambient + (lighting.fill?.intensity ?? 0);

/**
 * A dark room (ADR 0045 § 2): no overhead sun and an ambience, fill suns included, under the
 * threshold `level-checks` already uses. Read from the room's data, never from what the player
 * switched on.
 */
export const DARK_AMBIENT = 0.4;
export function darkRoom(lighting: RoomLight | undefined) {
  return !!lighting && !lighting.sun && ambience(lighting) < DARK_AMBIENT;
}

/**
 * Strength of the environment reflections of a room that leaves `lighting.reflections` unset.
 * The environment stands for the light around the room: in a dark room it follows the ambience,
 * or the « Qualité » profile alone would light what the other profiles leave black (measured:
 * ten times the luminance of the other profiles, docs/engine/24). An author's value is kept.
 */
export function defaultReflections(lighting: RoomLight | undefined, base: number) {
  return lighting && darkRoom(lighting) ? base * ambience(lighting) / DARK_AMBIENT : base;
}

/**
 * Who decides the head lamp's shadow: `always` gives it a slot on top of the profile's budget
 * (dark rooms, in every profile: the lamp is then the only light that shows relief), `never`
 * takes it away, `budget` leaves the profile's rule (a slot left after the room's lights and the
 * sun, none in eco). A level whose plan has a dark room (`darkPlan`: `darkRooms` of the plan, ADR
 * 0132) counts as dark: the lamp casts there too.
 */
export type LampShadowRule = 'always' | 'never' | 'budget';

export function lampShadowRule(lighting: RoomLight | undefined, settings?: EngineSettings, darkPlan?: boolean): LampShadowRule {
  const choice = settings?.lampShadow ?? DEFAULT_ENGINE_SETTINGS.lampShadow;
  if (choice === 'off') return 'never';
  if (choice === 'required') return 'always';
  return darkRoom(lighting) || darkPlan ? 'always' : 'budget';
}

/** Whether the session may lower the render resolution of this level under load. */
export function adaptiveResolutionAllowed(settings?: EngineSettings) {
  return (settings?.adaptiveResolution ?? DEFAULT_ENGINE_SETTINGS.adaptiveResolution) === 'auto';
}

/**
 * The dark rooms of a plan (ADR 0137), one flag per room: those where no lamp is lit at the start,
 * while another room of the plan has one. A plan without any lamp has no dark room: its light is
 * that of the level. Lamps are the light entities of the room, generated by the plan or not.
 */
/** Light modes of a room that leave it dark (EX-1). */
const DIM_MODES = new Set(['emergency', 'dim', 'dark']);

export function darkRooms(
  plan: {
    readonly rooms: readonly (Parameters<typeof inRoom>[0] & { readonly light?: string | undefined; readonly fixtures?: { readonly kind: string } | undefined; readonly core?: string | undefined })[];
    readonly lifts?: readonly { readonly core?: string | undefined }[] | undefined;
  },
  entities: readonly { readonly id?: string; readonly position: readonly number[]; readonly mechanism?: { readonly type: string; readonly on?: unknown } }[],
): boolean[] {
  // The strips inside a duct light the duct, not its room (RENDU-3, note 86 of greg).
  const lamps = entities.filter(entity => entity.mechanism?.type === 'light' && entity.mechanism.on && !entity.id?.startsWith('plan-duct-')).map(entity => entity.position);
  // A glowing ceiling (MS-3) lights its room without a lamp.
  // The shaft of a lift with a cabin (lot ASC-3, greg: « bien gérer la contamination de lumière si ça
  // ouvre vers une pièce sombre ») is lit by its cabin's ceiling, whatever the room it was cut from:
  // open on a dark room, its light spills out by the doorway while the doors are open (GR-5c).
  const cabins = new Set((plan.lifts ?? []).flatMap(lift => (lift.core ? [lift.core] : [])));
  const shaft = (room: (typeof plan.rooms)[number]) => room.core !== undefined && cabins.has(room.core);
  const lit = plan.rooms.map(room => shaft(room) || (room.fixtures?.kind === 'glow' && room.light !== 'dark') || lamps.some(([x = 0, , z = 0]) => inRoom(room, x, z)));
  // A room in a dim light mode (EX-1) is dark whatever its lamps: the head lamp casts there.
  return lit.map((on, index) => (!on && lit.includes(true)) || (DIM_MODES.has(plan.rooms[index]!.light ?? '') && !shaft(plan.rooms[index]!)));
}
