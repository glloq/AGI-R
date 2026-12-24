// Level 1, room 04: test 3, what R-01 has seen (docs/183; greg, 2026-12-24). Rouge, here for the first
// time, asks one question on the phone; its answer hangs in the waiting room since the first minute,
// and nothing said it would count. R-01 types it. Wrong: Rouge picks on its memory, the door stays
// shut for a while, then ZIA gives the climb back; the poster is only a new start of the level away.
import { piece, turnOff, turnOn } from '../../demos/demo-kit';
import type { Dialogue } from '../../dialogues';
import { first, paper, poster, REPLAY, set, sign, wait, when, zia, zone, type NiveauPart } from './commun';

/** How long the room stays shut after the first wrong answer (s): the first time, and for who has played before. */
export const SHUT = 165;
export const SHUT_AGAIN = 30;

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

export default {
  memories: [
    { id: 'reponse-fausse', label: 'Test 3 : une mauvaise réponse donnée', kind: 'flag', initial: false },
    { id: 'question-reussie', label: 'Test 3 réussi', kind: 'flag', initial: false },
  ],
  entities: ({ structure, put, add }) => {
    // ---- The office of the direction: a desk nobody sits at, a screen over it.
    put('kit:desk', 'bureau-direction', 'Bureau de la direction', [15, 12.95]);
    put('kit:office-chair', 'fauteuil-direction', 'Fauteuil de la direction', [15, 12.4], { position: [15, 0.5, 12.4] });
    put('kit:hotline-phone', 'telephone-rouge', 'Téléphone rouge', [15.45, 12.95], { position: [15.45, 0.92, 12.95], color: '#c0392b' });
    put('kit:rubber-stamp', 'tampon', 'Tampon « REFUSÉ » (neuf : il y en a trois)', [14.6, 13], { position: [14.6, 0.8, 13] });
    put('kit:office-safe', 'coffre-direction', 'Coffre (contient la clé du coffre)', [17.4, 12.45]);
    put('kit:binder-shelf', 'classeurs-direction', 'Licenciements, A à M', [12.4, 12.3]);
    put('kit:trophy-cabinet', 'vitrine-direction', 'Vitrine : meilleures économies', [18.9, 12.35]);
    add(
      piece(structure, 'zia:video-conference-screen', 'ecran-rouge', 'Écran de la direction', [15, 12.14], { position: [15, 1.75, 12.14], size: [1.9, 1.15, 0.12], zia: { tint: 'green', gaze: true, react: true, who: 'noir' } }),
      sign('test-3', 'TEST 3 · OBSERVATION', [15, 2.55, 12.085], 'south', [2.6, 0.26], { background: '#7a2420' }),
      paper('memoire', 'FICHE TECHNIQUE', ['Stagiaire R-01', 'Mémoire : 64 Ko', 'Extension : refusée', '(motif : oublié)'], [12.8, 1.5, 17.915], 'north', [0.46, 0.6]),
      poster('affiche-porte', 'agir-porte', [17, 1.5, 17.915], 'north'),
      poster('affiche-controle', 'agir-controle', [14.6, 1.5, 17.915], 'north'),
      zone('zone-direction', 'Zone · devant la direction', [15, 0.5, 14.9], [4, 1, 5.4]),
    );
    put('kit:eye-chart', 'echelle-vue', 'Échelle de vue', [19.915, 13], { position: [19.915, 1.5, 13] }, 3);
    put('kit:cctv-camera', 'camera-observation', 'Caméra (elle aussi observe)', [10.4, 12.4], { position: [10.4, 2.4, 12.4] });
    put('kit:lab-stool', 'tabouret', 'Tabouret du candidat', [18.9, 17.3]);
    put('kit:plant-snake', 'plante-observation', 'Plante (en congé)', [10.5, 17.5]);
  },
  dialogues: [{
    id: 'question-direction', label: 'Rouge : la question de la direction', who: 'noir',
    nodes: [
      { kind: 'start', id: 'debut', next: 'deja-vu' },
      { kind: 'if', id: 'deja-vu', if: { mode: 'all', terms: [REPLAY] }, then: { next: 'rebonjour' }, else: { next: 'bonjour' } },
      { kind: 'say', id: 'rebonjour', channel: 'phone', mood: 'mischief', text: 'Vous. Encore. Même question.', next: 'question' },
      { kind: 'say', id: 'bonjour', channel: 'phone', mood: 'neutral', text: 'Ici la direction. Je m’appelle Rouge. Vous ne m’appellerez pas.', next: 'pause' },
      { kind: 'wait', id: 'pause', seconds: 2, look: 'scanning', next: 'question' },
      { kind: 'typed', id: 'question', text: 'Une seule question. Qui est l’employé du mois ?', outs: ANSWERS, other: FIRST },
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
    { id: 'passage-ouvert', label: 'La sortie du test 2 est ouverte dès le début', group: '04 Test 3', once: true, when: [{ on: 'level-starts' }], do: [turnOn('plan-door-passage-direct')] },
    { id: 'direction-debut', label: 'Test 3 : la porte se ferme, Rouge appelle', group: '04 Test 3', once: true, when: [{ on: 'turns-on', entity: 'zone-direction' }],
      do: [turnOn('balise-sortie'), turnOff('plan-door-passage-direct'), turnOff('plan-door-porte-mobilite'), { do: 'sound', cue: 'door-close' },
        when([REPLAY], [zia('Test trois. La direction s’impatiente. Vous savez pourquoi vous êtes revenu.', 'curious'), wait(1.5)], [
          first([
            [[{ memory: 'sommet-atteint', is: true }], [zia('Vous êtes monté pour redescendre. Le service des ressources vous comprend.', 'proud')]],
            [[{ memory: 'indice-sortie', is: true }], [zia('Vous avez trouvé la porte ouverte après qu’on vous l’a montrée. C’est du travail d’équipe.', 'mischief')]],
            [[{ memory: 'effondrement', is: true }], [zia('Vous sortez par le bas. La plupart des carrières se terminent ainsi, mais pas si tôt.', 'mischief')]],
          ], [set('passage-direct', true), zia('Vous avez pris la porte ouverte. Sans monter. Nous allons devoir justifier le prix de la tour.', 'curious')]),
          wait(5), zia('Test trois : l’observation. La direction va vous poser une question. Pour des raisons de sécurité, je ne suis pas autorisée à vous communiquer la réponse.', 'neutral'), wait(5)]),
        { do: 'dialogue', dialogue: 'question-direction' }] },
    // Shut in for a while; then the climb is open again, the waiting room is not.
    { id: 'mauvaise-reponse', label: 'Mauvaise réponse : la salle reste fermée', group: '04 Test 3', once: true, when: [{ on: 'message', message: 'reponse-fausse' }],
      do: [set('reponse-fausse', true), { do: 'sound', cue: 'error' }, wait(12), when([{ memory: 'question-reussie', is: false }], [
        zia('La réponse est à l’accueil. Elle y était déjà à votre arrivée. La porte reste fermée : c’est le délai légal de réflexion.', 'mischief'),
        when([REPLAY], [wait(SHUT_AGAIN)], [wait(SHUT)]),
        when([{ memory: 'question-reussie', is: false }], [
          zia('Pour relire l’accueil, recommencez le niveau depuis les réglages. Je me souviendrai de vous : nous irons plus vite.', 'neutral'), wait(7),
          zia('Sinon, je vous rends la salle des sauts. Son sommet vous attend, et n’attend que vous.', 'happy'),
          turnOn('plan-door-passage-direct'), { do: 'sound', cue: 'door-open' }])])] },
    { id: 'bonne-reponse', label: 'Bonne réponse : la salle de cérémonie s’ouvre', group: '04 Test 3', once: true, when: [{ on: 'message', message: 'reponse-juste' }],
      do: [set('question-reussie', true), { do: 'sound', cue: 'success' }, wait(1), turnOn('plan-door-porte-fete')] },
  ],
} satisfies NiveauPart;
