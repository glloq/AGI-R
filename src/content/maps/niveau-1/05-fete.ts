// Level 1, room 05: the ceremony, in the party room that has become a store: the scores thrown big on
// its end wall, the garlands still up, the shelves all round; cut off in the middle. Then a cupboard with one sheet
// of paper and the hatch to level 02 (docs/183). Who came quickly is congratulated for it.
import { piece, say, turnOff, turnOn } from '../../demos/demo-kit';
import { createFormPiece, withFormChange } from '../../forms';
import type { Entity } from '../../room';
import { writeNotes, type MusicNote } from '../../music-notes';
import type { Music } from '../../music';
import { box, call, first, painted, paper, platform, poster, REPLAY, set, sign, wait, when, zia, type NiveauPart, type Step } from './commun';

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
const CANNONS = [[1.5, 12.4], [6.5, 12.4], [1.5, 17.6], [6.5, 17.6]] as const;
/** One turn of the light show: two by two. */
const flash: Step[] = [turnOn('gyro-1'), turnOn('gyro-4'), turnOff('gyro-2'), turnOff('gyro-3'), wait(0.5), turnOff('gyro-1'), turnOff('gyro-4'), turnOn('gyro-2'), turnOn('gyro-3'), wait(0.5)];

/** A form of the library, painted. */
function form(id: string, label: string, shape: Parameters<typeof createFormPiece>[1], params: Record<string, number>, at: readonly [number, number, number], tint: string, extra: Partial<Entity> = {}): Entity {
  let made = createFormPiece({ entities: [] }, shape, at[0], at[2]);
  for (const [key, value] of Object.entries(params)) made = withFormChange(made, { param: [key, value] });
  return { ...made, id, label, position: [...at], color: tint, solid: false, surface: { material: 'plaster', tint }, ...extra } as Entity;
}
/** A balloon and its string, tied to the floor. */
const balloon = (rank: number, x: number, y: number, z: number, tint: string): Entity[] => [
  form(`ballon-${rank}`, 'Ballon (dégonflé depuis)', 'sphere', { r: 0.16 }, [x, y, z], tint),
  box(`ballon-ficelle-${rank}`, 'Ficelle', [x, (y - 0.16) / 2, z], [0.01, y - 0.16, 0.01], '#e6ebee', { solid: false }),
];

