import { ease, type Easing } from '../animation/easing';
import type { AnimationCamera, AnimationClip } from '../animation/schema';
import { GRABBER_ARM_MODEL } from '../bundled-models';
import { content, demoRoom } from '../demos/demo-kit';
import { createFormPiece, withFormChange } from '../forms';
import { JACKET_GRIP, TUG, tugPull } from '../jacket';
import { robotArmEntity } from '../robot-arm-prefabs';
import type { Entity, FloorPlanInput, Room } from '../room';

/*
 * « Retrait de la camisole » (lot SORTIE-4, docs/189): greg's scene of 2026-12-20 played alone in a
 * small room, kept for a level between 3 and 5. R-01 drives straight onto a turntable; chocks hold
 * its tracks, the turntable lifts it and turns its back to a robot arm whose tool is as wide as the
 * straitjacket. A first pull: the cloth gives, slips out of the jaws and snaps back; the arm looks at
 * its empty jaws. The second, harder, takes it; the arm turns it round and throws it in a laundry cart.
 *
 * Everything is in Animer (the arm's joints, the turntable, R-01's gestures, the shots) and in
 * Orchestrer (one reaction). The arm's keys are computed here from where its jaws must be: its
 * joints never start nor stop together, except while it holds the cloth, that it follows exactly.
 */

type XZ = [number, number];
export const TURNTABLE = 'plateau';
export const ARM = 'bras';
export const CART = 'chariot-linge';
export const CALL_ZONE = 'zone-plateau';
export const SCENE = 'retrait-camisole';
/** The turntable's middle, the arm's foot (it reaches 85 cm to R-01's back) and the laundry cart (x, z). */
export const SPOT: XZ = [3, 2.4];
const FOOT: XZ = [2.575, 1.664];
const CART_AT: XZ = [3.1, 1.08];
/** R-01 comes on facing north (0°); the turntable turns it by this, its back to the arm. */
export const TURN = -150;
/** Then, free, it faces the room: the arm is no longer behind it, where the player's view comes back. */
export const LEAVE = -90;
/** The disc's top, on its square frame. */
const FRAME = 0.05;
const PLATE = 0.064;
const LIFT = 0.1;
/** Instants of the clip (s). */
export const TUG_AT = 6;
export const TAKE_AT = 10.2;
export const DROP_AT = 14.62;
export const SECONDS = 18;

// ---- The arm ----------------------------------------------------------------------------------

const SCALE = 0.5;
/** Its links (m): shoulder height, upper arm, forearm, wrist to the middle of the jaws; and the rest angle of each hinge (°). */
const [SHOULDER, UPPER, FORE, TOOL] = [0.87 * SCALE, 0.94 * SCALE, 0.89 * SCALE, 0.675 * SCALE];
const REST = [-23, -83, -29] as const;
/** Its hinges, as « Animer » shows them (1 is 100°). */
type Joints = readonly [base: number, shoulder: number, elbow: number, wrist: number];
/** Where the middle of the jaws is: which way from the foot (°), how far, how high (m), and how much the tool leans out (0: straight down). */
interface Reach { readonly way: number; readonly out: number; readonly up: number; readonly lean?: number }

const degrees = (radians: number) => radians * 180 / Math.PI;
const wayTo = ([x, z]: XZ) => degrees(Math.atan2(-(z - FOOT[1]), x - FOOT[0]));

/** The hinges that put the jaws there, elbow up. */
export function solveArm({ way, out, up, lean = 0 }: Reach): Joints {
  const tool = (lean - 180) * Math.PI / 180;
  const x = out + Math.sin(tool) * TOOL;
  const y = up - Math.cos(tool) * TOOL - SHOULDER;
  const far = Math.hypot(x, y);
  if (far > UPPER + FORE - 1e-3) throw new Error(`Bras : ${out.toFixed(2)} m ; ${up.toFixed(2)} m hors de portée.`);
  const towards = -Math.atan2(x, y);
  const upper = towards + Math.acos((UPPER ** 2 + far ** 2 - FORE ** 2) / (2 * UPPER * far));
  const fore = towards - Math.acos((FORE ** 2 + far ** 2 - UPPER ** 2) / (2 * FORE * far));
  return [way, degrees(upper) - REST[0], degrees(fore - upper) - REST[1], degrees(tool - fore) - REST[2]];
}

