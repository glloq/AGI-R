import * as z from 'zod/mini';
import { MAX_OPENINGS, planFinish, wallOpening } from './room';

/**
 * Routes of a level (docs/54, docs/55; ADR 0129, ADR 0131): paths drawn from point to point and
 * generated as geometry by the engine. The room's schema (`room.ts`) only checks that each has an
 * `id` and a `profile`, so that this schema stays out of the game's first download (ADR 0131,
 * voie B). It is read before any use of a route: by the module that draws them (loaded on demand)
 * and by the Studio (level checks, export, tools). A route that fails it is never drawn.
 *
 * - `floor-line`: a band of colour painted on the ground, following its ramps and stairs.
 *   `points` is the path the game reads; `anchors` (the author's clicks) and `avoid` (furniture
 *   avoided by the Studio) are edit data, removed from a level exported for the game.
 * - `cable`: a supple cable through its points, hanging between two points in the air (`sag`).
 * - `pipe`: a rigid pipe, straight between its points, with a rounded bend at each of them.
 * - `barrier` (v71, docs/60 § 6, lot TR-2): a plinth, a low railing, a rope barrier or a handrail
 *   along its points, generated in the tubes' mesh (no draw call of its own).
 * - `glow` (v71, docs/60 § 7, lot TR-3): night lights spaced along the points, or a LED strip:
 *   lit without lighting (unlit colour), all of a room in one more draw call.
 *
 * Routes are not entities: they use none of the 250 objects of a room.
 */

const num = (min: number, max: number) => z.number().check(z.gte(min), z.lte(max));
const list = <T extends z.core.SomeType>(item: T, min: number, max: number) => z.array(item).check(z.minLength(min), z.maxLength(max));
const id = z.string().check(z.regex(/^[a-z][a-z0-9-]{0,63}$/));
const coordinate = num(-100, 100);

/** Colours of floor lines: a closed palette that keeps its contrast on every floor of the kit. */
export const ROUTE_COLORS = ['yellow', 'white', 'red', 'green', 'blue', 'orange'] as const;
/**
 * Styles of floor lines: `hazard` is always yellow and black stripes. `steps` and `tracks` are wear
 * (docs/149): a passage worn by people, the two tracks of a robot. They have no colour nor arrows.
 */
export const ROUTE_STYLES = ['solid', 'dashed', 'double', 'hazard', 'steps', 'tracks'] as const;
/** Widest painted band, and widest wear (m). */
export const LINE_WIDTHS = { band: 0.2, wear: 1.2 } as const;
export const isWear = (line: { readonly style: (typeof ROUTE_STYLES)[number] }) => line.style === 'steps' || line.style === 'tracks';
export const ROUTE_ARROWS = ['none', 'forward', 'both'] as const;
/** Head of a marking's arrows (lot TR-7, docs/67): a filled triangle (default) or an open chevron. */
export const ROUTE_HEADS = ['triangle', 'chevron'] as const;
/** Colours of cables (docs/55 § 3.1); `earth` is green and yellow. */
export const CABLE_COLORS = ['black', 'grey', 'red', 'blue', 'yellow', 'earth'] as const;
/** Colours of pipes, after the colours that identify fluids (docs/55 § 3.1), and bare metal. */
/**
 * How a cable is drawn (docs/55 § 3.2): `bare`, a supple cable; `conduit`, in a round conduit
 * (rigid, at right angles, the cable's radius is the conduit's); `busbar`, a prefabricated busbar
 * trunk (a flat rectangular duct, twice as wide as thick: the radius is its half-thickness);
 * (v84, lot TR-10) `tray`, an open cable tray (a U three radii wide each side of its centre);
 * `protector`, a floor cable protector (a low ramp four radii wide each side, laid on the floor).
 */
