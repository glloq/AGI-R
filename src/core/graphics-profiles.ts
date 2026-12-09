import type { RenderRate } from './clock';

/** The three graphics profiles a player chooses from (docs/03-performance.md). */
export type GraphicsProfile = 'eco' | 'normal' | 'fluid';

export const GRAPHICS_PROFILE_IDS = ['eco', 'normal', 'fluid'] as const satisfies readonly GraphicsProfile[];

export interface GraphicsProfileSettings {
  /** Frames drawn per second at most (the simulation keeps its own fixed tick). */
  readonly rate: RenderRate;
  /** Share of the device pixels drawn before the resolution governor adjusts it. */
  readonly scale: number;
  /** Dynamic lights at once, the robot head lamp included. */
  readonly dynamic: number;
  /** Lights casting a shadow at once. */
  readonly shadows: number;
  /** Side of one shadow map, in texels. */
  readonly map: 512 | 1024;
}

/**
 * The one table of the graphics profiles (lot G1, C8): the session, the light planner, the level
 * manifest and the Resource Monitor read it instead of repeating its figures. Nothing a puzzle
 * reads depends on it: logic, sensors and the optical caps are the same in every profile.
 */
export const GRAPHICS_PROFILES: Readonly<Record<GraphicsProfile, GraphicsProfileSettings>> = {
  // Eco keeps one room light beside the head lamp: a room lit by a single lamp stays playable.
  eco: { rate: 20, scale: 0.65, dynamic: 2, shadows: 1, map: 512 },
  // Normal draws the image of Qualité at 20 frames a second (greg, 2026-12-09, docs/61 § GR-2):
  // its old PC runs Qualité well and the image is cleaner. Before: 3 lights, 2 shadows, 512 maps.
  normal: { rate: 20, scale: 1, dynamic: 6, shadows: 3, map: 1024 },
  fluid: { rate: 30, scale: 1, dynamic: 6, shadows: 3, map: 1024 },
};

/**
 * Profiles that draw the full image (per-pixel lamps, environment reflections): Normal and Qualité
 * draw the same, only their frame rate differs (20 or 30). Éco keeps its lighter image.
 */
export const fullLook = (profile: GraphicsProfile) => profile !== 'eco';

/** A stored or typed profile name, or `normal` for anything else. */
export function graphicsProfileOf(value: string): GraphicsProfile {
  return (GRAPHICS_PROFILE_IDS as readonly string[]).includes(value) ? value as GraphicsProfile : 'normal';
}

/**
 * Bytes of one texel of a shadow map: 4 of depth (24 bits kept on 32) and 1 of the colour
 * attachment its framebuffer needs (rendering/shadow-target.ts). Measured on the WebGL calls of
 * the page (docs/engine/low-resource/09).
 */
export const SHADOW_TEXEL_BYTES = 5;

/** Side of one face of a point light's shadow cube, for a profile map (rendering/room-lights.ts). */
export const pointShadowSide = (map: number) => map / 2;

/** Bytes of one shadow map: a square of `side` texels, six of them for a point light. */
export function shadowMapBytes(side: number, point = false) {
  return side * side * SHADOW_TEXEL_BYTES * (point ? 6 : 1);
}