/** R-01's back once turned: where the jaws hold the straitjacket. */
const ROBOT = wayTo(SPOT);
const HOLD: Reach = { way: ROBOT, out: Math.hypot(SPOT[0] - FOOT[0], SPOT[1] - FOOT[1]) - JACKET_GRIP.z, up: PLATE + LIFT + 0.134 + JACKET_GRIP.y };
const CART_WAY = wayTo(CART_AT);
const at = (from: Reach, out: number, up: number, lean = from.lean ?? 0): Reach => ({ way: from.way, out: from.out + out, up: from.up + up, lean });

interface Key { readonly t: number; readonly pose: Joints; readonly ease: Easing; readonly loose?: boolean }
/** The jaws go straight there: what holds or leaves the cloth (a key every 1/16 s, the hinges cannot be eased one by one). */
function straight(from: number, to: number, a: Reach, b: Reach, kind: Easing, every = 0.0625): Key[] {
  const count = Math.max(2, Math.round((to - from) / every));
  return Array.from({ length: count + 1 }, (_, k) => {
    const share = ease(kind, k / count);
    const mix = (p: number, q: number) => p + (q - p) * share;
    return { t: from + (to - from) * k / count, ease: 'linear' as const, pose: solveArm({ way: mix(a.way, b.way), out: mix(a.out, b.out), up: mix(a.up, b.up), lean: mix(a.lean ?? 0, b.lean ?? 0) }) };
  });
}
/** A free move: the base leads, the elbow then the wrist follow. */
const go = (t: number, reach: Reach, kind: Easing = 'sine'): Key => ({ t, pose: solveArm(reach), ease: kind, loose: true });

const PARK: Reach = { way: 12, out: 0.42, up: 0.62, lean: 8 };
const OVER = at(HOLD, -0.04, 0.22, 6);
const SLIPPED = at(HOLD, -0.3, 0.2, 30);
const LOOK: Reach = { way: ROBOT + 9, out: 0.46, up: 0.86, lean: 62 };
/** Out of R-01 along its hull, then up. */
const PULLED = at(HOLD, -0.36, 0.06);
const SHOW: Reach = { way: ROBOT + 16, out: 0.56, up: 0.86, lean: 14 };
const OVER_CART = Math.hypot(CART_AT[0] - FOOT[0], CART_AT[1] - FOOT[1]);

const armKeys: Key[] = [
  { t: 0, pose: solveArm(PARK), ease: 'linear' },
  // It wakes as the turntable lifts R-01, leans over it to see, then waits above.
  go(1.4, PARK), go(2.3, { way: ROBOT + 38, out: 0.6, up: 0.84, lean: 24 }), go(3.9, at(OVER, -0.05, 0.07, 14)), go(4.5, OVER),
  ...straight(4.75, 5.45, OVER, HOLD, 'sine'),
  // The failed try: it goes with the cloth (`tugPull`), then on alone when that slips out.
  { t: TUG_AT, pose: solveArm(HOLD), ease: 'linear' },
  ...Array.from({ length: 19 }, (_, k): Key => {
    const t = 0.05 * (k + 1);
    return { t: TUG_AT + t, ease: 'linear', pose: solveArm(at(HOLD, -TUG.back * tugPull(t), TUG.up * tugPull(t))) };
  }),
  { t: TUG_AT + TUG.release + 0.16, pose: solveArm(SLIPPED), ease: 'ease-out' },
  go(TUG_AT + 1.45, at(SLIPPED, 0.07, -0.03, 18)), go(TUG_AT + 1.8, at(SLIPPED, 0.04, 0, 22)),
  // It looks at its empty jaws, turns to R-01's back again.
  go(TUG_AT + 2.35, LOOK), go(TUG_AT + 2.95, { ...LOOK, way: LOOK.way + 2, lean: 58 }), go(TUG_AT + 3.3, OVER, 'ease-in-out'),
  ...straight(TUG_AT + 3.45, TUG_AT + 3.8, OVER, HOLD, 'ease-in'),
  // A better hold, then all at once: backwards out of R-01, up, and too far before it steadies.
  { t: TAKE_AT, pose: solveArm(HOLD), ease: 'linear' },
  ...straight(TAKE_AT, TAKE_AT + 0.36, HOLD, PULLED, 'ease-in', 0.04).slice(1),
  { t: TAKE_AT + 0.62, pose: solveArm({ ...SHOW, way: ROBOT + 6, out: 0.46, up: 0.84, lean: 8 }), ease: 'ease-out' },
  go(TAKE_AT + 1.15, { ...SHOW, up: 0.83 }), go(TAKE_AT + 1.55, SHOW),
  // It shows it round (the tool turns), drifting a little.
  go(TAKE_AT + 3.1, { ...SHOW, way: SHOW.way + 8, up: 0.87 }),
  // It winds up away from the cart, and throws.
  go(DROP_AT - 0.72, { way: SHOW.way - 4, out: 0.48, up: 0.84, lean: 12 }, 'sine'),
  { t: DROP_AT, pose: solveArm({ way: CART_WAY - 7, out: OVER_CART - 0.06, up: 0.78, lean: 30 }), ease: 'ease-in' },
  { t: DROP_AT + 0.28, pose: solveArm({ way: CART_WAY + 7, out: OVER_CART + 0.03, up: 0.8, lean: 48 }), ease: 'ease-out' },
  go(DROP_AT + 0.9, { way: CART_WAY, out: 0.6, up: 0.84, lean: 26 }), go(DROP_AT + 2.5, PARK, 'ease-in-out'),
];

