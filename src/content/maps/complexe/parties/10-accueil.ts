// Complexe, the hall (ground floor): the capsule, the two manual doors, the furniture, the posters, the jingle and the three cameras (orientable, ball, dome).
import { board, piece, say } from '../../../demos/demo-kit';
import { HEIGHT, MANUAL_DOORS, WALL, on, type ComplexePart } from '../commun';
import type { Entity } from '../../../room';

/** The big posters of the hall (greg: five at most in the arrival room): where along which wall, share of its height. */
const BIG_POSTERS: readonly [number, 'north' | 'south' | 'west', number, string][] = [
  [2.2, 'south', 0.75, 'agir-z'], [6.4, 'south', 0.5, 'agir-recharger'], [1.6, 'west', 0.6, 'agir-energie'],
];
/** Radius of the signal cable. */
const r = 0.012;

export default {
  entities: ({ structure, add, put }) => {
    // The start capsule (CA-1, CA-3, CA-4): open only at the front, its exit towards the hall (east),
    // its back against the west wall as before it was made a third smaller.
    put('capsule', 'capsule-depart', 'Capsule de départ', [0.47, 4], { mechanism: { type: 'capsule', start: true, opening: 'facade' } }, 1);
    for (const { button, label, buttonZ } of MANUAL_DOORS) put('kit:wall-switch', button, label, [8.905, buttonZ], { position: [8.905, 0.35, buttonZ] }, 1);
    // Four chairs of one model round a low table (atelier Meshs: « Cet objet seul » or « Tous »).
    // (Clear of the way along the south wall to the duct, z 6,3.)
    for (const [n, x, z] of [[1, 4.2, 4.65], [2, 4.8, 4.65], [3, 3.65, 5.3], [4, 5.35, 5.3]] as const) put('kit:meeting-chair', `accueil-chaise-${n}`, 'Chaise', [x, z]);
    put('kit:coffee-table', 'accueil-table', 'Table basse', [4.5, 5.3]);
    // What is still to judge on the ground floor (docs/178), nearest first.
    add(board('panneau-accueil', 'À essayer', [
      'Pédale à l’ouest : le « Programme ».',
      '[3] humanoïde : les marches au sud.',
      '[E] bouton rouge : les particules.',
      'Pièce sombre : virage au boost [Maj].',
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
      mechanism: { type: 'security-camera', range: 6, halfAngle: 0.35, yaw: -0.3, pitch: 0.55, sweep: 0.7, period: 10, track: true, cone: false, tilt: 0.35, coneColor: 'amber' },
    });
    // The two other camera styles (CAMERAS-2): a ball camera high on the north wall, looking south
    // over the table, and a dome turning under the ceiling above the way to the doors.
    put('kit:ball-camera', 'accueil-camera-boule', 'Caméra boule de l’accueil', [2.6, 0.155], {
      position: [2.6, 2.3, 0.155],
      mechanism: { type: 'security-camera', range: 5, halfAngle: 0.35, yaw: 0.3, pitch: 0.6, sweep: 0.6, period: 9, track: true, cone: false, tilt: 0.35, coneColor: 'green' },
    });
    put('kit:ptz-dome', 'accueil-camera-dome', 'Dôme tournant de l’accueil', [6.6, 3.2], {
      position: [6.6, HEIGHT - 0.08, 3.2],
      mechanism: { type: 'security-camera', range: 5, halfAngle: 0.4, yaw: 0, pitch: 0.7, sweep: 1.4, period: 12, track: true, cone: false, coneColor: 'blue' },
    });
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
  },
  links: MANUAL_DOORS.map(({ door, button }) => ({ from: button, to: `plan-door-${door}` })),
  reactions: [
    { id: 'intro', label: 'Accueil', when: [{ on: 'level-starts' }], do: [say('Station technique. Sortez de la capsule et levez la tête.', 5)] },
    { id: 'bouton-rouge', label: 'Bouton de la salle rouge', group: 'Portes', once: true, when: [{ on: 'activated', entity: 'bouton-rouge' }], do: [say('La salle rouge s’ouvre.')] },
    { id: 'ambiance-accueil', label: 'Ambiance · Jingle d’accueil', group: 'Ambiances du Plan sonore', rerun: 'ignore',
      when: [{ on: 'level-starts' }], do: [{ do: 'pulse', entity: 'accueil-jingle', input: 'in' }] },
  ],
  routes: [
    // From the capsule to the two buttons.
    { id: 'ligne-depart', profile: 'floor-line', color: 'yellow', arrows: 'forward', points: [[1.6, 4], [6, 4], [8.2, 3.5]] },
    // The red signal cable: from the button up the wall to the head of the red door. It glows while the button is on.
    { id: 'cable-bouton', profile: 'cable', color: 'red', radius: r, sag: 0, signal: 'bouton-rouge', points: [on.east(0.5, 2.65, 9, r), on.east(2.35, 2.65, 9, r), on.east(2.35, 2.3, 9, r)] },
  ],
} satisfies ComplexePart;