export const CABLE_LOOKS = ['bare', 'conduit', 'busbar', 'tray', 'protector'] as const;
export const PIPE_COLORS = ['green', 'red', 'yellow', 'blue', 'grey', 'orange', 'metal'] as const;
/** Kinds of barriers (docs/60 § 6): what is generated along the points. */
/** (v84, lot TR-7b) `paint`: a band painted on a wall or a ceiling (its points on it), not solid. */
/** `low-wall` (lot MURET-1): a plain low wall, a plinth as tall as a parapet; it casts a shadow and follows its room. */
export const BARRIER_KINDS = ['plinth', 'low-wall', 'railing', 'cord', 'handrail', 'bumper', 'paint'] as const;
/**
 * Styles of barriers (v79, lot TR-8, docs/67): absent, the kind's first look (railing: rails;
 * cord: a rope; handrail: a round rail). Railing: `bars`, `panel` (perforated sheet), `cables`,
 * `glass`, `tube` (top rail alone), `frame` (laminated glass in a frame), `mesh` (wire mesh),
 * `planks` (wooden boards); handrail: `square`, `double`; cord: `belt`, `double`, `chain`; paint
 * (v84, lot TR-7b): `dashes`, `hazard` (stripes of its colour and black), `arrows` (painted arrows).
 */
export const BARRIER_STYLES = ['bars', 'panel', 'cables', 'glass', 'tube', 'frame', 'mesh', 'planks', 'square', 'double', 'belt', 'chain', 'dashes', 'hazard', 'arrows'] as const;
/** The styles each kind may take (the first, absent from the room, is the kind's own). */
export const BARRIER_KIND_STYLES = {
  plinth: [], 'low-wall': [], railing: ['bars', 'panel', 'cables', 'glass', 'tube', 'frame', 'mesh', 'planks'], cord: ['belt', 'double', 'chain'], handrail: ['square', 'double'], bumper: [], paint: ['dashes', 'hazard', 'arrows'],
} as const satisfies Record<(typeof BARRIER_KINDS)[number], readonly (typeof BARRIER_STYLES)[number][]>;
/** Colours of barriers: painted metal, bare metal and wood. */
export const BARRIER_COLORS = ['grey', 'black', 'white', 'yellow', 'red', 'metal', 'wood', 'green', 'blue'] as const;
/** Kinds of glowing lines (docs/60 § 7): spaced night lights, or a continuous LED strip. */
export const GLOW_KINDS = ['dots', 'strip'] as const;
/** Colours of glowing lines: LED colours. */
export const GLOW_COLORS = ['white', 'warm', 'blue', 'green', 'red', 'amber'] as const;
export const ROUTE_LIMITS = { routes: 128, points: 64, anchors: 16, segment: 0.02, tubePoints: 32, signals: 8, bodies: 64 } as const;

const groundPoint = z.tuple([coordinate, coordinate]);
/**
 * A point of a tube: its centre, and the face of the surface it is laid on, if any (1 to 6: the
 * outward normal +x, −x, +y, −y, +z, −z). Between two points on the same face, the tube lies
 * against that surface: only its visible half is generated (docs/55 § 4.1).
 */
const tubePoint = z.union([z.tuple([coordinate, coordinate, coordinate]), z.tuple([coordinate, coordinate, coordinate, z.int().check(z.gte(1), z.lte(6))])]);