const HINGES = [['base', 'Base', 0], ['epaule', 'Épaule', 0.03], ['coude', 'Coude', 0.07], ['poignet', 'Poignet', 0.12]] as const;
const round = (value: number, unit = 1000) => Math.round(value * unit) / unit;
const partTrack = (id: string, label: string, part: string, keys: readonly (readonly [number, number, string?])[]) => ({
  id, label: `Bras · ${label}`, group: 'Bras', type: 'keys', targets: [ARM], property: 'model.part', part,
  keys: keys.map(([t, v, kind]) => ({ t, v, ...(kind ? { ease: kind } : {}) })),
});
const hingeTracks = HINGES.map(([part, label, late], hinge) => partTrack(`bras-${part}`, label, part,
  armKeys.map(({ t, pose, ease: kind, loose }) => [round(t + (loose ? late : 0)), round(pose[hinge]! / 100, 1e4), kind] as const)));

/** The jaws: 1 wide open, 0 on the cloth, −1 closed on nothing. */
const JAWS: readonly (readonly [number, number, string?])[] = [
  [0, -0.6], [3.2, -0.6], [3.5, 1, 'ease-out'], [3.75, 0.45, 'sine'], [4, 1, 'ease-out'], [5.5, 1], [5.68, 0, 'ease-in'],
  // The cloth slips: they clap shut; then two bites in the air, and wide open again.
  [TUG_AT + TUG.release, 0], [TUG_AT + TUG.release + 0.07, -1, 'ease-in'], [TUG_AT + 2.3, -1], [TUG_AT + 2.42, 0.3, 'ease-out'], [TUG_AT + 2.54, -1, 'ease-in'],
  [TUG_AT + 2.66, 0.3, 'ease-out'], [TUG_AT + 2.78, -1, 'ease-in'], [TUG_AT + 3, -1], [TUG_AT + 3.3, 1, 'ease-out'], [TUG_AT + 3.84, 1], [TUG_AT + 3.94, 0, 'ease-in'],
  [DROP_AT - 0.02, 0], [DROP_AT + 0.1, 1, 'ease-out'], [DROP_AT + 0.95, 1], [DROP_AT + 1.05, -0.6, 'ease-in'], [DROP_AT + 1.17, 0.5, 'ease-out'], [DROP_AT + 1.29, -0.6, 'ease-in'],
];
const toolTracks = [
  partTrack('bras-outil', 'Outil (tourne)', 'outil', [[0, 0], [TAKE_AT + 0.4, 0], [TAKE_AT + 1.25, 0.52, 'sine'], [TAKE_AT + 1.55, 0.5, 'sine'], [TAKE_AT + 2.5, 0.5], [TAKE_AT + 2.9, 0.41, 'sine'], [TAKE_AT + 3.4, 0.58, 'sine'], [TAKE_AT + 3.75, 0.5, 'sine']]),
  partTrack('bras-machoire-gauche', 'Mâchoire gauche', 'machoire-gauche', JAWS),
  partTrack('bras-machoire-droite', 'Mâchoire droite', 'machoire-droite', JAWS),
];

// ---- The turntable ----------------------------------------------------------------------------

