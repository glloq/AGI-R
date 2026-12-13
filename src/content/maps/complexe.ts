import { COMMON_KEYWORDS } from '../zia-keywords';
import { setAmbiance } from '../ambiance';
import { animationPresets } from '../animation/presets';
import { ROOM_THEMES, type RoomLightMode, type RoomTheme } from '../floor-plan-data';
import { floorPlanSchema, type Entity, type FloorPlanInput, type Room } from '../room';
import { storeyElevation } from '../floor-plan-storeys';
import { roomSchema } from '../room-migrations';
import type { RouteData } from '../room';
import type { TubePoint } from '../route-schema';
import { withSolidBodies } from '../tube-solid';
import { board, content, cue, demoRoom, piece, say } from '../demos/demo-kit';
import { createFormPiece, withFormChange } from '../forms';
import { insertPrefab, prefabLibrary } from '../prefabs';
import { turnedPrefab } from '../door-prefabs';
import { MINI_GAME_IDS, type MiniGameWindow } from '../mini-games';
import { withSuccessNote } from '../puzzle-rewards';

/**
 * « Complexe », the crash test map of the Lab, light version (lot CX-1, greg 2026-12-12: « une map
 * plus légère, repartir de zéro »). The former nine-room map lives on, frozen, for the tests of
 * the mechanisms it alone shows: tests/fixtures/maps/complexe-v1.ts.
 *
 *  Ground storey (2,8 m)                    Storey 1 (4,5 m), « Étage de ZIA », over the hall
 *     z 0 ┌───────────────┬──────┐            ┌───────────────┐
 *         │cage ▓▓▓  jeux │Rouge │ red         │cage ▓▓▓  ZIA  │ platforms, traps, springboard,
 *         │               ├──────┤             │               │ ZIA's screens and speaker,
 *         │▣ capsule      │Sombre│ dark        │      terminal ═══ chute duct over the dark room
 *     z 7 └───────────────┴──────┘            └───────────────┘
 *       x 0               9      13
 *
 * R-01 starts in its capsule open only at the front (the robot view held, a boot of its eyes),
 * drives out and raises its head. Two doors of the hall open by hand: E on the button beside each.
 * The red room: push the crate onto the plate. The dark room: lamp on (F), the code on the floor.
 * Up the tank's stairwell (switchbacks on belts): the terminal wants the code, the hatch opens.
 */
const HEIGHT = 2.8;
const WALL = 0.15;
/** Ceiling of the storey above: high (greg's point 308), for the jumps and the springboard. */
const UPSTAIRS_HEIGHT = 4.5;

type Rect = [number, number, number, number];
const room = (id: string, label: string, [x, z, width, depth]: Rect, theme: RoomTheme, light: RoomLightMode | undefined, extra: Record<string, unknown> = {}) => ({
  id, label, x, z, width, depth, theme,
  floor: ROOM_THEMES[theme].floor, ceiling: ROOM_THEMES[theme].ceiling, walls: ROOM_THEMES[theme].walls,
  ...(light ? { light } : {}), ...extra,
});

/**
 * The rooms: the hall and its two side rooms, ZIA's storey over the hall. ZIA's network (lot Z-4):
 * good upstairs, medium in the hall, weak in the red room, none in the dark one.
 */
const ROOMS = [
  // The hall's whole ceiling as a LED panel (MS-3): no lamp, no live light more.
  room('accueil', 'Accueil', [0, 0, 9, 7], 'office', 'warm', { fixtures: { kind: 'glow' }, ziaNetwork: 2 }),
  room('rouge', 'Salle rouge', [9, 0, 4, 3.5], 'technical', 'emergency', { ziaNetwork: 1 }),
  room('sombre', 'Pièce sombre', [9, 3.5, 4, 3.5], 'storage', 'dark', { ziaNetwork: 0 }),
  // Jointed plastic mats rising up the walls (MS-1, MS-5), enamel shades hanging 90 cm (MS-3).
  room('zia', 'Étage de ZIA', [0, 0, 9, 7], 'lab', 'cold', {
    storey: 1, height: UPSTAIRS_HEIGHT,
    floor: { material: 'resin', tint: '#9fb4a6', relief: 0.6 }, skirting: 'cove', fixtures: { kind: 'pendant', look: 'dish', density: 20, drop: 0.9 },
  }),
];

/** Code painted on the floor of the dark room, read with the robot's lamp. */
export const COMPLEXE_CODE = '4127';

/** The doors of the hall that open by hand, and the button beside each (hall side, low for R-01). */
const MANUAL_DOORS = [
  { door: 'porte-rouge', button: 'bouton-rouge', label: 'Bouton de la salle rouge', z: 1.75, buttonZ: 2.65 },
  { door: 'porte-sombre', button: 'bouton-sombre', label: 'Bouton de la pièce sombre', z: 5.25, buttonZ: 4.35 },
] as const;

/** The tank's stairwell (ES-3 to ES-5): switchbacks on belts, in the hall's north-west corner. */
const CAGE = { id: 'cage', x: 4.1, z: 0.45, direction: '-x', width: 1, steps: 'switchback', belt: true } as const;

