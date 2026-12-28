/**
 * Mobile robots of the kit (lot ROBOTS-1, docs/133, ADR 0205): decor models that travel through
 * space on an ordinary `route` (route-clips.ts, the moving platforms' own field). What sets them
 * apart is only how they go along it: they face where they go, turn on the spot at each point,
 * speed up and slow down, and make their way back front first. Nothing is stored in the room.
 */
export interface MobileRobot {
  /** Speed a new route gets (m/s). */
  readonly speed: number;
  /** Turning on the spot (degrees per second). */
  readonly turn: number;
  /** Leaves the ground: a new route takes off first. */
  readonly flies?: true;
  /** Where its load goes when it is not all its top: how far back of its middle (share of its length), and how high (share of its height). */
  readonly deck?: { readonly back: number; readonly height: number };
  /** The crate it may carry (docs/229): its longest side (m) and its mass (kg); absent: none. */
  readonly load?: { readonly side: number; readonly mass: number };
  /** R-01 may ride it (a flat deck): « R-01 dessus » is offered. */
  readonly rides?: true;
}

export const MOBILE_ROBOTS: Readonly<Record<string, MobileRobot>> = {
  agv: { speed: 0.6, turn: 100, load: { side: 0.8, mass: 80 }, rides: true },
  'pallet-agv': { speed: 0.8, turn: 100, load: { side: 1.3, mass: 300 }, rides: true },
  'pallet-truck': { speed: 1.2, turn: 90, deck: { back: 0.12, height: 0.3 }, load: { side: 1.3, mass: 300 } },
  'robot-vacuum': { speed: 0.3, turn: 120 },
  quadruped: { speed: 0.6, turn: 120, load: { side: 0.6, mass: 12 } },
  drone: { speed: 0.8, turn: 160, load: { side: 0.6, mass: 8 }, flies: true },
};

interface Placed {
  readonly model?: string | undefined;
  readonly importedModel?: string | undefined;
  readonly yaw?: number | undefined;
  readonly angle?: number | undefined;
  readonly tilt?: unknown;
}

/** The mobile robot an object is, if it stands upright and wears the kit's own model, or that of a quadruped changed in Meshs (it still walks, docs/201 § 8). */
export function mobileRobot(entity: Placed): MobileRobot | undefined {
  return entity.model !== undefined && (!entity.importedModel || entity.model === 'quadruped') && !entity.tilt && Object.hasOwn(MOBILE_ROBOTS, entity.model) ? MOBILE_ROBOTS[entity.model] : undefined;
}

/** Where its front points as placed (degrees about y, 0 towards +z, 90 towards +x). */
export const placedHeading = (entity: Placed) => (entity.yaw ?? 0) * 90 + (entity.angle ?? 0);

/** The first points of a new route: two metres ahead of it, after taking off for one that flies. */
export function firstPoints(entity: Placed, robot: MobileRobot): [number, number, number][] {
  const angle = placedHeading(entity) * Math.PI / 180;
  const up = robot.flies ? 1.2 : 0;
  const ahead: [number, number, number] = [Math.round(Math.sin(angle) * 200) / 100, up, Math.round(Math.cos(angle) * 200) / 100];
  return robot.flies ? [[0, up, 0], ahead] : [ahead];
}

/** The object ready for a route (a plain solid one): a robot that travels is no longer pushed nor taken. */
export function travelling<T extends { readonly solid: boolean; readonly mechanism?: unknown; readonly grippable?: unknown }>(entity: T): Omit<T, 'mechanism' | 'grippable'> {
  const { mechanism: _mechanism, grippable: _grippable, ...rest } = entity;
  void _mechanism; void _grippable;
  return { ...rest, solid: true };
}