/** Two chocks, sunk in the turntable, rise in front of and behind the tracks. */
const CHOCKS = [['cale-avant', 'Cale avant', -1], ['cale-arriere', 'Cale arrière', 1]] as const;
const CHOCK = { away: 0.235, height: 0.044, rise: 0.05 } as const;
const TURNED = [{ t: 1.9, v: [0, 0, 0] }, { t: 4.1, v: [0, TURN, 0], ease: 'sine' }, { t: 16.2, v: [0, TURN, 0] }, { t: 17.1, v: [0, LEAVE, 0], ease: 'sine' }];
/** Up and down with the turntable, `rise` more while the chocks are out. */
const lifted = (rise: number) => [
  { t: 0, v: [0, 0, 0] }, ...(rise ? [{ t: 0.35, v: [0, 0, 0] }, { t: 0.75, v: [0, rise, 0], ease: 'ease-out' }] : []),
  { t: 1.1, v: [0, rise, 0] }, { t: 2.1, v: [0, rise + LIFT, 0], ease: 'sine' }, { t: 16.2, v: [0, rise + LIFT, 0] }, { t: 17.1, v: [0, rise, 0], ease: 'sine' },
  ...(rise ? [{ t: 17.2, v: [0, rise, 0] }, { t: 17.6, v: [0, 0, 0], ease: 'sine' }] : []),
];
const platformTracks = [
  { id: 'plateau-levee', label: 'Plateau · levée', group: 'Plateau', type: 'keys', targets: [TURNTABLE], property: 'motion.offset', keys: lifted(0) },
  { id: 'plateau-tour', label: 'Plateau · rotation', group: 'Plateau', type: 'keys', targets: [TURNTABLE], property: 'transform.rotation', keys: TURNED },
  { id: 'colonne-levee', label: 'Colonne et bord · levée', group: 'Plateau', type: 'keys', targets: ['colonne', 'plateau-bord'], property: 'motion.offset', keys: lifted(0) },
  { id: 'cales-levee', label: 'Cales · sorties', group: 'Plateau', type: 'keys', targets: CHOCKS.map(([id]) => id), property: 'motion.offset', keys: lifted(CHOCK.rise) },
  ...CHOCKS.map(([id, label, side]) => ({ id: `${id}-tour`, label: `${label} · rotation`, group: 'Plateau', type: 'keys', targets: [id], property: 'transform.rotation', pivot: [0, 0, -side * CHOCK.away], keys: TURNED })),
];

// ---- R-01 -------------------------------------------------------------------------------------

const gestures = [
  // Its back to the arm: it looks up over one shoulder, then the other, its neck drawn in.
  { id: 'inquiet', label: 'Inquiet du bras', keys: [
    { t: 0.3, yaw: 60, headPitch: 15 }, { t: 0.9, yaw: 70, headPitch: 25, neck: -2 }, { t: 1.4, yaw: -55, headPitch: 20, neck: -3 }, { t: 1.8, yaw: -60, headPitch: 25, neck: -4, eyes: 20 }, { t: 2.2, neck: -5, headPitch: -10, eyes: 70 },
  ] },
  // Pulled backwards with its straitjacket, trembling, then let go all at once.
  { id: 'tire', label: 'Tiré en arrière', keys: [
    { t: 0.4, pitch: 7, headPitch: 25, eyes: 100, shift: 0.5 }, { t: 0.55, pitch: 8, headPitch: 22, eyes: 100, shift: -0.5 }, { t: 0.7, pitch: 7, headPitch: 25, eyes: 100, shift: 0.5 }, { t: 0.92, pitch: 8, headPitch: 22, eyes: 100, shift: -0.5 },
    { t: 1.03, pitch: -7, headPitch: -25, eyes: 60, ease: 'snap' }, { t: 1.25, pitch: 4, headPitch: 12 }, { t: 1.45, pitch: -2 }, { t: 1.7, yaw: 0 }, { t: 2.1, yaw: 75, headPitch: 15 }, { t: 2.8, yaw: 80, headPitch: 20, headRoll: 15 }, { t: 3.2, neck: -3, eyes: 30 },
  ] },
  // The straitjacket goes: jerked, then light; it shakes itself.
  { id: 'libre', label: 'Libéré, il se secoue', keys: [
    { t: 0.12, pitch: 8, headPitch: 30, eyes: 100 }, { t: 0.36, pitch: 8, headPitch: 30, eyes: 100, lift: 1 }, { t: 0.55, pitch: -7, headPitch: -20, eyes: 40 }, { t: 0.9, pitch: 2, lift: 1 }, { t: 1.5, yaw: 0, headPitch: 5 },
    { t: 1.9, roll: 6, headRoll: -15 }, { t: 2.05, roll: -6, headRoll: 15 }, { t: 2.2, roll: 6, headRoll: -15 }, { t: 2.35, roll: -5, headRoll: 12 }, { t: 2.5, roll: 3, headRoll: -6 }, { t: 2.8, lift: 1 }, { t: 3.3, yaw: 65, headPitch: 25 }, { t: 4.1, yaw: 85, headPitch: 20 }, { t: 4.6, yaw: 85, headPitch: 5 },
  ] },
];
const robotActions = [
  { t: 0.15, do: 'carried', heading: 0, seconds: 0.55, ease: 'sine', about: SPOT, centre: true },
  { t: 1.9, do: 'carried', heading: TURN, seconds: 2.2, ease: 'sine', about: SPOT, centre: false },
  { t: 3, do: 'gesture', gesture: 'inquiet' },
  { t: TUG_AT, do: 'jacket-tug' }, { t: TUG_AT, do: 'gesture', gesture: 'tire' },
  { t: TAKE_AT, do: 'jacket-take', entity: ARM, part: 'outil' }, { t: TAKE_AT, do: 'gesture', gesture: 'libre' },
  { t: DROP_AT, do: 'jacket-drop', rest: 0.3 },
  { t: 15.4, do: 'arms', out: true }, { t: 16.2, do: 'carried', heading: LEAVE, seconds: 0.9, ease: 'sine', about: SPOT, centre: false }, { t: 16.3, do: 'react', mood: 'proud' },
];

