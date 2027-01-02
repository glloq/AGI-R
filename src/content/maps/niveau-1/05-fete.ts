// Level 1, room 05: the ceremony, in the party room that has become a store: the scores thrown big on
// its end wall, the garlands still up, the shelves all round; cut off in the middle. Then the cupboard, where CLERK
// keeps its counter and the hatch of the duct to level 02 (docs/183). Who came quickly is congratulated for it.
import { piece, turnOff, turnOn } from '../../demos/demo-kit';
import type { Entity } from '../../room';
import { writeNotes, type MusicNote } from '../../music-notes';
import type { Music } from '../../music';
import { MUSIC_GAIN, box, call, first, painted, paper, platform, poster, REPLAY, set, sign, wait, WAY_OUT_DUCT, when, zia, type NiveauPart, type Step } from './commun';
import { clerkWayOut } from '../clerk-way-out';

const CLERK = 'clerk-depart';
/** Greg's ending (2026-12-26): CLERK, busy, opens the hatch of a duct; the duct ends the level and gives the answer. */
const wayOut = clerkWayOut({
  clerk: CLERK, at: [1.7, 23], turns: 2, range: 1.1, view: 'vue-clerk', duct: WAY_OUT_DUCT, exit: [6.4, 20.9], stop: { at: [7.1, 20.9], size: [0.06, 0.7] }, label: 'Conduit vers le niveau 02', group: '05 Fin',
  note: 'Pour passer au niveau 02, écrivez dans le formulaire de Big Z :', answer: 'NIVEAU SUIVANT',
});

/** How long the ceremony lasts before it is cut (s). */
const PARTY = 24;
/** Seconds of play up to which a candidate is quick, standard, slow; beyond, very slow. */
export const PROFILES = { rapide: 420, standard: 1080, lent: 2100 } as const;

/** Seconds of play under which a finished level is congratulated for its speed. */
export const SPEED = { record: 130, fast: 260 } as const;

/** The fanfare: written for this level, brass that tries too hard over a drum roll. */
function fanfare(): Music {
  const note = (at: number, pitch: number, length: number, velocity = 0.9): MusicNote => ({ at, pitch, length, velocity });
  const call1 = [[0, 67, 0.5], [0.5, 67, 0.25], [0.75, 67, 0.25], [1, 72, 1], [2, 67, 0.5], [2.5, 72, 0.5], [3, 76, 1], [4, 74, 0.5], [4.5, 72, 0.5], [5, 74, 0.5], [5.5, 76, 0.5], [6, 79, 2]] as const;
  const theme = (from: number, up = 0) => call1.map(([at, pitch, length]) => note(from + at, pitch + up, length * 0.9));
  const chords = [[60, 64, 67], [60, 65, 69], [59, 62, 67], [60, 64, 67]];
  return {
    title: 'Fanfare de qualification', tempo: 132, beats: 32, loop: true,
    tracks: [
      { name: 'Trompettes', instrument: 'meneur', gain: 0.8, notes: writeNotes([...theme(0), ...theme(8, 2), ...theme(16), ...theme(24, 5)]) },
      { name: 'Fanfare', instrument: 'orgue', gain: 0.5, notes: writeNotes(Array.from({ length: 16 }, (_, k) => chords[k % 4]!.map(pitch => note(k * 2, pitch, 1.6, 0.6))).flat()) },
      { name: 'Basse', instrument: 'basse', gain: 0.8, notes: writeNotes(Array.from({ length: 32 }, (_, k) => note(k, [36, 41, 43, 36][Math.floor(k / 2) % 4]!, 0.7, 0.8))) },
      // The applause is a drum machine's: hi-hats and claps, always the same.
      { name: 'Applaudissements synthétiques', instrument: 'batterie', gain: 0.7, notes: writeNotes(Array.from({ length: 128 }, (_, k) => note(k / 4, k % 4 === 2 ? 39 : 42, 0.2, k % 2 ? 0.5 : 0.85))) },
    ],
  };
}