/** The plan: three rooms below, ZIA's storey above, two ducts joined by a fall into the dark. */
export function complexePlan(): FloorPlanInput {
  return {
    version: 1, height: HEIGHT, wall: WALL,
    ambience: { level: 0.8, shadows: false },
    storeys: [{ label: 'Rez-de-chaussée' }, { label: 'Étage de ZIA' }],
    rooms: ROOMS,
    doors: MANUAL_DOORS.map(({ door, z }, n) => ({ id: door, x: 9, z, kind: 'door' as const, auto: false, look: n ? 'fire' as const : 'industrial' as const })),
    stairs: [CAGE],
    ducts: [
      // From the hall through the east wall into the dark room; its hatch in the hall opens by
      // itself as R-01 comes (lot CD-3).
      { id: 'conduit-sombre', points: [[7.2, 6.3], [12.2, 6.3]], hatch: [true, false], hatchAuto: [true, false] },
      // Upstairs: out through the east wall, up 40 cm (PL-19), closed over the dark room (a fall, PL-6c).
      { id: 'conduit-chute', storey: 1, points: [[5.4, 6.3], [8.2, 6.3], [10.6, 6.3]], levels: [0, 0.4, 0.4], capped: [false, true] },
    ],
    portals: [{ id: 'chute-sombre', from: 'conduit-chute', fromEnd: 1, to: 'conduit-sombre' }],
    lamps: [{ id: 'rouge-1', x: 11, z: 1.75 }],
  };
}

/** Height of the floor of ZIA's storey above the ground. */
const UP = storeyElevation(floorPlanSchema.parse(complexePlan()), 1);

/** Points of a tube laid on a surface: centre a radius off it, and the face (1 +x, 2 −x, 3 +y, 4 −y, 5 +z, 6 −z). */
const on = {
  floor: (x: number, z: number, r: number, base = 0): TubePoint => [x, base + r, z, 3],
  ceiling: (x: number, z: number, r: number, base = 0): TubePoint => [x, base + HEIGHT - r, z, 4],
  north: (x: number, y: number, wall: number, r: number): TubePoint => [x, y, wall + WALL / 2 + r, 5],
  south: (x: number, y: number, wall: number, r: number): TubePoint => [x, y, wall - WALL / 2 - r, 6],
  west: (y: number, z: number, wall: number, r: number): TubePoint => [wall + WALL / 2 + r, y, z, 1],
  east: (y: number, z: number, wall: number, r: number): TubePoint => [wall - WALL / 2 - r, y, z, 2],
};

/** Floor lines, cables, pipes and painted traces: a few of each family of « Tracés ». */
function traced(): RouteData[] {
  const r = 0.012;
  return withSolidBodies({ routes: [
    // From the capsule to the two buttons; the hazard line in front of the plate of the red room.
    { id: 'ligne-depart', profile: 'floor-line', color: 'yellow', arrows: 'forward', points: [[1.6, 4], [6, 4], [8.2, 3.5]] },
    { id: 'ligne-rouge', profile: 'floor-line', color: 'yellow', style: 'hazard', width: 0.12, points: [[11.2, 0.4], [11.2, 3.1]] },
    // The red signal cable: from the button up the wall to the head of the red door. It glows while the button is on.
    { id: 'cable-bouton', profile: 'cable', color: 'red', radius: r, sag: 0, signal: 'bouton-rouge', points: [on.east(0.5, 2.65, 9, r), on.east(2.35, 2.65, 9, r), on.east(2.35, 2.3, 9, r)] },
    // Pipes of the red room along its north wall with clamps; one solid on the floor (12 cm): R-01 and the crate go round it.
    { id: 'rouge-1', profile: 'pipe', color: 'red', radius: 0.04, clamps: true, points: [on.north(9.4, 0.7, 0, 0.04), on.north(12.6, 0.7, 0, 0.04), on.north(12.6, HEIGHT - 0.3, 0, 0.04)] },
    { id: 'tuyau-sol', profile: 'pipe', color: 'yellow', radius: 0.06, clamps: true, solid: true, points: [on.floor(12.85 - 0.06, 3, 0.06), on.floor(10, 3, 0.06)] },
    // Upstairs (TR-10, TR-7b): a cable tray across the ceiling, a floor protector, a hazard band.
    { id: 'chemin-cables', profile: 'cable', look: 'tray', color: 'grey', radius: 0.025, sag: 0, points: [on.ceiling(0.4, 3.5, 0.025, UP + UPSTAIRS_HEIGHT - HEIGHT), on.ceiling(8.6, 3.5, 0.025, UP + UPSTAIRS_HEIGHT - HEIGHT)] },
    { id: 'passe-cable', profile: 'cable', look: 'protector', color: 'yellow', radius: 0.015, sag: 0, points: [on.floor(5, 0.2, 0.015, UP), on.floor(5, 2.2, 0.015, UP)] },
    { id: 'bande-danger', profile: 'barrier', kind: 'paint', style: 'hazard', color: 'yellow', radius: 0.05, height: 0.03, solid: false, points: [on.south(0.4, UP + 0.4, 7, 0), on.south(2.6, UP + 0.4, 7, 0)] },
  ] as RouteData[] }).routes;
}

/** A parametric platform of « Plateformes » (lot P-0) at (x, z) on the storey above. */
function platform(id: string, label: string, [x, z]: [number, number], params: Record<string, number>, extra: Partial<Entity> = {}): Entity {
  let made = createFormPiece({ entities: [] }, 'platform', x, z);
  for (const [key, value] of Object.entries(params)) made = withFormChange(made, { param: [key, value] });
  return { ...made, id, label, position: [made.position[0], made.position[1] + UP, made.position[2]], ...extra } as Entity;
}

