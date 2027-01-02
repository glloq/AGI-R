// Level 1, room 04: test 3, what R-01 has seen (docs/183; greg, 2026-12-24). Rouge, here for the first
// time, has R-01 stand on a round that turns it to the screen and goes up under red spotlights, and asks one question on the phone; its answer hangs in the waiting room since the first minute,
// and nothing said it would count. R-01 types it. Wrong: Rouge picks on its memory, the door stays
// shut for a while, then ZIA gives the climb back; the poster is only a new start of the level away.
import { piece, turnOff, turnOn } from '../../demos/demo-kit';
import type { Entity } from '../../room';
import type { Music } from '../../music';
import { writeNotes, type MusicNote } from '../../music-notes';
import type { Dialogue } from '../../dialogues';
import { add as count, MUSIC_GAIN, call, first, flat, platform, poster, REPLAY, set, sign, wait, when, zia, zone, type NiveauPart, type Step } from './commun';
import { form } from './surfaces';

/** How long the room stays shut after the last wrong answer (s): the first time, and for who has played before. */
export const SHUT = 165;
export const SHUT_AGAIN = 30;
/** Without an answer for so long (s), ZIA takes the exchange with Rouge as over, and says what comes next. */
export const QUIET = 25;
/** How long the stand takes to go up or down (s). */
const LIFT = 1.6;

type Typed = Extract<Dialogue['nodes'][number], { kind: 'typed' }>;
/** What R-01 may write: the right answer (with the usual slips of the keyboard), and the wrong ones Rouge has words for. */
const ANSWERS: Typed['outs'] = [
  { label: 'La plante verte', words: ['plante', 'plantes', 'plant', 'plente', 'palnte', 'plnate', 'plane', 'vegetal', 'ficus'], next: 'juste', send: 'reponse-juste' },
  { label: 'ZIA', words: ['zia', 'ia'], next: 'faux-zia', send: 'reponse-fausse' },
  { label: 'R-01', words: ['moi', 'r01', 'r-01', 'robot', 'stagiaire'], next: 'faux-moi', send: 'reponse-fausse' },
  { label: 'Rouge', words: ['rouge', 'vous', 'toi', 'chef', 'direction', 'big z'], next: 'faux-chef', send: 'reponse-fausse' },
  { label: 'Je ne sais pas', words: ['sais pas', 'aucune idee', 'personne', 'jsp', 'oublie', 'aucun'], next: 'faux-rien', send: 'reponse-fausse' },
];
const FIRST = { next: 'faux-1', send: 'reponse-fausse' };
/** Asked again: another reproach each time, the last one stays. */
const AGAIN = { next: 'faux-2', also: ['faux-3', 'faux-4', 'faux-5'], vary: 'order' as const, send: 'reponse-fausse' };
const wrong = (id: string, text: string, mood: 'angry' | 'mischief' | 'concerned' = 'angry') => ({ kind: 'say', id, channel: 'phone', mood, text, next: 'souffle' }) as const;

/** Where R-01 stands: the middle of the stand (x, z), its height when R-01 comes, and how far it goes up with R-01. */
export const STAND = { at: [15, 15.2], top: 0.05, rise: 0.5 } as const;
/** How long it takes to turn R-01 to the screen of Rouge (s). */
const TURN = 2.2;
/** The table of the jury, under the screen: where its three seats are. */
const JURY = [13.4, 15, 16.6] as const;
/** The spotlights: [x, z] under the ceiling, all turned to the stand; they light up one after the other. */
const SPOTS = [[15, 13.3], [12.9, 16.6], [17.1, 16.6]] as const;

/** How many times Rouge came back to the question: by itself, or after a wrong answer. The tension follows. */
const RELANCES = 'relances-rouge';

/**
 * Under the question: a heart, then at each reminder of Rouge a clock, two strings a semitone apart, a broken
 * piano (greg, 2027-01-01). Written for this level; low, each entrance heard all the same.
 */