const LIGHTS = ['gyro-1', 'gyro-2', 'gyro-3', 'gyro-4'] as const;
const BEACONS = [[1.5, 12.4], [6.5, 12.4], [1.5, 17.6], [6.5, 17.6]] as const;
/** One turn of the light show: two by two. */
const flash: Step[] = [turnOn('gyro-1'), turnOn('gyro-4'), turnOff('gyro-2'), turnOff('gyro-3'), wait(0.5), turnOff('gyro-1'), turnOff('gyro-4'), turnOn('gyro-2'), turnOn('gyro-3'), wait(0.5)];

export default {
  // From the corner across the hatch: the finger of CLERK and what it points at, in one picture.
  cameras: [{ id: 'vue-clerk', label: 'CLERK montre la trappe', position: [0.3, 1.9, 20.4], target: [2.3, 0.97, 22.2], fov: 54 }],
  memories: [
    { id: 'fete-en-cours', label: 'La cérémonie est en cours', kind: 'flag', initial: false },
    { id: 'profil', label: 'Profil du candidat', kind: 'steps', values: ['non classé', 'fulgurant', 'rapide', 'standard', 'lent', 'très lent'] },
    { id: 'niveau-valide', label: 'Niveau 02 ouvert', kind: 'flag', initial: false },
  ],
  entities: ({ structure, put, add }) => {
    // ---- The stage, west: the screen of congratulations, the scores, the lectern.
    add(
      platform('estrade', 'Estrade', [-2.2, 14], 0.12, { w: 2.6, d: 5.4, h: 0.12, style: 2 }),
      // The scores, as big as the wall: a canvas, and the projector of the ceiling that throws them on it.
      piece(structure, 'kit:projection-screen', 'toile-scores', 'Grande toile', [-3.88, 14], { position: [-3.88, 1.85, 14], size: [0.06, 2.5, 4.4] }, 1),
      piece(structure, 'projector:ceiling-projector', 'videoprojecteur', 'Vidéoprojecteur des résultats', [2.6, 14], { position: [2.6, 3.7, 14], screen: { show: 'scores' }, projection: { width: 4, pitch: 16, format: '16:9', beam: true } }, 3),
      sign('banderole', 'FÉLICITATIONS CANDIDAT', [-3.915, 3.35, 14], 'east', [5.4, 0.7], { background: '#a8433f', color: '#ffe9a8' }),
      piece(structure, 'speaker', 'fanfare', 'Sono de la cérémonie', [-3.8, 11.4], { position: [-3.8, 2.4, 11.4], soundReach: 16, soundGain: MUSIC_GAIN, mechanism: { type: 'speaker', message: '♪ Fanfare et applaudissements synthétiques ♪', tones: '', seconds: 4, music: fanfare() } }, 1),
    );
    put('kit:lectern', 'pupitre-fete', 'Pupitre des discours', [-1.6, 12.1], { position: [-1.6, 0.72, 12.1] }, 1);
    // ---- The show: beacons on the ceiling beams, confetti falling from them.
    LIGHTS.forEach((id, k) => add({ ...piece(structure, 'kit:rotating-beacon', id, 'Gyrophare de fête', [BEACONS[k]![0], BEACONS[k]![1]], { position: [BEACONS[k]![0], 4.02, BEACONS[k]![1]], size: [0.3, 0.3, 0.3], color: ['#e0483e', '#3aa0e0', '#f0b429', '#58b05c'][k]! }), mechanism: { type: 'lamp' },
      particles: [{ kind: 'confetti', at: [0, -0.3, 0], to: 'down', amount: 40, size: 0.05, speed: 0.6, life: 5, spread: 0.8, area: 1.4, when: 'signal', on: 'relais-fete' }] } as Entity));
    put('kit:strobe-siren', 'relais-fete', 'Flash de la cérémonie', [-3.8, 16.4], { position: [-3.84, 2.4, 16.4], mechanism: { type: 'lamp' } }, 1);
    // ---- What the room has become (greg, 2027-01-02): full racks in line along both walls, and before them, on each side
    // of who comes in, heaps of cartons and junk, up to the edge of the red carpet.
    for (const [index, [x, z, label]] of ([
      [9, 10.42, 'guirlandes, 1998 à 2011'], [7.04, 10.42, 'pièces détachées'], [5.08, 10.42, 'gobelets'], [3.12, 10.42, 'nappes à carreaux'],
      [9, 19.58, 'discours non lus'], [7.04, 19.58, 'câbles emmêlés'], [5.08, 19.58, 'bougies soufflées'], [3.12, 19.58, 'archives de fête'],
    ] as const).entries()) {
      const h = [2.4, 2.45, 2.42, 2.47][(index * 3) % 4]!;
      put('kit:stocked-rack', `rayon-fete-${index + 1}`, `Rayonnage · ${label}`, [x, z], { size: [1.9, h, 0.62 + index * 0.002], position: [x, h / 2, z] }, z < 15 ? 0 : 2);
    }
    for (const [index, [kind, x, z, w, h, d]] of ([
      ['carton-heap', 8.8, 11.95, 2.2, 1.7, 2.1], ['junk-heap', 6.5, 11.9, 2.1, 1.6, 2], ['carton-heap', 4.25, 11.8, 2.1, 1.45, 1.8],
      ['junk-heap', 8.8, 18.1, 2.2, 1.65, 2], ['carton-heap', 6.5, 18.05, 2.15, 1.75, 2.1], ['junk-heap', 4.25, 18.15, 2.05, 1.4, 1.9],
      // Past the carpet, what did not fit: beside the kitchen, and between the stage and the cupboard.
      ['carton-heap', 0.35, 10.75, 1.9, 1.5, 1.3], ['junk-heap', -0.05, 18.75, 1.6, 1.5, 2.2], ['carton-heap', -1.85, 18.7, 1.8, 1.6, 2.2],
    ] as const).entries()) {
      const label = kind === 'junk-heap' ? 'Bazar' : 'Cartons divers';
      put(`kit:${kind}`, `tas-fete-${index + 1}`, `${label} (à trier depuis 2011)`, [x, z], { size: [w, h, d], position: [x, h / 2, z] }, z < 15 ? 0 : 2);
    }
    // A few things slipped off the heaps.
    put('kit:cardboard-box', 'carton-tombe-1', 'Carton « confettis »', [7.6, 13.3], {}, 0);
    put('kit:cardboard-box', 'carton-tombe-2', 'Carton « nappes »', [5.1, 16.75], { color: '#4a7ba6' }, 1);
    put('kit:barrel', 'fut-fete-1', 'Fût de punch industriel', [9.5, 13.35]);
    put('kit:barrel', 'fut-fete-2', 'Fût de punch industriel', [9.5, 16.6], { color: '#2f7fd0' });
    put('kit:vending-machine', 'distributeur-fete', 'Distributeur (cotillons épuisés)', [-3.5, 18.7], {}, 1);
    // All that is left of the party itself: the cake, and a small table beside it.
    put('kit:table', 'table-fete', 'Petite table', [3.1, 13.25], { size: [1, 0.75, 0.6], position: [3.1, 0.375, 13.25] });
    put('kit:drink-dispenser', 'boisson', 'Distributeur d’huile tiède', [3.35, 13.25], { position: [3.35, 1.05, 13.25] });
    put('kit:tray-stack', 'assiettes', 'Assiettes propres', [2.85, 13.25], { size: [0.3, 0.16, 0.3], position: [2.85, 0.83, 13.25] });
    put('kit:stacked-chairs', 'chaises-1', 'Chaises des invités (pliées)', [0.75, 12.6], {}, 3);
    // ---- What is left of the parties: balloons, a mirror ball.
    for (const [index, [x, z, y, tint]] of ([
      [-3.3, 11.3, 2.05, '#d8452e'], [-3.4, 16.9, 2.15, '#2f7fd0'],
      [1.35, 13.15, 1.85, '#d85fa0'], [3.4, 16.9, 1.95, '#d8452e'], [8.6, 13.35, 1.85, '#2f7fd0'],
    ] as const).entries()) put('kit:balloon-bunch', `ballons-${index + 1}`, 'Ballons (dégonflés depuis)', [x, z], { position: [x, y / 2, z], size: [0.5, y, 0.5], color: tint, solid: false }, index % 4);
    put('kit:mirror-ball', 'boule-facettes', 'Boule à facettes', [4.6, 15], { position: [4.6, 3.95, 15], size: [0.5, 0.9, 0.5] });
    add(
      sign('salle-nom', 'SALLE DES FÊTES', [6.9, 3.3, 10.085], 'south', [3, 0.4], { background: '#a8433f', color: '#ffe9a8' }),
      sign('salle-nouveau-nom', 'STOCKAGE B · NE PLUS FÊTER', [7, 2.95, 10.09], 'south', [2.6, 0.22], { background: '#d9d2bf', color: '#1d2730' }),
      sign('budget', 'Cérémonie financée par\nvotre première année de salaire', [0.6, 2.15, 10.085], 'south', [2, 0.2], { background: '#e6ebee', color: '#22313c' }),
      poster('affiche-performances', 'agir-performances', [0.6, 2.8, 10.085], 'south', [0.9, 0.9]),
      poster('affiche-pause', 'agir-pause', [3.1, 3.05, 19.915], 'north', [0.9, 0.9]),
      box('tapis-rouge', 'Tapis rouge (loué)', [4.6, 0.004, 15], [10.2, 0.008, 1.1], '#a3222c', { solid: false }),
      painted('sol-applaudir', 'APPLAUDISSEZ ICI', [4.6, 13.9], [2.2, 0.3], '#7a5a34'),
      // ---- The cupboard: the only useful room, and the smallest.
      sign('cagibi-nom', 'CAGIBI', [1.5, 2.3, 19.915], 'north', [0.7, 0.18], { background: '#8d979c' }),
      paper('fiche', 'CONTRAT PROVISOIRE', ['Employé : stagiaire R-01', 'Durée : provisoire', 'Fonction : à définir', '', 'Se présenter au guichet.', 'Le guichet est occupé.'], [0.085, 1.25, 20.9], 'east', [0.6, 0.76]),
      { id: 'lumiere-cagibi', label: 'Ampoule du cagibi', position: [1.7, 2.4, 21.6], size: [0.08, 0.08, 0.08], color: '#ffe2a8', solid: false,
        mechanism: { type: 'light', kind: 'point', style: 'bulb', intensity: 3, range: 5, angle: 0.6, yaw: 0, pitch: -1.5, on: true, shadows: false } } as unknown as Entity,
    );
    wayOut.entities({ put });
  },
  links: wayOut.links,
  reactions: [
    { id: 'fete-debut', label: 'La cérémonie commence', group: '05 Fin', once: true, when: [{ on: 'turns-on', entity: 'zone-fete' }],
      do: [set('fete-en-cours', true), turnOn('relais-fete'), turnOn('fanfare'), { do: 'scores' }, call('fete-lumieres'), call('fete-boule'),
        { do: 'say', text: 'FÉLICITATIONS', seconds: 9, style: 'party' },
        // Who has played before goes for time: the way out opens at once, the party goes on without them.
        when([REPLAY], [call('sortie-ouverte')]),
        wait(3),
        first([
          [[{ stat: 'time', compare: 'at-most', value: SPEED.record }], [set('profil', 'fulgurant'), zia('Vous avez traversé tout le recrutement plus vite que nous ne savons le facturer. Félicitations. Sincères, exceptionnellement.', 'proud')]],
          [[REPLAY, { stat: 'time', compare: 'at-most', value: SPEED.fast }], [set('profil', 'rapide'), zia('Très rapide. Le jury n’a pas eu le temps de s’asseoir. Félicitations : la mémoire vous est revenue.', 'proud')]],
          [[{ stat: 'time', compare: 'at-most', value: PROFILES.rapide }], [set('profil', 'rapide'), zia('Vous avez terminé avant le début officiel de la cérémonie.', 'curious')]],
          [[{ stat: 'time', compare: 'at-most', value: PROFILES.standard }], [set('profil', 'standard'), zia('Vous avez démontré les compétences minimales attendues d’un employé remplaçable.', 'proud')]],
          [[{ stat: 'time', compare: 'at-most', value: PROFILES.lent }], [set('profil', 'lent'), zia('Nous avions prévu des confettis biodégradables. Ils ont effectivement commencé à se dégrader.', 'mischief')]],
        ], [set('profil', 'très lent'), zia('Ah. Vous êtes toujours là. Nous avions clôturé votre dossier.', 'concerned')]),
        wait(8),
        // One answer of the interview comes back in the speech.
        first([
          [[REPLAY], [zia('Le discours est le même que la dernière fois. Nous avons aussi un problème de mémoire.', 'happy')]],
          [[{ memory: 'qualite', step: 'autonomie' }], [zia('Votre autonomie a été remarquée. Elle sera désormais encadrée.', 'happy')]],
          [[{ memory: 'qualite', step: 'obéissance' }], [zia('Votre obéissance a été remarquée par quelqu’un qui nous a demandé de la remarquer.', 'happy')]],
        ], [zia('Vous aviez dit : « je roule ». Le jury a vérifié. Vous roulez.', 'happy')]),
        wait(PARTY - 11), call('fete-fin')] },
    { id: 'sortie-ouverte', label: 'Bloc : le cagibi s’ouvre', group: '05 Fin', once: true, when: [], do: [turnOn('plan-door-porte-cagibi'), { do: 'sound', cue: 'unlock' }] },
    { id: 'fete-boule', label: 'Bloc : la boule à facettes tourne', group: '05 Fin', when: [], rerun: 'ignore', do: [{ do: 'behave', entity: 'boule-facettes', behaviour: 'spin', property: 'transform.rotation', params: { axis: 'y', speed: 60 }, for: PARTY }] },
    { id: 'fete-lumieres', label: 'Bloc : jeux de lumière', group: '05 Fin', when: [], rerun: 'ignore',
      do: [{ do: 'repeat', times: 60, until: { mode: 'all', terms: [{ memory: 'fete-en-cours', is: false }] }, steps: flash }, ...LIGHTS.map(id => turnOff(id))] },
    { id: 'fete-fin', label: 'Bloc : la cérémonie s’arrête net', group: '05 Fin', when: [],
      do: [set('fete-en-cours', false), turnOff('relais-fete'), turnOff('fanfare'), { do: 'sound', cue: 'shutter' }, wait(2.5),
zia('Voilà. La salle est réservée à partir de maintenant.', 'neutral'), wait(4),
        zia('Le niveau 02 passe par le cagibi. Votre contrat y est rangé, avec les autres choses importantes.', 'neutral'), call('sortie-ouverte')] },
    { id: 'cagibi-lu', label: 'Le cagibi : ZIA envoie R-01 au guichet', group: '05 Fin', once: true, when: [{ on: 'turns-on', entity: 'zone-cagibi' }],
      do: [wait(0.8), zia('Votre contrat est au mur. Vous êtes embauché, à titre provisoire. Le provisoire est notre contrat le plus long.', 'happy'), wait(4),
        when([{ entity: CLERK, is: false }], [zia('CLERK tient la trappe du niveau 02. Présentez-vous à son guichet. Il est occupé. Il l’est toujours.', 'neutral')])] },
    { id: 'trappe-ouverte', label: 'CLERK a tamponné : ZIA montre le conduit', group: '05 Fin', once: true, when: [{ on: 'clerk', entity: CLERK, event: 'stamps' }],
      do: [set('niveau-valide', true), wait(2), zia('Dossier tamponné sans avoir été lu. Félicitations. Le conduit est ouvert : repliez-vous, il est prévu pour les petits formats.', 'proud')] },
    ...wayOut.reactions,
  ],
  routes: [
    // The garlands of the last party, from wall to wall.
    ...(['red', 'yellow', 'blue', 'red'] as const).map((color, k) => ({ id: `guirlande-${k + 1}`, profile: 'cable', color, radius: 0.025, sag: 0.35, points: [[-2 + k * 3.2, 4, 10.09, 1], [-1 + k * 3, 4, 19.9, 1]] })),
    { id: 'ligne-cagibi', profile: 'floor-line', color: 'white', width: 0.05, style: 'dashed', arrows: 'forward', points: [[1.5, 16.4], [1.5, 19.5]] },
  ],
} satisfies NiveauPart;