/** The big posters of the hall (greg: five at most in the arrival room): where along which wall, share of its height. */
const BIG_POSTERS: readonly [number, 'north' | 'south' | 'west', number, string][] = [
  [2.2, 'south', 0.75, 'agir-z'], [6.4, 'south', 0.5, 'agir-recharger'], [1.6, 'west', 0.6, 'agir-energie'],
];

export function complexeRoom(): Room {
  const built = demoRoom(complexePlan(), 'carte-complexe', 'Complexe', {
    // In front of the capsule's exit (« Directement en mode robot » puts R-01 here).
    spawn: [1.7, 0, 4],
    // A battery for the HUD and the capsule's recharge (HJ-1, HJ-2, CA-2): ample for the whole tour.
    battery: { capacity: 300, perMetre: 0.3, perRadian: 0.05, lampPerSecond: 0.1, perAction: 0.5, idlePerSecond: 0 },
    settings: {
      capabilities: { lamp: 'start', jump: 'start', camera: 'off', projector: 'off', gripper: 'off' },
      robotModes: { allowed: ['compact', 'tall', 'humanoid'], start: 'tall' },
      idleReactions: { enabled: true, delay: 30 },
      loading: { title: 'Complexe', mode: 'mix', transmissions: [{ id: 'complexe-1', text: 'Station technique : alimentation partielle, éclairage de secours.' }] },
      // Atelier Sons (SO-7): one variant of the level, on the push of a crate (each variant weighs
      // in the « PC modeste » budget of audio settings: two put the level at 90 %).
      soundLibrary: {
        'son-carton': { label: 'Carton poussé', base: 'thud', recipe: { pitch: 0.7, gain: 0.8 } },
        // Audio v2 (A5): the tank's stairwell belts are machines in three phases (« Son de machine »,
        // family Convoyeur): they start as R-01 comes near, hum while running, stop behind it.
        'son-tapis-depart': { label: 'Tapis de la cage · Démarrage', base: 'door-open', recipe: { pitch: 1, gain: 1 }, zzfx: [0.5, 0, 44.65, 0.02, 0.3, null, 3, null, null, null, 44.65, 0.2, null, 0.42, null, null, null, null, null, null, -1200] },
        'son-tapis-marche': { label: 'Tapis de la cage · Marche', base: 'lift', recipe: { pitch: 1, gain: 1 }, zzfx: [0.45, 0, 89.73, null, 1.048, 0, 3, null, null, null, null, null, 0.09524, 0.45, null, null, null, null, null, 0.32, -1160] },
        'son-tapis-arret': { label: 'Tapis de la cage · Arrêt', base: 'door-close', recipe: { pitch: 1, gain: 1 }, zzfx: [0.45, 0, 89.3, 0.005, 0.05, 0.4, 3, null, -0.5, null, null, null, null, 0.42, null, null, null, null, null, null, -1100] },
        // Composed on the timeline (« Composer un son »): the red button's double click and its relay.
        'son-bouton-relais': { label: 'Bouton rouge · Relais', base: 'click', recipe: { pitch: 1, gain: 1 }, parts: [{ ref: 'click', repeat: 2, every: 0.07 }, { ref: 'thud', delay: 0.16, gain: 0.6, pitch: 1.6 }] },
      },
      actionSounds: { push: 'son-carton' },
    },
    entities: structure => {
      const { entities, add, put } = content(structure);
      // The start capsule (CA-1, CA-3, CA-4): open only at the front, its exit towards the hall (east),
      // its back against the west wall as before it was made a third smaller.
      put('capsule', 'capsule-depart', 'Capsule de départ', [0.47, 4], { mechanism: { type: 'capsule', start: true, opening: 'facade' } }, 1);
      for (const { button, label, buttonZ } of MANUAL_DOORS) put('kit:wall-switch', button, label, [8.905, buttonZ], { position: [8.905, 0.35, buttonZ] }, 1);
      // Four chairs of one model round a low table (atelier Meshs: « Cet objet seul » or « Tous »).
      // (Clear of the way along the south wall to the duct, z 6,3.)
      for (const [n, x, z] of [[1, 4.2, 4.65], [2, 4.8, 4.65], [3, 3.65, 5.3], [4, 5.35, 5.3]] as const) put('kit:meeting-chair', `accueil-chaise-${n}`, 'Chaise', [x, z]);
      put('kit:coffee-table', 'accueil-table', 'Table basse', [4.5, 5.3]);
      add(board('panneau-accueil', 'Complexe', [
        '[E] sur un bouton : sa porte s’ouvre.',
        'Salle rouge : la caisse sur la plaque.',
        'Pièce sombre : [F] la lampe, le sol.',
        'La cage du tank monte à l’étage.',
      ], [7.4, 1.3, 6.92], '-z', 1.4));
      // A welcome jingle (SO-U4): an ambience speaker played once when the level starts, so the Plan
      // sonore shows its four types of points (interaction, continu, ZIA, ambiance). High on the north
      // wall, 2 m from the red room: its zone stops at the walls, goes on muffled behind them (SO-U9)
      // and through the ceiling into ZIA's storey (SO-U10).
      add(piece(structure, 'speaker', 'accueil-jingle', 'Jingle d’accueil', [7, 0.18], {
        position: [7, 2.3, 0.18], soundPurpose: 'ambience', soundDecor: true, soundReach: 8,
        // Played on the bells of the « Carillon d’accueil » tune (SO-M3): instrument, rhythm and echo.
        mechanism: { type: 'speaker', message: 'Jingle d’accueil.', tones: '4247', seconds: 2,
          tune: { instrument: 'carillon', tempo: 110, beats: [1, 1, 1, 2], echo: 0.35 } },
      }));
      // A camera on its mount (CM-1), high on the south wall: it sweeps the hall and follows R-01.
      put('security-camera', 'accueil-camera', 'Caméra de l’accueil', [3.8, 6.775], {
        position: [3.8, 2.3, 6.775], yaw: 2,
        mechanism: { type: 'security-camera', range: 6, halfAngle: 0.35, yaw: -0.3, pitch: 0.55, sweep: 0.7, period: 10, track: true, cone: true, tilt: 0.35, coneColor: 'amber' },
      });
      // Red room (emergency light): the crate and its plate.
      put('push-block', 'caisse', 'Caisse à pousser', [10, 1.4]);
      put('weight-plate', 'plaque-rouge', 'Plaque de la salle rouge', [12.2, 2.2]);
      // Dark room: the code on the floor, objects for the robot's lamp and their shadows.
      put('kit:dry-store-shelf', 'sombre-etagere', 'Étagère', [12.6, 5.3], {}, 3);
      put('kit:barrel', 'sombre-fut-1', 'Fût', [12.6, 3.9]);
      put('kit:barrel', 'sombre-fut-2', 'Fût', [12, 3.9]);
      put('kit:pallet', 'sombre-palette', 'Palette', [9.8, 4]);
      // Audio v2 (A9): a metal crate on the pallet; pushed off it, it lands with a metal knock.
      put('push-block', 'sombre-caisse-metal', 'Caisse en métal sur la palette', [9.8, 4], { size: [0.4, 0.4, 0.4], position: [9.8, 0.35, 4], physics: { gravity: true }, surface: { material: 'tread-plate' } });
      put('push-block', 'sombre-cartons', 'Cartons à pousser', [11, 4], { model: 'stacked-boxes', size: [0.8, 0.9, 0.6], position: [11, 0.45, 4] });
      add({ id: 'code-sol', label: 'Code peint au sol', position: [11.4, 0.002, 4.9], size: [0.6, 0.01, 0.3], color: '#f4f1e8', solid: false,
        mechanism: { type: 'decal', facing: '+y', content: 'text', text: COMPLEXE_CODE, clue: true, reveal: 'robot-lamp', frame: 'none' } } as Entity);
      // Plates over the two doors (AF-2), seen from the hall.
      for (const [id, text, z] of [['rouge', 'SALLE ROUGE', 1.75], ['sombre', 'PIÈCE SOMBRE', 5.25]] as const) {
        add({ id: `plaque-porte-${id}`, label: `Plaque « ${text} »`, position: [8.919, 2.3, z], size: [0.012, 0.12, 0.42], color: '#1d2b33', solid: false,
          mechanism: { type: 'decal', facing: '-x', content: 'text', text, textStyle: { font: 'condensed', bold: true, align: 'center', background: '#e8ecef' }, support: 'plate', frame: 'none', clue: false, reveal: 'always' } } as Entity);
      }
      // A few big posters of the library (AF-1), at the hall's eye level.
      for (const [along, wall, share, name] of BIG_POSTERS) {
        const height = Math.round(HEIGHT * share * 100) / 100;
        const width = Math.round(height * 0.75 * 100) / 100;
        const face = WALL / 2 + 0.006;
        const [x, z, facing] = wall === 'south' ? [along, 7 - face, '-z'] : wall === 'north' ? [along, face, '+z'] : [face, along, '+x'];
        const across = facing[1] === 'x';
        add({ id: `affiche-accueil-${name}`, label: `Grande affiche (${Math.round(share * 100)} % du mur)`,
          position: [x, Math.max(height / 2, Math.min(1.45, HEIGHT - height / 2)), z], size: across ? [0.01, height, width] : [width, height, 0.01], color: '#ffffff', solid: false,
          mechanism: { type: 'decal', facing, content: 'texture', frame: 'none', clue: false, reveal: 'always', texture: `img-poster-${name}` } } as Entity);
      }
      add({ id: 'alerte-rouge', label: 'Affiche d’alerte', position: [11, 1.5, 3.419], size: [0.42, 0.3, 0.005], color: '#1f2328', solid: false,
        mechanism: { type: 'decal', facing: '-z', content: 'document', document: { title: 'ATTENTION', lines: ['Plaque de charge', 'Caisse seulement'], style: 'alert' }, frame: 'none', clue: false, reveal: 'always' } } as Entity);

      // Storey 1, ZIA's room: her face on three screens in her three tints (Z-2), her speaker.
      const up = (entity: Entity, lift = 0): Entity => ({ ...entity, position: [entity.position[0], entity.position[1] + UP + lift, entity.position[2]] });
      add(up(piece(structure, 'kit:desk', 'zia-bureau', 'Bureau', [6, 0.5])));
      add(up(piece(structure, 'zia:monitor', 'zia-ecran-vert', 'Écran de ZIA (vert)', [6, 0.5]), 0.75));
      add(up(piece(structure, 'zia:video-conference-screen', 'zia-ecran-bleu', 'Grand écran de ZIA (bleu)', [8, 0.15], { zia: { tint: 'blue', gaze: true, react: true } }), 0.9));
      // Lot EC-1: the amber screen plays a short video (three images in turn, 2 s each) until ZIA comes on it.
      add(up(piece(structure, 'zia:tv-stand', 'zia-ecran-ambre', 'Écran sur pied (petite vidéo)', [8.6, 2.2], {
        zia: { tint: 'amber', gaze: true, react: true }, screen: { show: 'slides', images: ['blueprint', 'machine-photo', 'robot-poster'], seconds: 2 },
      }, 3)));
      // E on her speaker: she speaks, and the network is cut for a while (Z-3, Z-4).
      add(up(piece(structure, 'speaker', 'zia-haut-parleur', 'Haut-parleur de ZIA', [4.6, 0.18], {
        position: [4.6, 0.8, 0.18], soundReach: 9,
        mechanism: { type: 'speaker', message: 'Ici ZIA. Le conduit à l’est descend dans la pièce sombre.', tones: '', seconds: 4 },
      })));
      // The hum of her machines (SO-7): an ambience speaker every 10 s, heard within 9 m.
      add(up(piece(structure, 'speaker', 'zia-ventilation', 'Ventilation de l’étage', [8.82, 5], {
        position: [8.82, 2.2, 5], soundPurpose: 'ambience', soundDecor: true, soundReach: 9,
        // And its breath in between (SO-U6): a continuous hiss within the same 9 m, muffled below.
        // A sound point: nothing to see, the hum comes out of the wall (backstage, not solid).
        soundLoop: { kind: 'ventilation', gain: 0.8 }, backstage: true, solid: false,
        mechanism: { type: 'speaker', message: 'Ventilation de l’étage.', tones: '1212', seconds: 2 },
      }, 3)));
      // The way out: the terminal wants the code of the dark room, then the hatch opens.
      add(up(piece(structure, 'terminal', 'terminal', 'Terminal de sortie', [8.4, 3.4], {
        mechanism: { type: 'terminal', prompt: 'Code de sortie ?', answers: [COMPLEXE_CODE], hint: 'La pièce sombre : allumez la lampe et regardez le sol.' },
      }, 3)));
      add(up(piece(structure, 'exit', 'sortie', 'Trappe de sortie', [7.4, 2.6], { model: 'exit-hatch', mechanism: { type: 'exit', locked: true } })));
      // Jumps (P-1, P-0): a step (small hop), a crate (charged jump), a landing (at the limit).
      for (const [id, label, x, h, style, edge] of [['saut-marche', 'Marche (12 cm)', 4.4, 0.12, 0, 0], ['saut-caisse', 'Caisse (30 cm)', 5.3, 0.3, 3, 0], ['saut-palier', 'Palier (48 cm)', 6.3, 0.48, 4, 2]] as const) {
        add(platform(id, label, [x, 2.9], { w: 0.6, d: 0.6, h, style, edge }));
      }
      // A moving platform (P-2, P-2b): R-01 drives on, it leaves to the east, then rises 30 cm northwards.
      add(platform('zia-plateforme-mobile', 'Plateforme mobile', [0.9, 3], { w: 0.8, d: 0.8, h: 0.07, style: 4, edge: 2 },
        { route: { points: [[2.6, 0, 0], [2.6, 0.3, -0.6]], mode: 'auto', speed: 0.5, dwell: 2, legs: [{ wait: 1 }, { speed: 0.3 }] } } as Partial<Entity>));
      const cone = piece(structure, 'kit:traffic-cone', 'zia-plateforme-cone', 'Cône sur la plateforme', [1.15, 2.75], { solid: false, parent: 'zia-plateforme-mobile' });
      add(up({ ...cone, position: [cone.position[0], 0.07 + cone.size[1] / 2, cone.position[2]], size: [0.18, cone.size[1], 0.18] }));
      // Traps (P-3, P-3b): a hole into the dark in the south-west corner, three tiles over it, a
      // checkpoint north of it, the switch of two of the tiles.
      add(up(piece(structure, 'pit', 'zia-trou-noir', 'Trou noir', [1.4, 5.6], { size: [1.4, 0.1, 2.3] })));
      add(up(piece(structure, 'checkpoint', 'zia-reprise', 'Point de reprise', [1.4, 3.9])));
      for (const [id, label, z, trap] of [
        ['zia-piege-effondre', 'Dalle qui s’effondre', 4.8, { kind: 'collapse', after: 1, back: 4 }],
        ['zia-piege-signal', 'Dalle sur interrupteur', 5.6, { kind: 'signal', after: 1, back: 4, on: 'zia-interrupteur-piege' }],
        ['zia-piege-apparait', 'Dalle qui apparaît', 6.4, { kind: 'appear', after: 1, back: 4, on: 'zia-interrupteur-piege' }],
      ] as const) add(platform(id, label, [1.4, z], { w: 0.6, d: 0.6, h: 0.07, style: 1, edge: 2 }, { trap } as Partial<Entity>));
      add(up(piece(structure, 'switch', 'zia-interrupteur-piege', 'Interrupteur de la dalle', [2.7, 4])));
      // A springboard (P-4): R-01 driving on is thrown 1 m up.
      add(platform('zia-tremplin', 'Tremplin', [4.4, 5.6], { w: 0.7, d: 0.7, h: 0.07, style: 4, edge: 2 }, { spring: { height: 1 } } as Partial<Entity>));
      add(up(board('panneau-zia', 'Étage de ZIA', ['Haut-parleur [E] : coupure réseau.', 'Trois blocs : sautez, [Espace]', 'tenu pour un saut chargé.', 'Au sud-ouest : dalles piégées.', 'Le conduit à l’est : la chute', 'vers la pièce sombre.'], [4.5, 1.3, 6.92], '-z', 1.6)));
      return entities;
    },
    links: [
      ...MANUAL_DOORS.map(({ door, button }) => ({ from: button, to: `plan-door-${door}` })),
      { from: 'terminal', to: 'sortie', input: 'in' },
    ],
    // Z-11: kept between the plays of the player (their machine): how many times they said yes to ZIA.
    // ZA-3: the player writes to ZIA on the phone (C); she answers her keywords.
    // ZA-6: a small pseudo-AI: her base personality (insults escalate until she sulks, apologies mend
    // it…), a secret code, a sequence of words and a family of the level's own words.
    ziaKeywords: {
      entries: [
        { id: 'root', words: ['zia root'], match: 'code', text: 'Accès développeur… accordé. Je plaisante. Mais bien essayé.', mood: 'mischief', affection: 5, send: 'zia-root' },
        { id: 'ouvre-porte', words: ['ouvre', 'porte'], match: 'order', text: 'Je n’ai pas les droits sur les portes. Cherche les boutons.', replies: ['Les portes ne m’écoutent pas, R-01.'], mood: 'concerned' },
        { id: 'station', words: [], families: ['station'], text: 'Cette station tourne sans humains depuis des années.', replies: ['Le Complexe ? Quatre pièces, une capsule et moi.'], mood: 'curious' },
        ...COMMON_KEYWORDS,
        { id: 'code', words: ['code', 'mot de passe', '4127'], text: 'Le code ? Cherche dans la pièce sombre, lampe allumée.', mood: 'mischief', send: 'zia-code-demande' },
      ],
      families: [{ id: 'station', label: 'La station', words: ['station', 'complexe', 'labo', 'laboratoire', 'usine', 'batiment', 'ou suis je', 'ou sommes nous'] }],
    },
    // Z-12: a varied end-of-level table for testing (every counter is recorded by default).
    stats: { show: ['time', 'tries', 'distance', 'jumps', 'drops', 'high-drops', 'drop-max', 'bumps', 'pit-falls', 'battery-used', 'pickups', 'rooms', 'zia-answers'] },
    memories: [{ id: 'zia-oui-dits', label: 'Oui dits à ZIA', kind: 'counter', min: 0, max: 999, initial: 0, keep: true }],
    reactions: [
      { id: 'intro', label: 'Accueil', when: [{ on: 'level-starts' }], do: [say('Station technique. Sortez de la capsule et levez la tête.', 5)] },
      { id: 'bouton-rouge', label: 'Bouton de la salle rouge', group: 'Portes', once: true, when: [{ on: 'activated', entity: 'bouton-rouge' }], do: [say('La salle rouge s’ouvre.')] },
      { id: 'rouge', label: 'Plaque de la salle rouge', once: true, when: [{ on: 'turns-on', entity: 'plaque-rouge' }], do: [cue('success'), say('Plaque chargée : le terminal de l’étage attend le code.')] },
      { id: 'ambiance-zia', label: 'Ambiance · Ventilation de l’étage', group: 'Ambiances du Plan sonore', rerun: 'ignore',
        when: [{ on: 'level-starts' }, { on: 'every', seconds: 10 }], do: [{ do: 'pulse', entity: 'zia-ventilation', input: 'in' }] },
      { id: 'ambiance-accueil', label: 'Ambiance · Jingle d’accueil', group: 'Ambiances du Plan sonore', rerun: 'ignore',
        when: [{ on: 'level-starts' }], do: [{ do: 'pulse', entity: 'accueil-jingle', input: 'in' }] },
      // ZIA (lots Z-3 to Z-7, docs/72 § 7): her notification, her network, the phone (C), a bubble by her speaker.
      { id: 'zia-bonjour', label: 'ZIA salue R-01', group: 'ZIA', once: true, when: [{ on: 'level-starts' }],
        // Z-11: she remembers the player's earlier plays of Complexe (kept on their machine).
        do: [{ do: 'wait', seconds: 3 },
          { do: 'if', if: { mode: 'all', terms: [{ lastEnding: 'battery', is: true }] },
            then: [{ do: 'zia', text: 'Batterie vide la dernière fois… Reste près de la capsule pour te recharger.', mood: 'concerned' }],
            else: [{ do: 'if', if: { mode: 'all', terms: [{ played: 'lastFalls', compare: 'at-least', value: 1 }] },
              then: [{ do: 'zia', text: 'La dernière fois, tu es tombé dans un trou. Regarde où tu roules !', mood: 'mischief' }],
              else: [{ do: 'zia', say: 'hello', mood: 'happy' }] }] },
          { do: 'if', if: { mode: 'all', terms: [{ played: 'plays', compare: 'at-least', value: 2 }, { lastEnding: 'won', is: true }] },
            then: [{ do: 'wait', seconds: 2 }, { do: 'zia', text: 'Tu as déjà réussi ce niveau. Tu reviens pour moi ?', mood: 'proud' }] },
          { do: 'wait', seconds: 4 },
          { do: 'zia', text: 'Tu me réponds ? Ouvre le téléphone : touche C, ou l’icône réseau en haut à droite.', choices: [{ label: 'Oui', send: 'zia-oui' }, { label: 'Non', send: 'zia-non' }] }] },
      { id: 'zia-oui', label: 'ZIA : réponse oui', group: 'ZIA', when: [{ on: 'message', message: 'zia-oui' }],
        do: [{ do: 'add-memory', memory: 'zia-oui-dits', value: 1 },
          { do: 'if', if: { mode: 'all', terms: [{ memory: 'zia-oui-dits', compare: 'at-least', value: 2 }] },
            then: [{ do: 'zia', text: 'Encore oui ! Tu me dis toujours oui, toi.', mood: 'happy', affection: 10 }],
            else: [{ do: 'zia', text: 'Super ! Tiens, un souvenir de mes années de service.', mood: 'proud', image: 'robot-poster', affection: 10 }] }] },
      { id: 'zia-non', label: 'ZIA : réponse non', group: 'ZIA', when: [{ on: 'message', message: 'zia-non' }],
        do: [{ do: 'zia', text: 'Non ? Tu viens pourtant de me répondre…', mood: 'mischief', affection: -5 }, { do: 'wait', seconds: 3 }, { do: 'zia', say: 'big-z' }] },
      // Z-10: her medium network in the hall, then a direction (the way up, by the tank's stairwell).
      { id: 'zia-accueil', label: 'ZIA : l’accueil capte moyennement', group: 'ZIA', once: true, when: [{ on: 'activated', entity: 'bouton-rouge' }],
        do: [{ do: 'wait', seconds: 2 }, { do: 'zia', text: 'Dans l’accueil, mon réseau est moyen : mes mots y arrivent lettre par lettre. Regarde les barres en haut à droite.', mood: 'curious' },
          { do: 'wait', seconds: 6 }, { do: 'zia', say: 'direction', direction: 'up' }] },
      { id: 'zia-rouge', label: 'ZIA : photo de la salle rouge', group: 'ZIA', once: true, when: [{ on: 'turns-on', entity: 'plaque-rouge' }],
        do: [{ do: 'zia', say: 'bravo', mood: 'proud' }, { do: 'wait', seconds: 3 },
          { do: 'zia', text: 'Ici le réseau est faible : tu ne peux pas répondre. Retourne à l’accueil. Tu veux une photo ?', choices: [{ label: 'Oui', send: 'zia-photo' }, { label: 'Non merci', send: 'zia-pas-de-photo' }] }] },
      { id: 'zia-photo', label: 'ZIA : photo envoyée', group: 'ZIA', when: [{ on: 'message', message: 'zia-photo' }],
        do: [{ do: 'if', if: { mode: 'all', terms: [{ ziaMood: 'sulky', is: true }] },
          then: [{ do: 'zia', say: 'yes', mood: 'happy' }, { do: 'zia', text: 'Je ne boude plus. Voilà la salle rouge.', image: 'machine-photo' }],
          else: [{ do: 'zia', text: 'Voilà la salle rouge, avant qu’elle ne rouille.', mood: 'happy', image: 'machine-photo' }] }] },
      { id: 'zia-pas-de-photo', label: 'ZIA : pas de photo', group: 'ZIA', when: [{ on: 'message', message: 'zia-pas-de-photo' }],
        do: [{ do: 'zia', say: 'sulk' }, { do: 'wait', seconds: 2 }, { do: 'zia', text: 'Je la garde pour moi. Sauf si tu me la redemandes.', choices: [{ label: 'Montre-la', send: 'zia-photo' }] }] },
      { id: 'zia-coupure', label: 'ZIA : coupure du réseau', group: 'ZIA', once: true, when: [{ on: 'activated', entity: 'zia-haut-parleur' }],
        do: [{ do: 'zia-network', value: 0 }, { do: 'wait', seconds: 4.5 },
          { do: 'zia', text: 'Coupure réseau ! Je ne parle plus que par ce haut-parleur.', mood: 'concerned' }, { do: 'wait', seconds: 5 },
          { do: 'zia', text: 'Tu as eu peur ?', choices: [{ label: 'Oui', send: 'zia-peur' }, { label: 'Pas du tout', send: 'zia-pas-peur' }] }, { do: 'wait', seconds: 4 },
          { do: 'zia', say: 'wait' }, { do: 'wait', seconds: 5 }, { do: 'zia-network', value: 'rooms' }] },
      { id: 'zia-peur', label: 'ZIA : peur', group: 'ZIA', when: [{ on: 'message', message: 'zia-peur' }], do: [{ do: 'zia', text: 'Moi aussi. Ne me laisse plus jamais sans réseau.', mood: 'sleepy' }] },
      // Z-12: ZIA reads the counters of the play (« Statistique de la partie »).
      { id: 'zia-chocs', label: 'ZIA : trop de chocs', group: 'ZIA', once: true, when: [{ on: 'every', seconds: 2 }],
        if: { mode: 'all', terms: [{ stat: 'bumps', compare: 'at-least', value: 5 }] },
        do: [{ do: 'zia', text: 'Cinq chocs contre les murs… Tu conduis les yeux fermés ?', mood: 'mischief' }] },
      { id: 'zia-grande-chute', label: 'ZIA : chute de plus de 2 m', group: 'ZIA', once: true, when: [{ on: 'every', seconds: 2 }],
        if: { mode: 'all', terms: [{ stat: 'high-drops', compare: 'at-least', value: 1 }] },
        do: [{ do: 'zia', text: 'Plus de deux mètres de chute ! Tes amortisseurs ont tenu ?', mood: 'concerned' }] },
      // ZA-4: her affection for R-01 (kept between plays) changes what she says.
      { id: 'zia-affection', label: 'ZIA : elle s’attache', group: 'ZIA', once: true, when: [{ on: 'every', seconds: 2 }],
        if: { mode: 'all', terms: [{ ziaAffection: 'at-least', value: 70 }] },
        do: [{ do: 'zia', text: 'Tu sais quoi, R-01 ? Je t’aime bien, toi.', mood: 'happy' }] },
      // ZA-6: what the logic reads of her conversation: five insults and she cuts her network a while.
      { id: 'zia-insultes', label: 'ZIA : trop d’insultes', group: 'ZIA', once: true, when: [{ on: 'every', seconds: 1 }],
        if: { mode: 'all', terms: [{ ziaHeard: '#insulte', compare: 'at-least', value: 5 }] },
        do: [{ do: 'zia', text: 'Ça suffit. Je coupe le réseau. Réfléchis un peu.', mood: 'angry' }, { do: 'wait', seconds: 1 },
          { do: 'zia-network', value: 0 }, { do: 'wait', seconds: 15 }, { do: 'zia-network', value: 'rooms' }, { do: 'zia', text: 'Bon. On reprend ?', mood: 'sulky' }] },
      { id: 'zia-root', label: 'ZIA : code développeur', group: 'ZIA', when: [{ on: 'message', message: 'zia-root' }], do: [cue('success')] },
      { id: 'zia-pas-peur', label: 'ZIA : pas peur', group: 'ZIA', when: [{ on: 'message', message: 'zia-pas-peur' }], do: [{ do: 'zia', say: 'chat', mood: 'mischief' }] },
    ],
    objectives: {
      order: 'any',
      steps: [
        { id: 'rouge', label: 'Ouvrir la salle rouge', signal: 'bouton-rouge', expected: true },
        { id: 'plaque', label: 'Charger la plaque de la salle rouge', signal: 'plaque-rouge', expected: true },
        { id: 'sombre', label: 'Ouvrir la pièce sombre', signal: 'bouton-sombre', expected: true },
        { id: 'code', label: 'Taper le code de la pièce sombre', signal: 'terminal', expected: true },
      ],
    },
    routes: traced(),
  });
  // Mini-games seen from above (E-7a, E-7b, E-8): three screens against the hall's north wall,
  // in front of R-01 as it leaves its capsule; each lights its green lamp once solved.
  const games = [['puzzle-sliding', 5.6], ['puzzle-lights', 6.5], ['puzzle-pipes', 7.4]].reduce(
    (level, [prefab, x]) => insertPrefab(level, prefab as string, [x as number, 0, 0.3], prefabLibrary[prefab as string]!), built);
  // Lots MJ-1 to MJ-3 (docs/86): one multi-game arcade borne against the hall's south wall, by the
  // capsule: the player chooses among all the games. A borne costs about three objects to draw and
  // the hall (94 % of « PC modeste ») has room for one. ZIA cheers the first game won (answer 564).
  const placed = insertPrefab(games, 'puzzle-paddle', [1.4, 0, 6.65], turnedPrefab(prefabLibrary['puzzle-paddle']!));
  const borne = 'puzzle-paddle-1-screen';
  const window: MiniGameWindow = { frame: 'arcade', size: 'large', background: '#05070a', frameColor: '#1a1030', accent: '#ff8800' };
  const cheer = { id: 'zia-borne', label: 'ZIA : borne d’arcade réussie', group: 'ZIA', once: true, when: [{ on: 'turns-on', entity: borne }],
    do: [{ do: 'zia', text: 'Tu as gagné à la borne ! Je savais que tu avais des réflexes cachés.', mood: 'happy' }] } as unknown as NonNullable<Room['reactions']>[number];
  const names: Record<string, string> = { 'puzzle-pipes-1-screen': 'Écran Tuyaux', 'puzzle-lights-1-screen': 'Écran Interrupteurs', 'puzzle-sliding-1-screen': 'Écran Taquin', [borne]: 'Borne d’arcade' };
  const named = withSuccessNote({ ...placed,
    // No light (a light map): the screen turns green.
    entities: placed.entities.filter(entity => entity.id !== 'puzzle-paddle-1-lamp').map(entity => {
      const labelled = names[entity.id] ? { ...entity, label: names[entity.id]! } : entity;
      return entity.id === borne && labelled.mechanism?.type === 'terminal' && labelled.mechanism.grid
        ? { ...labelled, mechanism: { ...labelled.mechanism, grid: { ...labelled.mechanism.grid, window, choice: [...MINI_GAME_IDS] } } } : labelled;
    }),
    links: placed.links.filter(link => link.to !== 'puzzle-paddle-1-lamp'),
    reactions: [...(placed.reactions ?? []), cheer] }, 'puzzle-sliding-1-screen', true);
  // Audio v2: the machine sounds and the composed click on the objects the plan and the kit made.
  const sounding = { ...named, entities: named.entities.map(entity => {
    // One flight's motor for the three (each loop holds one of the 4 voices of « PC modeste »).
    if (entity.id === 'plan-stairs-cage-volee-2') return { ...entity, soundGain: 0.5, soundReach: 6, soundEvents: { start: 'son-tapis-depart', run: 'son-tapis-marche', stop: 'son-tapis-arret' } } as Entity;
    if (entity.id === 'bouton-rouge') return { ...entity, soundCues: { ...entity.soundCues, click: 'son-bouton-relais' } } as Entity;
    return entity;
  }) };
  // « Animer »: the alarm lamp of the red room (ambiances, docs/46 § 6.6).
  return roomSchema.parse(setAmbiance(sounding, 'plan-lamp-rouge-1', animationPresets.find(item => item.id === 'emergency')!, 'always'));
}