function tension(): Music {
  const note = (at: number, pitch: number, length: number, velocity = 0.8): MusicNote => ({ at, pitch, length, velocity });
  const every = (count: number, step: number, make: (at: number) => MusicNote) => Array.from({ length: count }, (_, k) => make(k * step));
  return {
    title: 'Le silence est enregistré', tempo: 96, beats: 32, loop: true, echo: 0.4, follow: RELANCES,
    tracks: [
      { name: 'Cœur', instrument: 'batterie', gain: 0.9, notes: writeNotes(Array.from({ length: 16 }, (_, k) => [note(k * 2, 36, 0.2, 0.9), note(k * 2 + 0.4, 36, 0.2, 0.55)]).flat()) },
      { name: 'Horloge', instrument: 'triangle', gain: 0.5, from: 1, notes: writeNotes(every(64, 0.5, at => note(at, at % 1 ? 84 : 91, 0.1, 0.5))) },
      { name: 'Cordes serrées', instrument: 'cordes', gain: 0.6, from: 2, notes: writeNotes([[0, 52], [0, 53], [8, 53], [8, 54], [16, 54], [16, 55], [24, 51], [24, 52]].map(([at, pitch]) => note(at!, pitch!, 7.8, 0.6))) },
      { name: 'Piano préparé', instrument: 'piano-prepare', gain: 0.9, from: 3, notes: writeNotes(every(9, 3.5, at => note(at, [64, 65, 70, 63][Math.round(at / 3.5) % 4]!, 0.4, 0.7))) },
    ],
  };
}

/** A light-red spotlight hung from the ceiling, turned to the stand; off until R-01 stands there. */
function spotlight(rank: number, x: number, z: number): Entity[] {
  const [dx, dz] = [STAND.at[0] - x, STAND.at[1] - z];
  return [
    { id: `projecteur-${rank}`, label: `Projecteur rouge ${rank}`, position: [x, 3.3, z], size: [0.2, 0.2, 0.3], color: '#ff8478', solid: false, model: 'lamp-spot',
      mechanism: { type: 'light', kind: 'spot', style: 'spot', intensity: 9, range: 5.2, angle: 0.42, yaw: Math.atan2(dx, -dz), pitch: -Math.atan2(3.3 - STAND.top - STAND.rise, Math.hypot(dx, dz)), on: false, shadows: false } } as unknown as Entity,
  ];
}

/** While nobody has answered: the pressure goes up, a spotlight blinks. */
const PRESSURE: readonly (readonly [seconds: number, text: string])[] = [
  [15, 'Dix secondes. Le candidat précédent en avait mis quatre. Il a été remplacé par sa réponse.'],
  [16, 'Le silence est une réponse. C’est la mauvaise.'],
  [18, 'J’entends vos ventilateurs. Le jury aussi. Le jury prend des notes.'],
  [25, 'Je n’attends pas. Je facture.'],
];
const unanswered = [{ memory: 'question-posee', is: true }, { memory: 'question-repondue', is: false }] as const;
const pressure: Step[] = PRESSURE.flatMap(([seconds, text]) => [wait(seconds), when(unanswered, [
  turnOff('projecteur-1'), { do: 'sound', cue: 'thud' }, wait(0.25), turnOn('projecteur-1'), count(RELANCES), zia(text, 'angry', { who: 'noir' })])]);