export const floorLineSchema = z.strictObject({
  id,
  profile: z.literal('floor-line'),
  color: z._default(z.enum(ROUTE_COLORS), 'yellow'),
  /** Width of the band, or of the wear (m): over both tracks for a robot's. */
  width: z._default(num(0.03, LINE_WIDTHS.wear), 0.08),
  style: z._default(z.enum(ROUTE_STYLES), 'solid'),
  arrows: z._default(z.enum(ROUTE_ARROWS), 'none'),
  /** Arrow head (v78, lot TR-7): absent, a filled triangle. */
  head: z.optional(z.enum(ROUTE_HEADS)),
  /** The paint as new (GRAPHISME-32): absent, chipped where people and R-01 pass. */
  fresh: z.optional(z.literal(true)),
  /** How dark a wear is (docs/149): absent, 0.7. */
  strength: z.optional(num(0.1, 1)),
  /** Colour of a wear: absent, it only darkens the floor. */
  tint: z.optional(z.string().check(z.regex(/^#[0-9a-f]{6}$/))),
  /** How far from a corner a wear starts to turn (m), 0 for a sharp one: absent, about its width. */
  bend: z.optional(num(0, 2)),
  points: list(groundPoint, 2, ROUTE_LIMITS.points),
  anchors: z.optional(list(groundPoint, 2, ROUTE_LIMITS.anchors)),
  avoid: z.optional(z.boolean()),
}).check(z.refine(line => isWear(line) || line.width <= LINE_WIDTHS.band, { path: ['width'], message: 'une ligne peinte fait 20 cm de large au plus' }));

/**
 * Points of a tube laid on an object (v58, docs/55 § 8.1, lot T3): when the object is moved,
 * turned or resized in the Studio, these points go with it, in the same step of undo. A point on
 * a wall, a floor or a ceiling needs none: those do not move.
 */
const attach = z.optional(list(z.strictObject({
  point: z.int().check(z.gte(0), z.lte(ROUTE_LIMITS.tubePoints - 1)),
  to: z.string().check(z.minLength(1), z.maxLength(96)),
}), 1, ROUTE_LIMITS.tubePoints));

export const cableSchema = z.strictObject({
  id,
  profile: z.literal('cable'),
  color: z._default(z.enum(CABLE_COLORS), 'black'),
  /** Radius (m). */
  radius: z._default(num(0.005, 0.03), 0.012),
  /** Dip between two points in the air, as a share of their horizontal distance. */
  sag: z._default(num(0, 0.5), 0.15),
  look: z._default(z.enum(CABLE_LOOKS), 'bare'),
  points: list(tubePoint, 2, ROUTE_LIMITS.tubePoints),
  attach,
  /**
   * Signal cable (v59, docs/55 § 8.2): the id of the object whose state it shows; it glows while
   * that object is active, blinking like an indicator when the state is temporary. Drawn apart
   * (one draw each), at most 8 a level.
   */
  signal: z.optional(z.string().check(z.minLength(1), z.maxLength(96))),
});

export const pipeSchema = z.strictObject({
  id,
  profile: z.literal('pipe'),
  color: z._default(z.enum(PIPE_COLORS), 'grey'),
  /** Radius (m). */
  radius: z._default(num(0.015, 0.15), 0.04),
  /** Fixing clamps along the parts laid against a surface, about one a metre. */
  clamps: z._default(z.boolean(), false),
  points: list(tubePoint, 2, ROUTE_LIMITS.tubePoints),
  attach,
  /**
   * Solid pipe (v61, docs/55 § 8.3): it stops the robot, the camera and light like a wall. Its
   * boxes (`bodies`) are computed by the Studio from its points (`content/tube-solid.ts`).
   */
  solid: z.optional(z.boolean()),
  bodies: z.optional(list(z.strictObject({ position: z.tuple([coordinate, coordinate, coordinate]), size: z.tuple([num(0.001, 200), num(0.001, 200), num(0.001, 200)]) }), 1, ROUTE_LIMITS.bodies)),
  /**
   * Sprinklers (v84, lot TR-9, docs/67): a branch generated from the main pipe `from`, generated
   * again or removed with it (content/sprinklers.ts); `heads`, the sprinkler heads hung under it.
   */
  from: z.optional(id),
  heads: z.optional(list(z.tuple([coordinate, coordinate, coordinate]), 1, ROUTE_LIMITS.tubePoints)),
});

/**
 * A barrier along its points (v71, docs/60 § 6, lot TR-2). Its points lie on the surfaces (no
 * radius off them): on the floor for a plinth, a railing or a rope barrier, on a wall for a
 * handrail. `height`: of the plinth, of the railing's top rail, of the rope's posts; the handrail
 * is at its points' height. `radius`: of the posts and rails (half the thickness of a plinth or a low wall). A
 * solid barrier stops the robot like a wall, by boxes computed by the Studio (`tube-solid.ts`).
 */
export const barrierSchema = z.strictObject({
  id,
  profile: z.literal('barrier'),
  kind: z._default(z.enum(BARRIER_KINDS), 'railing'),
  /** Look within the kind (v79, lot TR-8): absent, the kind's own. */
  style: z.optional(z.enum(BARRIER_STYLES)),
  color: z._default(z.enum(BARRIER_COLORS), 'metal'),
  /** A low wall's material (lot MURET-2), a wall finish of the floor plan: brick, concrete, wood… Absent: the plain `color`. */
  finish: z.optional(planFinish),
  /** Openings through a low wall (question 3192): a gate, a slot, a low passage. */
  openings: z.optional(list(wallOpening, 1, MAX_OPENINGS)),
  height: z._default(num(0.03, 1.6), 1),
  radius: z._default(num(0.005, 0.1), 0.02),
  points: list(tubePoint, 2, ROUTE_LIMITS.tubePoints),
  attach,
  solid: z.optional(z.boolean()),
  bodies: z.optional(list(z.strictObject({ position: z.tuple([coordinate, coordinate, coordinate]), size: z.tuple([num(0.001, 200), num(0.001, 200), num(0.001, 200)]) }), 1, ROUTE_LIMITS.bodies)),
});

/**
 * A glowing line (v71, docs/60 § 7, lot TR-3): night lights every `spacing` metres along its
 * points (`dots`), or a LED strip along them (`strip`), laid on the surfaces (a point in the air: a
 * lit rod). They glow without lighting anything: an unlit colour, no light of the engine, so they
 * cost no light whatever their number. `radius`: of a light, or half the strip's width.
 */
export const glowSchema = z.strictObject({
  id,
  profile: z.literal('glow'),
  kind: z._default(z.enum(GLOW_KINDS), 'dots'),
  color: z._default(z.enum(GLOW_COLORS), 'warm'),
  radius: z._default(num(0.004, 0.04), 0.02),
  spacing: z._default(num(0.1, 3), 0.5),
  points: list(tubePoint, 2, ROUTE_LIMITS.tubePoints),
  attach,
  /**
   * Lit by an object (lot TR-4): the id of the object whose state it shows. Dim while it is off,
   * lit while it is active, blinking when the state is temporary, like a signal cable. Drawn apart
   * (one draw each); with the signal cables, at most 8 a level.
   */
  signal: z.optional(z.string().check(z.minLength(1), z.maxLength(96))),
  /**
   * The shape it was made with (question 3194, optional field: no new version): the Studio computes `points`
   * from it (`light-shapes.ts`), and again when the plan changes. The game reads the points alone.
   */
  shape: z.optional(z.discriminatedUnion('kind', [
    z.strictObject({ kind: z.literal('circle'), radius: num(0.05, 5), face: z.int().check(z.gte(1), z.lte(6)) }),
    z.strictObject({ kind: z.literal('door'), door: z.string().check(z.minLength(1), z.maxLength(96)), room: z.string().check(z.minLength(1), z.maxLength(96)) }),
    z.strictObject({ kind: z.literal('room'), room: z.string().check(z.minLength(1), z.maxLength(96)), height: num(0.02, 24), sides: z.optional(list(z.enum(['north', 'south', 'west', 'east']), 1, 4)) }),
  ])),
});

export const routeSchema = z.discriminatedUnion('profile', [floorLineSchema, cableSchema, pipeSchema, barrierSchema, glowSchema]);

export type Route = z.output<typeof routeSchema>;
export type FloorLine = z.output<typeof floorLineSchema>;
export type Cable = z.output<typeof cableSchema>;
export type Pipe = z.output<typeof pipeSchema>;
export type Barrier = z.output<typeof barrierSchema>;
export type Glow = z.output<typeof glowSchema>;
export type Tube = Cable | Pipe | Barrier | Glow;
export type TubePoint = Tube['points'][number];

export const isFloorLine = (route: Route): route is FloorLine => route.profile === 'floor-line';
export const isTube = (route: Route): route is Tube => route.profile !== 'floor-line';

/** A problem with a route, for the level checks: where it is in the room, and what to do. */
export interface RouteIssue {
  readonly index: number;
  readonly path: readonly (string | number)[];
  readonly message: string;
}

const PROFILE_NAMES: Record<string, string> = { 'floor-line': 'Cette ligne au sol', cable: 'Ce câble', pipe: 'Ce tuyau', barrier: 'Cette bordure', glow: 'Ce balisage lumineux' };

/**
 * The problems of a room's routes: one that does not match its profile's schema, two with the
 * same id, two consecutive points closer than 2 cm (a band or a tube needs a direction), more
 * routes than a room may hold.
 */
export function routeIssues(routes: readonly unknown[] | undefined): RouteIssue[] {
  const issues: RouteIssue[] = [];
  const ids = new Set<string>();
  let signals = 0;
  (routes ?? []).forEach((raw, index) => {
    if (index >= ROUTE_LIMITS.routes) {
      issues.push({ index, path: ['routes', index], message: `Un niveau a au plus ${ROUTE_LIMITS.routes} tracés.` });
      return;
    }
    const parsed = routeSchema.safeParse(raw);
    if (!parsed.success) {
      const first = parsed.error.issues[0];
      const profile = (raw as { profile?: unknown } | null)?.profile;
      const name = (typeof profile === 'string' && PROFILE_NAMES[profile]) || 'Ce tracé';
      issues.push({ index, path: ['routes', index, ...(first?.path ?? []).map(key => (typeof key === 'symbol' ? String(key) : key))], message: `${name} n’est pas valide${first ? ` : ${first.message}` : ''}.` });
      return;
    }
    const route = parsed.data;
    if (ids.has(route.id)) issues.push({ index, path: ['routes', index, 'id'], message: `Deux tracés portent l’identifiant « ${route.id} ».` });
    ids.add(route.id);
    const points: readonly (readonly number[])[] = route.points;
    points.forEach((point, at) => {
      const previous = points[at - 1];
      if (!previous) return;
      const gap = isFloorLine(route)
        ? Math.hypot(point[0]! - previous[0]!, point[1]! - previous[1]!)
        : Math.hypot(point[0]! - previous[0]!, point[1]! - previous[1]!, point[2]! - previous[2]!);
      if (gap < ROUTE_LIMITS.segment) issues.push({ index, path: ['routes', index, 'points', at], message: 'Deux points consécutifs d’un tracé sont à moins de 2 cm : retirez-en un.' });
    });
    if ((route.profile === 'cable' || route.profile === 'glow') && route.signal !== undefined && ++signals > ROUTE_LIMITS.signals) {
      issues.push({ index, path: ['routes', index, 'signal'], message: `Un niveau a au plus ${ROUTE_LIMITS.signals} câbles ou balisages de signal.` });
    }
    if (isTube(route)) {
      const held = new Set<number>();
      route.attach?.forEach((item, at) => {
        if (item.point >= route.points.length || held.has(item.point)) issues.push({ index, path: ['routes', index, 'attach', at], message: `Le point ${item.point + 1} est attaché deux fois, ou n’existe pas.` });
        held.add(item.point);
      });
    }
  });
  return issues;
}

const parsedRoutes = new WeakMap<readonly unknown[], Route[]>();

/**
 * The routes of a room that can be used, with their defaults applied: those without any issue
 * (`routeIssues`), in their order. Kept for each array of routes, which the editor never changes
 * in place.
 */
export function routesOf(routes: readonly unknown[] | undefined): Route[] {
  if (!routes?.length) return [];
  let parsed = parsedRoutes.get(routes);
  if (!parsed) {
    const wrong = new Set(routeIssues(routes).map(issue => issue.index));
    parsed = routes.flatMap((raw, index) => {
      if (wrong.has(index)) return [];
      const result = routeSchema.safeParse(raw);
      return result.success ? [result.data] : [];
    });
    parsedRoutes.set(routes, parsed);
  }
  return parsed;
}

/** The floor lines of a room, ready to use (see `routesOf`). */
export const floorLinesOf = (routes: readonly unknown[] | undefined) => routesOf(routes).filter(isFloorLine);