// ---- The shots --------------------------------------------------------------------------------

const camera = (id: string, label: string, position: readonly number[], target: readonly number[], fov: number) => ({ id, label: `Camisole · ${label}`, position, target, fov, roll: 0, orbit: 0 });
const cameras = [
  camera('arrivee', 'le plateau', [4.05, 1.25, 4.15], [2.95, 0.5, 2.05], 45),
  camera('prise', 'la prise, de côté', [4.35, 0.95, 2.75], [2.85, 0.57, 2.1], 46),
  camera('montre', 'le bras la montre', [3.75, 1, 3.85], [2.97, 0.66, 2.1], 45),
  camera('jet', 'vers le chariot', [4.25, 1.35, 3.2], [2.95, 0.5, 1.45], 48),
  camera('visage', 'R-01 bras libres', [4.15, 0.6, 2.95], [2.95, 0.4, 2.3], 42),
] as unknown as AnimationCamera[];
const shots = [
  { t: 0, camera: 'arrivee' }, { t: 4, camera: 'arrivee' }, { t: 5.4, camera: 'prise', ease: 'ease-in-out' }, { t: TAKE_AT + 0.2, camera: 'prise' }, { t: TAKE_AT + 1.05, camera: 'montre', ease: 'ease-in-out' },
  { t: DROP_AT - 1, camera: 'montre' }, { t: DROP_AT, camera: 'jet', ease: 'ease-in-out' }, { t: DROP_AT + 0.9, camera: 'jet' }, { t: DROP_AT + 1.9, camera: 'visage', ease: 'ease-in-out' },
];
const sound = (t: number, cue: string) => ({ t, do: 'sound', cue });

export const camisoleClip = {
  id: SCENE, label: 'Le bras retire la camisole de R-01', duration: SECONDS, end: 'hold',
  // The player watches (not skippable: R-01 acts in it).
  cinematic: { lock: 'all', skippable: false },
  markers: [{ t: TUG_AT, label: '1er essai (raté)' }, { t: TUG_AT + TUG.release, label: 'Elle échappe à la pince' }, { t: TAKE_AT, label: 'Camisole prise' }, { t: DROP_AT, label: 'Jetée au linge' }],
  tracks: [
    ...platformTracks, ...hingeTracks, ...toolTracks,
    { id: 'r01', label: 'R-01', type: 'robot', actions: robotActions },
    { id: 'plans', label: 'Plans', type: 'camera', shots },
    { id: 'sons', label: 'Sons', type: 'events', events: [
      sound(0.7, 'click'), sound(1.1, 'lift'), sound(3.5, 'click'), sound(4, 'click'), sound(5.66, 'click'), sound(TUG_AT + TUG.release, 'error'),
      sound(TUG_AT + 2.52, 'click'), sound(TUG_AT + 2.76, 'click'), sound(TUG_AT + 3.92, 'insert'), sound(TAKE_AT + 0.1, 'unlock'), sound(DROP_AT + 0.45, 'thud'), sound(DROP_AT + 1.02, 'click'), sound(DROP_AT + 1.26, 'click'), sound(16.3, 'success'), sound(17.5, 'click'),
    ] },
  ],
} as unknown as AnimationClip;