export default {
  // Behind R-01, low enough to look up at Rouge over the empty desk.
  cameras: [{ id: 'vue-rouge', label: 'R-01 face à l’écran de Rouge', position: [15, 1.75, 17.75], target: [15, 1.5, 12.2], fov: 52 }],
  memories: [
    { id: RELANCES, label: 'Test 3 : relances de Rouge (la musique les suit)', kind: 'counter', min: 0, max: 3, initial: 0 },
    { id: 'reponse-fausse', label: 'Test 3 : une mauvaise réponse donnée', kind: 'flag', initial: false },
    { id: 'convocation', label: 'Test 3 : Rouge attend R-01 sur l’estrade', kind: 'flag', initial: false },
    { id: 'question-posee', label: 'Test 3 : la question est posée', kind: 'flag', initial: false },
    { id: 'question-repondue', label: 'Test 3 : une première réponse est donnée', kind: 'flag', initial: false },
    { id: 'delai-dit', label: 'Test 3 : ZIA a annoncé le délai', kind: 'flag', initial: false },
    { id: 'delai-ecoule', label: 'Test 3 : le délai est passé', kind: 'flag', initial: false },
    { id: 'question-reussie', label: 'Test 3 réussi', kind: 'flag', initial: false },
  ],
  entities: ({ structure, put, add }) => {
    // ---- The table of a jury that never came, empty under the screen of Rouge, high on the wall (greg, 2026-12-26).
    put('kit:office-safe', 'coffre-direction', 'Coffre (contient la clé du coffre)', [17.4, 12.45]);
    put('kit:binder-shelf', 'classeurs-direction', 'Licenciements, A à M', [12.4, 12.3]);
    put('kit:trophy-cabinet', 'vitrine-direction', 'Vitrine : meilleures économies', [18.9, 12.35]);
    add(
      piece(structure, 'zia:video-conference-screen', 'ecran-rouge', 'Écran de la direction', [15, 12.14], { position: [15, 2.2, 12.14], size: [2.1, 1.27, 0.12], zia: { tint: 'green', gaze: true, react: true, who: 'noir' } }),
      sign('test-3', 'TEST 3 · OBSERVATION', [15, 3.32, 12.085], 'south', [2.6, 0.26], { background: '#7a2420' }),
      zone('zone-direction', 'Zone · entrée du test 3', [18.6, 0.5, 15], [2.2, 1, 5.4]),
      zone('zone-estrade', 'Zone · sur l’estrade', [STAND.at[0], 0.4, STAND.at[1]], [0.7, 0.7, 0.7]),
      // ---- The stand: level with the floor or nearly, R-01 drives on it; it turns R-01 to Rouge, then goes up, lit (greg, 2026-12-26).
      platform('estrade-direction', 'Estrade du candidat', STAND.at, STAND.top, { w: 1.9, d: 1.9, h: STAND.rise + 0.1, kind: 1, style: 0, edge: 2 }, { route: { points: [[0, STAND.rise, 0]], mode: 'signal', on: 'projecteur-2', speed: 0.35 } } as Partial<Entity>),
      { id: 'estrade-cible', label: 'Marque du candidat', position: [STAND.at[0], STAND.top + 0.006, STAND.at[1]], size: [1.1, 0.01, 1.1], color: '#ff6a5a', solid: false, parent: 'estrade-direction',
        mechanism: { type: 'decal', facing: '+y', content: 'symbol', symbol: 'circle', frame: 'none', clue: false, reveal: 'always' } } as Entity,
      ...SPOTS.flatMap(([x, z], k) => spotlight(k + 1, x, z)),
      piece(structure, 'speaker', 'tension', 'Haut-parleur de la direction', [19.85, 17], { position: [19.85, 2.4, 17], soundReach: 16, soundGain: MUSIC_GAIN, mechanism: { type: 'speaker', message: '♪ (tension) ♪', tones: '', seconds: 4, music: tension() } }, 3),
      ...[13.9, 16.1].map((x, k) => form(`jury-table-${k + 1}`, 'Table du jury', 'worktable', { w: 2.2, h: 0.8, d: 0.5, legs: 1 }, [x, 0.4, 13.2], '#a8743f', { solid: true, surface: undefined } as Partial<Entity>)),
      // The seats, by their number; why each is empty stands on the table, on a folded card.
      ...JURY.flatMap((x, k) => [
        piece(structure, 'kit:meeting-chair', `jury-${k + 1}`, 'Chaise du jury', [x, 12.62], {}),
        // Folded card: its words on both slopes.
        { ...flat(`jury-nom-${k + 1}`, `Chevalet · juré ${k + 1}`, [x, 0.93, 13.2], 'south', [0.7, 0.26], { content: 'text', support: 'tent',
          text: `JURÉ ${k + 1}\n${['ABSENT', 'EXCUSÉ', 'EN ATTENTE'][k]!}`, textStyle: { font: 'serif', bold: true, align: 'center', background: '#e6dcc0' } }, { color: '#2a1d08' }), size: [0.7, 0.26, 0.2] } as Entity,
      ]),
      // ---- Across the room, behind R-01: the bosses and the industry.
      ...([['z-rouge', 'agir-style-rouge-1', 11.3, 0.8, 1.06], ['chef', 'agir-performances', 12.75, 1, 1], ['patron', 'agir-z-jaune', 14.25, 1, 1], ['tour', 'agir-style-4', 15.65, 0.8, 1.06], ['cadence-chef', 'agir-discipline', 17.05, 1, 1], ['qualite', 'agir-qualite', 18.5, 1, 1]] as const)
        .map(([id, name, x, w, h]) => poster(`affiche-${id}`, name, [x, 1.9, 17.915], 'north', [w, h])),
    );
    put('kit:eye-chart', 'echelle-vue', 'Échelle de vue', [19.915, 13], { position: [19.915, 1.5, 13] }, 3);
    put('kit:cctv-camera', 'camera-observation', 'Caméra (elle aussi observe)', [10.4, 12.4], { position: [10.4, 2.4, 12.4] });
    put('kit:lab-stool', 'tabouret', 'Tabouret du candidat', [19.4, 13.5]);
    put('kit:plant-snake', 'plante-observation', 'Plante (en congé)', [19.5, 17.6]);
  },
  dialogues: [{
    id: 'question-direction', label: 'Rouge : la question de la direction', who: 'noir',
    nodes: [
      { kind: 'start', id: 'debut', next: 'deja-vu' },
      { kind: 'if', id: 'deja-vu', if: { mode: 'all', terms: [REPLAY] }, then: { next: 'rebonjour' }, else: { next: 'bonjour' } },
      { kind: 'say', id: 'rebonjour', channel: 'phone', mood: 'mischief', text: 'Vous. Encore. Même question.', next: 'question' },
      { kind: 'say', id: 'bonjour', channel: 'phone', mood: 'neutral', text: 'Ici la direction. Je m’appelle Rouge. Vous ne m’appellerez pas.', next: 'pause' },
      { kind: 'wait', id: 'pause', seconds: 2, look: 'scanning', next: 'regles' },
      { kind: 'say', id: 'regles', channel: 'phone', mood: 'angry', text: 'Cet entretien est minuté, enregistré, et déjà décevant. Une question. Une réponse. Aucun second candidat ne vous plaindra.', next: 'pause-2' },
      { kind: 'wait', id: 'pause-2', seconds: 3, look: 'scanning', next: 'question' },
      { kind: 'typed', id: 'question', text: 'Votre contrat dépend de ce que vous allez écrire. Qui est l’employé du mois ?', outs: ANSWERS, other: FIRST },
      wrong('faux-zia', 'ZIA n’est pas une employée. ZIA est une dépense.'),
      wrong('faux-moi', 'Vous ? Vous êtes stagiaire depuis dix minutes. Et vous avez déjà coûté une disquette.', 'mischief'),
      wrong('faux-chef', 'Flatterie enregistrée. Réponse fausse.', 'mischief'),
      wrong('faux-rien', 'Au moins c’est honnête. Ce n’est pas un critère.', 'mischief'),
      wrong('faux-1', 'Faux. Nous aurions dû vous donner plus de mémoire. Un bon employé s’évite les allers-retours inutiles.'),
      wrong('faux-2', 'Faux. 64 Ko. Le service des achats m’avait juré que cela suffirait à un stagiaire.', 'concerned'),
      wrong('faux-3', 'Faux. Vous l’avez pourtant eu sous les yeux. Ils ne sont visiblement reliés à rien.'),
      wrong('faux-4', 'Toujours faux. J’ajoute une barrette de mémoire à la liste des dépenses refusées.', 'mischief'),
      wrong('faux-5', 'Faux. À ce stade ce n’est plus un trou de mémoire, c’est un entrepôt.'),
      { kind: 'wait', id: 'souffle', seconds: 2, look: 'thinking', next: 'encore' },
      { kind: 'typed', id: 'encore', text: 'Je répète, puisqu’il le faut : l’employé du mois ?', outs: ANSWERS, other: AGAIN },
      { kind: 'say', id: 'juste', channel: 'phone', mood: 'proud', text: 'Exact. Aucune absence, aucune réclamation, et elle ne pose pas de questions. Validé, sous réserve de big Z.', next: 'fin' },
      { kind: 'end', id: 'fin' },
    ],
  }],
  reactions: [
    { id: 'direction-debut', label: 'Test 3 : la porte se ferme, Rouge appelle', group: '04 Test 3', once: true, when: [{ on: 'turns-on', entity: 'zone-direction' }],
      do: [turnOn('balise-sortie'), turnOff('musique-montee'), set('passage-libre', false), turnOff('plan-door-passage-direct'), turnOff('plan-door-porte-mobilite'), { do: 'sound', cue: 'door-close' },
        when([REPLAY], [zia('Test trois. La direction s’impatiente. Vous savez pourquoi vous êtes revenu.', 'curious'), wait(1.5)], [
          first([
            [[{ memory: 'sommet-atteint', is: true }], [zia('Vous êtes monté pour redescendre. Le service des ressources vous comprend.', 'proud')]],
            [[{ memory: 'indice-sortie', is: true }], [zia('Vous avez trouvé la porte ouverte après qu’on vous l’a montrée. C’est du travail d’équipe.', 'mischief')]],
            [[{ memory: 'effondrement', is: true }], [zia('Vous sortez par le bas. La plupart des carrières se terminent ainsi, mais pas si tôt.', 'mischief')]],
          ], [set('passage-direct', true), zia('Vous avez pris la porte ouverte. Sans monter. Nous allons devoir justifier le prix de la tour.', 'curious')]),
          wait(4), zia('Test trois : l’observation. La direction va vous poser une question. Pour des raisons de sécurité, je ne suis pas autorisée à vous communiquer la réponse.', 'neutral'), wait(4)]),
        zia('Sur l’estrade. Au centre. La lumière vous trouvera.', 'angry', { who: 'noir' }), turnOn('projecteur-1'), { do: 'sound', cue: 'thud' }, set('convocation', true)] },
    // On the round: the stand turns R-01, and the camera behind it, to the screen of Rouge.
    { id: 'estrade-arrivee', label: 'Sur le rond : l’estrade se tourne vers Rouge', group: '04 Test 3', when: [{ on: 'turns-on', entity: 'zone-estrade' }], if: { mode: 'all', terms: [{ memory: 'question-posee', is: false }] }, do: [call('estrade-tourne')] },
    { id: 'estrade-tourne', label: 'Bloc : l’estrade tourne avec R-01', group: '04 Test 3', when: [], rerun: 'ignore', lock: 'move',
      do: [{ do: 'sound', cue: 'thud' }, { do: 'robot', action: { do: 'carried', heading: 0, seconds: TURN, ease: 'ease-in-out', about: [...STAND.at], centre: false } }, wait(TURN)] },
    { id: 'estrade-montee', label: 'Face à Rouge : l’estrade monte, les projecteurs s’allument, puis la question', group: '04 Test 3', once: true, lock: 'move',
      when: [{ on: 'becomes-true', if: { mode: 'all', terms: [{ memory: 'convocation', is: true }, { entity: 'zone-estrade', is: true }] } }],
      do: [call('estrade-tourne'), wait(TURN + 0.1), turnOn('tension'), turnOn('projecteur-2'), call('estrade-vue'), { do: 'sound', cue: 'thud' }, wait(0.6), turnOn('projecteur-3'), { do: 'sound', cue: 'thud' }, when([REPLAY], [wait(0.3)], [wait(1.8)]),
        { do: 'dialogue', dialogue: 'question-direction' }, set('question-posee', true), call('direction-presse')] },
    { id: 'estrade-vue', label: 'Bloc : la caméra montre R-01 face à l’écran de Rouge', group: '04 Test 3', when: [], do: [{ do: 'shot', camera: 'vue-rouge', framing: 'medium', seconds: 6 }] },
    { id: 'direction-presse', label: 'Bloc : Rouge met la pression tant que rien n’est écrit', group: '04 Test 3', when: [], rerun: 'ignore', do: pressure },
    { id: 'question-repondue', label: 'Une réponse est écrite : Rouge cesse de presser', group: '04 Test 3', once: true, when: [{ on: 'message', message: 'reponse-fausse' }, { on: 'message', message: 'reponse-juste' }], do: [set('question-repondue', true)] },
    // Up as long as R-01 stands there, however many times it is wrong; down when it leaves, up again when it comes back (greg, 2026-12-27).
    { id: 'estrade-quittee', label: 'R-01 quitte le rond : l’estrade le redescend', group: '04 Test 3', lock: 'move', when: [{ on: 'turns-off', entity: 'zone-estrade' }], if: { mode: 'all', terms: [{ memory: 'question-posee', is: true }, { entity: 'projecteur-2', is: true }] },
      do: [turnOff('projecteur-2'), wait(LIFT)] },
    { id: 'estrade-reprise', label: 'R-01 revient répondre : l’estrade remonte', group: '04 Test 3', lock: 'move', when: [{ on: 'turns-on', entity: 'zone-estrade' }], if: { mode: 'all', terms: [{ memory: 'question-posee', is: true }, { memory: 'question-reussie', is: false }, { entity: 'projecteur-2', is: false }] },
      do: [turnOn('projecteur-2'), wait(LIFT)] },
    // Shut in for a while, counted from the last answer.
    { id: 'mauvaise-reponse', label: 'Mauvaise réponse : la salle reste fermée', group: '04 Test 3', rerun: 'restart', when: [{ on: 'message', message: 'reponse-fausse' }], if: { mode: 'all', terms: [{ memory: 'delai-ecoule', is: false }] },
      do: [set('reponse-fausse', true), count(RELANCES), { do: 'sound', cue: 'error' }, wait(QUIET), when([{ memory: 'question-reussie', is: false }], [
        when([{ memory: 'delai-dit', is: false }], [set('delai-dit', true), zia('La réponse est à l’accueil. Elle y était déjà à votre arrivée. La porte reste fermée : c’est le délai légal de réflexion. Descendez du rond quand vous aurez fini.', 'mischief')]),
        when([REPLAY], [wait(SHUT_AGAIN)], [wait(SHUT)]), set('delai-ecoule', true)])] },
    // Then the climb is open again, the waiting room is not: told once R-01 is no longer up there, answering.
    { id: 'salle-rendue', label: 'Délai passé, R-01 descendu du rond : ZIA rend la salle des sauts', group: '04 Test 3', once: true,
      when: [{ on: 'becomes-true', if: { mode: 'all', terms: [{ memory: 'delai-ecoule', is: true }, { entity: 'zone-estrade', is: false }, { memory: 'question-reussie', is: false }] } }],
      do: [zia('Pour relire l’accueil, recommencez le niveau depuis les réglages. Je me souviendrai de vous : nous irons plus vite.', 'neutral'), wait(7),
        when([{ memory: 'question-reussie', is: false }], [zia('Sinon, je vous rends la salle des sauts. Son sommet vous attend, et n’attend que vous.', 'happy'),
          set('passage-libre', true), turnOff('tension'), turnOn('musique-montee'), { do: 'sound', cue: 'door-open' }])] },
    { id: 'bonne-reponse', label: 'Bonne réponse : la salle de cérémonie s’ouvre', group: '04 Test 3', once: true, when: [{ on: 'message', message: 'reponse-juste' }],
      do: [set('question-reussie', true), turnOff('tension'), { do: 'sound', cue: 'success' }, turnOff('projecteur-2'), wait(0.4), turnOff('projecteur-3'), wait(0.6), turnOn('plan-door-porte-fete')] },
  ],
} satisfies NiveauPart;