export default {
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
      piece(structure, 'speaker', 'fanfare', 'Sono de la cérémonie', [-3.8, 11.4], { position: [-3.8, 2.4, 11.4], soundReach: 16, mechanism: { type: 'speaker', message: '♪ Fanfare et applaudissements synthétiques ♪', tones: '', seconds: 4, music: fanfare() } }, 1),
    );
    put('kit:lectern', 'pupitre-fete', 'Pupitre des discours', [-1.6, 12.1], { position: [-1.6, 0.72, 12.1] }, 1);
    // ---- The show: beacons on the ceiling beams, confetti cannons.
    LIGHTS.forEach((id, k) => add({ ...piece(structure, 'kit:rotating-beacon', id, 'Gyrophare de fête', [CANNONS[k]![0], CANNONS[k]![1]], { position: [CANNONS[k]![0], 4.02, CANNONS[k]![1]], size: [0.3, 0.3, 0.3], color: ['#e0483e', '#3aa0e0', '#f0b429', '#58b05c'][k]! }), mechanism: { type: 'lamp' } } as Entity));
    CANNONS.forEach(([x, z], k) => add({ id: `canon-${k + 1}`, label: 'Canon à confettis', position: [x, 4.24, z], size: [0.4, 0.12, 0.4], color: '#22262a', solid: false,
      particles: [{ kind: 'confetti', at: [0, -0.5, 0], to: 'down', amount: 40, size: 0.05, speed: 0.6, life: 5, spread: 0.8, area: 1.4, when: 'signal', on: 'relais-fete' }] } as unknown as Entity));
    put('kit:strobe-siren', 'relais-fete', 'Flash de la cérémonie', [-3.8, 16.4], { position: [-3.84, 2.4, 16.4], mechanism: { type: 'lamp' } }, 1);
    // ---- What the room has become: shelves, pallets, machines nobody claimed, all along the walls.
    for (const [index, [x, z, turns, label]] of ([
      [8.9, 10.42, 0, 'Rayonnage · guirlandes, 1998 à 2011'], [6.9, 10.42, 0, 'Rayonnage · pièces détachées'], [4.9, 10.42, 0, 'Rayonnage · gobelets'],
      [5.3, 19.58, 2, 'Rayonnage · discours non lus'], [-1.6, 19.58, 2, 'Rayonnage · câbles emmêlés'],
    ] as const).entries()) put('kit:storage-rack', `rayon-fete-${index + 1}`, label, [x, z], {}, turns);
    for (const [index, [x, z, tag, tint]] of ([
      [3.1, 11, 'CONFETTIS', '#d8452e'], [7.4, 12.6, 'NAPPES', '#2f7fd0'], [3.9, 17.6, 'BOUGIES', '#3f9a4a'], [7.1, 17.7, 'FRAGILE', '#c9992e'],
    ] as const).entries()) {
      put('kit:pallet', `palette-fete-${index + 1}`, 'Palette', [x, z]);
      put('kit:stacked-boxes', `cartons-fete-${index + 1}`, `Cartons « ${tag.toLowerCase()} »`, [x, z], { position: [x, 0.6, z] });
      add(sign(`cartons-fete-nom-${index + 1}`, tag, [x, 0.42, z + (z < 15 ? 0.31 : -0.31)], z < 15 ? 'south' : 'north', [0.5, 0.14], { background: tint }));
    }
    put('kit:generator', 'groupe-fete', 'Groupe électrogène (fait aussi les lumières)', [9.35, 12.3], {}, 3);
    put('kit:compressor', 'compresseur-fete', 'Compresseur à ballons', [9.4, 17.6], {}, 3);
    put('kit:robot-arm', 'bras-fete', 'Bras robotisé (ancien serveur)', [9.3, 11.2], {}, 3);
    put('kit:hand-truck', 'diable-fete', 'Diable', [1.9, 10.5]);
    put('kit:barrel', 'fut-fete-1', 'Fût de punch industriel', [0.6, 10.5]);
    put('kit:barrel', 'fut-fete-2', 'Fût de punch industriel', [0, 10.6], { color: '#2f7fd0' });
    put('kit:cable-reel', 'touret-fete', 'Touret de câble', [-0.9, 10.5]);
    put('kit:vending-machine', 'distributeur-fete', 'Distributeur (cotillons épuisés)', [-3.5, 18.4], {}, 1);
    for (const [index, [x, z]] of ([[1.2, 12.2], [5.4, 13], [5.6, 16.9]] as const).entries()) put('kit:stacked-chairs', `chaises-${index + 1}`, 'Chaises des invités (pliées)', [x, z], {}, 3);
    put('kit:serving-counter', 'buffet', 'Buffet', [8.2, 19.3], {}, 2);
    put('kit:drink-dispenser', 'boisson', 'Distributeur d’huile tiède', [8.6, 19.2], { position: [8.6, 1.6, 19.2] }, 2);
    put('kit:plant', 'plante-fete-1', 'Plante de location', [-3.5, 10.6]);
    put('kit:cleaning-cart', 'chariot-menage', 'Chariot de ménage (déjà prêt)', [3.4, 19.6]);
    // ---- What is left of the parties: balloons, a mirror ball.
    for (const [index, [x, z, y, tint]] of ([
      [-3.3, 11.3, 1.9, '#d8452e'], [-3.05, 11.05, 2.15, '#f2b632'], [-3.4, 16.9, 2, '#2f7fd0'], [-3.15, 17.15, 1.75, '#3f9a4a'],
      [2.2, 12.9, 1.7, '#d85fa0'], [6.3, 12.6, 1.95, '#f2b632'], [4.9, 17.6, 1.8, '#d8452e'], [8.6, 14.1, 1.7, '#2f7fd0'], [8.7, 16, 1.9, '#d85fa0'],
    ] as const).entries()) add(...balloon(index + 1, x, y, z, tint));
    add(form('boule-facettes', 'Boule à facettes', 'sphere', { r: 0.24 }, [4.6, 3.75, 15], '#dfe8ee', { surface: { material: 'brushed-metal', tint: '#dfe8ee' } }),
      box('boule-tige', 'Tige de la boule', [4.6, 4.2, 15], [0.02, 0.4, 0.02], '#5d666e', { solid: false }));
    add(
      sign('salle-nom', 'SALLE DES FÊTES', [6.9, 2.75, 10.085], 'south', [3, 0.4], { background: '#a8433f', color: '#ffe9a8' }),
      sign('salle-nouveau-nom', 'STOCKAGE B · NE PLUS FÊTER', [7, 2.42, 10.09], 'south', [2.6, 0.22], { background: '#d9d2bf', color: '#1d2730' }),
      sign('budget', 'Cérémonie financée par\nvotre première année de salaire', [1.9, 1.35, 10.085], 'south', [2, 0.2], { background: '#e6ebee', color: '#22313c' }),
      poster('affiche-performances', 'agir-performances', [1.9, 2.1, 10.085], 'south', [0.9, 0.9]),
      poster('affiche-pause', 'agir-pause', [3.4, 1.9, 19.915], 'north', [0.9, 0.9]),
      box('tapis-rouge', 'Tapis rouge (loué)', [4.6, 0.004, 15], [10.2, 0.008, 1.1], '#a3222c', { solid: false }),
      painted('sol-applaudir', 'APPLAUDISSEZ ICI', [4.6, 13.9], [2.2, 0.3], '#7a5a34'),
      // ---- The cupboard: the only useful room, and the smallest.
      sign('cagibi-nom', 'CAGIBI', [1.5, 2.3, 19.915], 'north', [0.7, 0.18], { background: '#8d979c' }),
      // What the player must send to be let through: the form of Big Z is outside the game.
      sign('bigz-consigne', 'À ÉCRIRE DANS LE FORMULAIRE DE BIG Z', [2.08, 1.18, 22.315], 'north', [1.6, 0.16], { background: '#1d2730' }),
      sign('bigz-mot', 'NIVEAU SUIVANT', [2.08, 0.82, 22.315], 'north', [1.6, 0.46], { background: '#f2b632', color: '#1d2730' }),
      paper('fiche', 'ENTRETIEN · ÉTAPE 2', ['Candidat : stagiaire R-01', 'Étape 1 : validée', '', 'Pour valider l’étape 2,', 'envoyer à Big Z :', '« niveau suivant »'], [0.86, 0.82, 22.315], 'north', [0.72, 0.9], { clue: true }),
      { id: 'lumiere-cagibi', label: 'Ampoule du cagibi', position: [1.5, 2.2, 21.3], size: [0.08, 0.08, 0.08], color: '#ffe2a8', solid: false,
        mechanism: { type: 'light', kind: 'point', style: 'bulb', intensity: 2, range: 3, angle: 0.6, yaw: 0, pitch: -1.5, on: true, shadows: false } } as unknown as Entity,
    );
    put('exit', 'sortie', 'Trappe vers le niveau 02', [1.5, 21.95], { model: 'exit-hatch', mechanism: { type: 'exit', locked: true } });
    add(sign('niveau-2', 'NIVEAU 02 ↓', [1.5, 1.72, 22.315], 'north', [0.9, 0.2]));
    // ---- The cupboard: what a ceremony leaves behind.
    put('kit:mop-bucket', 'seau', 'Seau et serpillière', [0.35, 21.9]);
    put('kit:stacked-boxes', 'confettis-reserve', 'Confettis biodégradables (périmés)', [2.55, 20.6]);
    put('kit:shelf', 'etagere-cagibi', 'Étagère', [0.35, 21], { size: [0.4, 1.8, 0.7] }, 1);
  },
  reactions: [
    { id: 'fete-debut', label: 'La cérémonie commence', group: '05 Fin', once: true, when: [{ on: 'turns-on', entity: 'zone-fete' }],
      do: [set('fete-en-cours', true), turnOn('relais-fete'), turnOn('fanfare'), { do: 'scores' }, call('fete-lumieres'),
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
    { id: 'sortie-ouverte', label: 'Bloc : le cagibi et la trappe s’ouvrent', group: '05 Fin', once: true, when: [], do: [set('niveau-valide', true), turnOn('plan-door-porte-cagibi'), turnOn('sortie'), { do: 'sound', cue: 'unlock' }] },
    { id: 'fete-lumieres', label: 'Bloc : jeux de lumière', group: '05 Fin', when: [], rerun: 'ignore',
      do: [{ do: 'repeat', times: 60, until: { mode: 'all', terms: [{ memory: 'fete-en-cours', is: false }] }, steps: flash }, ...LIGHTS.map(id => turnOff(id))] },
    { id: 'fete-fin', label: 'Bloc : la cérémonie s’arrête net', group: '05 Fin', when: [],
      do: [set('fete-en-cours', false), turnOff('relais-fete'), turnOff('fanfare'), { do: 'sound', cue: 'shutter' }, wait(2.5),
zia('Voilà. La salle est réservée à partir de maintenant.', 'neutral'), wait(4),
        zia('Le niveau 02 passe par le cagibi. Votre contrat y est rangé, avec les autres choses importantes.', 'neutral'), call('sortie-ouverte')] },
    { id: 'cagibi-lu', label: 'La fiche du cagibi', group: '05 Fin', once: true, when: [{ on: 'turns-on', entity: 'zone-cagibi' }],
      do: [wait(1.5), zia('Votre contrat est au mur. Vous êtes embauché, à titre provisoire. Le provisoire est notre contrat le plus long.', 'happy'), wait(5),
        zia('Pour valider l’étape 2 de l’entretien, écrivez « niveau suivant » dans le formulaire de Big Z. En toutes lettres. Big Z n’aime pas deviner.', 'neutral'),
        say('À envoyer à Big Z, dans son formulaire : « niveau suivant »', 14)] },
  ],
  routes: [
    // The garlands of the last party, from wall to wall.
    ...(['red', 'yellow', 'blue', 'red'] as const).map((color, k) => ({ id: `guirlande-${k + 1}`, profile: 'cable', color, radius: 0.025, sag: 0.35, points: [[-2 + k * 3.2, 4, 10.09, 1], [-1 + k * 3, 4, 19.9, 1]] })),
    { id: 'ligne-cagibi', profile: 'floor-line', color: 'white', width: 0.05, style: 'dashed', arrows: 'forward', points: [[1.5, 16.4], [1.5, 19.5]] },
  ],
} satisfies NiveauPart;