// ---- The room ---------------------------------------------------------------------------------

function plan(): FloorPlanInput {
  return {
    version: 1, height: 2.8, wall: 0.15, ambience: { level: 1.2, shadows: false },
    rooms: [{
      id: 'atelier', label: 'Atelier de déshabillage', x: 0, z: 0, width: 6, depth: 5, theme: 'technical', light: 'cold', fixtures: { kind: 'glow' },
      floor: { material: 'concrete', tint: '#c3c4bf' }, ceiling: { material: 'ceiling-tiles', tint: '#e8eef0' }, walls: { material: 'panels', tint: '#cfd6d8' },
    }],
    doors: [],
  };
}

function form(shape: string, id: string, label: string, [x, z]: XZ, params: Record<string, number>, more: Partial<Entity> = {}): Entity {
  let made = createFormPiece({ entities: [] }, shape as Parameters<typeof createFormPiece>[1], x, z);
  for (const [key, value] of Object.entries(params)) made = withFormChange(made, { param: [key, value] });
  return { ...made, id, label, ...more } as Entity;
}

/** A flat round plate that stands on the floor. */
const disc = (id: string, label: string, radius: number, height: number, color: string) =>
  form('cylinder', id, label, SPOT, { r: radius, h: height, n: 32 }, { position: [SPOT[0], height / 2, SPOT[1]], color, solid: false });

export function camisoleRoom(): Room {
  return demoRoom(plan(), 'retrait-camisole', 'Retrait de la camisole', {
    // Straight ahead, the turntable.
    spawn: [SPOT[0], 0, 4.1],
    settings: { trainee: true, capabilities: { gripper: 'start', lamp: 'start', jump: 'start' }, robotModes: { allowed: ['tall'], start: 'tall' } },
    entities: structure => {
      const { entities, add, put } = content(structure);
      put('zone', CALL_ZONE, 'Zone · R-01 sur le plateau', SPOT, { position: [SPOT[0], 0.3, SPOT[1]], size: [0.3, 0.6, 0.3] });
      add(
        form('platform', 'plateau-cadre', 'Cadre du plateau', SPOT, { w: 0.76, d: 0.76, h: FRAME, style: 4, edge: 2 }),
        disc('plateau-bord', 'Bord du plateau', 0.325, FRAME + 0.008, '#e2b13c'),
        { ...disc(TURNTABLE, 'Plateau tournant', 0.305, PLATE, '#4b545c'), solid: true },
        // Sunk in the floor, it shows under the turntable once that is up.
        form('cylinder', 'colonne', 'Colonne du plateau', SPOT, { r: 0.13, h: 0.14, n: 20 }, { position: [SPOT[0], PLATE - 0.02 - 0.07, SPOT[1]], color: '#8d979e', solid: false }),
        ...CHOCKS.map(([id, label, side]) => ({
          id, label: `${label} des chenilles`, position: [SPOT[0], PLATE - 0.006 - CHOCK.height / 2, SPOT[1] + side * CHOCK.away], size: [0.34, CHOCK.height, 0.035], color: '#e2b13c', solid: false,
        }) as unknown as Entity),
        // Not solid: it reaches over R-01 and the cart.
        { ...robotArmEntity(ARM, [FOOT[0], 0, FOOT[1]], SCALE, GRABBER_ARM_MODEL), label: 'Bras de déshabillage', solid: false },
      );
      put('kit:laundry-cart', CART, 'Chariot à linge', CART_AT, { position: [CART_AT[0], 0.25, CART_AT[1]], size: [0.8, 0.5, 0.56], solid: true });
      return entities;
    },
    animations: { clips: [camisoleClip], cameras, gestures } as unknown as NonNullable<Room['animations']>,
    reactions: [{
      id: SCENE, label: 'Le bras retire la camisole de R-01', group: 'Camisole', once: true,
      when: [{ on: 'turns-on', entity: CALL_ZONE }],
      do: [{ do: 'play', clip: SCENE }, { do: 'wait-clip', clip: SCENE }, { do: 'say', text: 'Bras libérés : R les range ou les sort, G saisit.', seconds: 4 }],
    }] as unknown as NonNullable<Room['reactions']>,
  });
}
