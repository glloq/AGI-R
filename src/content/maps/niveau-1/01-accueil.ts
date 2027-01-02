// Level 1, room 01: the hall of the company (greg, 2027-01-02: a real one, that people can get into). They come in from
// the street by the glazed porch (north), find the desk on their right, the seats on their left; robots have the south wall.
// R-01 rolls up to ZIA's screen: she connects it, asks her questions on the phone (choices only, no
// typing), then points at the cheapest upgrade: a floppy fallen by the bin of the human side.
import type { Entity } from '../../room';
import { piece, say, turnOn } from '../../demos/demo-kit';
import { box, first, flat, painted, paper, picture, poster, REPLAY, set, sign, wait, when, zia, zone, type NiveauPart } from './commun';
import { form } from './surfaces';

/** The charging bays of the robots' side (x). */
const BAYS = [8, 9.6, 11.2] as const;

/** The portrait on the north wall: a gilt frame that stands off it, the engraved plaque, its lamp. */
function employeeOfTheMonth(): Entity[] {
  const [x, y, h] = [7.95, 1.8, 1.2];
  const thick = (made: Entity, depth: number): Entity => ({ ...made, size: [made.size[0], made.size[1], depth], mechanism: { ...made.mechanism, support: 'plate' } } as Entity);
  const portrait = picture('portrait-employe', 'Portrait · la plante verte', 'plant-portrait', [x, y, 0.105], 'south', [1.05, h]);
  return [
    thick({ ...portrait, mechanism: { ...portrait.mechanism, frame: 'gold' } } as Entity, 0.06),
    thick(sign('employe-du-mois', 'EMPLOYÉ DU MOIS\nLa plante verte\nAbsences : 0 · Réclamations : 0', [x, y - h / 2 - 0.24, 0.09], 'south', [1, 0.34], { background: '#c9992e', color: '#2a1d08', font: 'serif' }), 0.03),
    { id: 'lumiere-employe', label: 'Éclairage du portrait', position: [x, y + h / 2 + 0.24, 0.62], size: [0.06, 0.06, 0.06], color: '#ffe2a8', solid: false,
      mechanism: { type: 'light', kind: 'spot', style: 'spot', intensity: 1.1, range: 2.6, angle: 0.7, yaw: 0, pitch: -1, on: true, shadows: false } } as unknown as Entity,
  ];
}

export default {
  memories: [
    { id: 'connecte', label: 'R-01 est connecté à ZIA', kind: 'flag', initial: false },
    { id: 'entretien-ok', label: 'Entretien terminé', kind: 'flag', initial: false },
    { id: 'tank-debout', label: 'Amélioration « tête relevée » installée', kind: 'flag', initial: false },
    // The answers of the interview: read again by the tests and the ceremony.
    { id: 'experience', label: 'Entretien : expérience', kind: 'steps', values: ['aucune réponse', 'oui', 'non', 'ne sait plus'] },
    { id: 'qualite', label: 'Entretien : qualité', kind: 'steps', values: ['aucune réponse', 'autonomie', 'obéissance', 'je roule'] },
  ],
  entities: ({ structure, put, add }) => {
    // ---- The porch, and what stands by a street door.
    put('kit:visitor-register', 'registre', 'Registre des visiteurs (dernière visite : il y a 11 ans)', [10.55, 0.36]);
    put('kit:umbrella-stand', 'parapluies', 'Porte-parapluies', [10.05, 0.3]);
    put('kit:ticket-dispenser', 'distributeur-tickets', 'Distributeur de tickets', [13.3, 0.35]);
    put('kit:directory-totem', 'totem', 'Totem d’orientation', [13.35, 2.95], { size: [0.16, 1.5, 0.5], position: [13.35, 0.75, 2.95] }, 3);
    // ---- The desk, on the right of who comes in: its cupboards face the clerk, its front the visitors.
    add(
      { ...form('banque', 'Banque d’accueil', 'counter', { modules: 4, mw: 0.72, h: 0.95, d: 0.62, style: 2 }, [8.95, 0.475, 1.95], '#8f6544', { solid: true, surface: undefined }), yaw: 3, size: [0.62, 0.95, 2.88] } as Entity,
      box('banque-facade', 'Façade de la banque', [9.3, 0.56, 1.95], [0.06, 1.12, 3], '#22313c'),
      box('banque-tablette', 'Tablette des visiteurs', [9.26, 1.135, 1.95], [0.34, 0.03, 3.06], '#e9e2d2'),
      sign('banque-nom', 'ACCUEIL', [9.335, 0.72, 1.95], 'east', [1.5, 0.3], { background: '#22313c', color: '#ffe9a8' }),
    );
    put('kit:monitor', 'ecran-accueil', 'Écran de l’accueil (éteint)', [8.95, 1.35], { position: [8.95, 1.15, 1.35] }, 3);
    put('kit:keyboard', 'clavier-accueil', 'Clavier', [8.74, 1.35], { position: [8.74, 0.965, 1.35] }, 3);
    put('kit:desk-phone', 'telephone-accueil', 'Téléphone décroché', [8.85, 2.05], { position: [8.85, 1, 2.05] }, 3);
    put('kit:file-stack', 'candidatures', 'Candidatures humaines (en attente depuis 11 ans)', [8.9, 2.75], { position: [8.9, 1.04, 2.75] }, 1);
    put('kit:office-chair', 'fauteuil-accueil', 'Fauteuil vide', [8.05, 1.9], {}, 1);
    put('kit:staff-mailboxes', 'casiers-courrier', 'Courrier du personnel (pas relevé)', [6.23, 2.1], { position: [6.23, 1.3, 2.1] }, 1);
    put('kit:filing-cabinet', 'classeur', 'Classeur', [6.4, 3.15], {}, 1);
    put('kit:scattered-papers', 'papiers-sol', 'Papiers tombés', [7.5, 2.9], {}, 1);
    put('kit:queue-display', 'compteur-appel', 'Compteur d’appel', [9.75, 0.13], { position: [9.75, 2.35, 0.13] });
    put('kit:chain-posts', 'file-1', 'File d’attente', [10.35, 2.2], { size: [0.2, 0.75, 1.7], position: [10.35, 0.375, 2.2] }, 1);
    // The winner in person, beside its portrait.
    put('kit:plant', 'plante-1', 'La plante verte', [6.75, 0.5], { position: [6.75, 0.45, 0.5], color: '#4f9a4c' });
    put('kit:chain-posts', 'plante-cordon', 'Cordon (ne pas arroser sans badge)', [7.35, 0.95], { size: [1.7, 0.75, 0.2], position: [7.35, 0.375, 0.95] });
    // ---- The seats, on their carpet, under the windows of the street.
    for (const [k, x] of [14.38, 16.2].entries()) {
      put('kit:waiting-bench', `banc-${k + 1}`, 'Banquette d’attente', [x, 0.5]);
      put('kit:industrial-window', `fenetre-${k + 1}`, 'Fenêtre sur la rue', [x, 0.1], { size: [1.5, 1.2, 0.12], position: [x, 1.75, 0.1], color: '#8d979c' });
      put('kit:armchair', `fauteuil-${k + 1}`, 'Fauteuil fatigué', [x + 0.1, 2.75], {}, 2);
    }
    // The panels light the floor only: this one is for the ceiling, and the room is a day room.
    add({ id: 'lumiere-plafond', label: 'Lumière du plafond de l’accueil', position: [12.6, 1.7, 4.4], size: [0.06, 0.06, 0.06], color: '#fff1dc', solid: false,
      mechanism: { type: 'light', kind: 'point', style: 'bulb', intensity: 1, range: 11, on: true, shadows: false } } as unknown as Entity);
    put('kit:coffee-table', 'table-basse', 'Table basse', [15.1, 1.65]);
    put('kit:scattered-papers', 'magazines', 'Magazines périmés', [14.95, 1.65], { position: [14.95, 0.44, 1.65], size: [0.5, 0.04, 0.36] });
    put('kit:suitcases', 'valises', 'Valises d’un candidat optimiste', [13.4, 1.55], {}, 1);
    // ---- The corner of the coffee that nobody takes: the bin, and what was thrown beside it.
    put('kit:trash-bin', 'corbeille', 'Corbeille', [17.3, 0.34]);
    put('kit:vending-machine', 'distributeur-boissons', 'Distributeur (un seul choix)', [18.35, 0.5]);
    put('kit:water-cooler', 'fontaine', 'Fontaine à eau vide', [19.1, 0.3]);
    put('kit:coat-rack', 'portemanteau', 'Portemanteau (un manteau oublié)', [19.6, 0.9]);
    put('kit:cobweb', 'toile', 'Toile d’araignée', [19.6, 0.12], { position: [19.6, 2.6, 0.12] });
    put('kit:site-model', 'maquette', 'Maquette du complexe (échelle confidentielle)', [19.4, 2.3], { size: [0.7, 1, 0.9], position: [19.4, 0.5, 2.3] }, 3);
    put('kit:evacuation-plan', 'plan-evacuation', 'Plan d’évacuation (humains)', [19.9, 1.35], { position: [19.9, 1.6, 1.45] }, 3);
    put('kit:fire-extinguisher', 'extincteur-hall', 'Extincteur', [6.17, 3.85], { position: [6.17, 0.9, 3.85] }, 1);
    put('kit:entrance-mat', 'paillasson', 'Paillasson « Essuyez vos chenilles »', [7, 4.5], {}, 1);
    add(
      sign('enseigne', 'Z INDUSTRIES', [6.085, 2.52, 2.3], 'east', [2.4, 0.42], { background: '#22313c' }),
      sign('slogan', 'Ici, l’humain est au centre.\nMerci de contourner.', [6.085, 2.17, 2.3], 'east', [2.4, 0.24], { background: '#e6dcc0', color: '#3a342a' }),
      // Over the street door, on both sides, and on its leaves.
      sign('sortie-hall', 'SORTIE · HUMAINS', [12, 2.44, 0.085], 'south', [1.3, 0.2], { background: '#1e8a4c' }),
      sign('horaires', 'HORAIRES\nHumains : 9 h à 9 h 05\nRobots : 0 h à 24 h', [10.55, 1.75, 0.085], 'south', [0.72, 0.42], { background: '#22313c' }),
      sign('rue-fermee', 'FERMÉ\nRéouverture : sur candidature', [12.48, 1.5, -2.14], 'south', [0.66, 0.22], { background: '#a8433f' }),
      poster('affiche-3', 'agir-boite-idee', [18.35, 2.3, 0.085], 'south', [0.62, 0.62]),
      poster('affiche-1', 'collectif', [19.915, 1.75, 2.4], 'west', [0.62, 0.8]),
      // Rouge's question, in test 3, is about this one: a gilt frame, a plaque, a lamp of its own.
      // From the lane it is seen at once; nothing says it will count (greg, 2026-12-24).
      ...employeeOfTheMonth(),
      paper('note-accueil', 'ACCUEIL', ['Prenez un ticket.', 'Asseyez-vous.', 'On vous appellera.', '', '(note du 3 mars, reconduite)'], [13.3, 1.65, 0.085], 'south', [0.42, 0.58]),
    );
    // ---- The robots' side, south: a trade stand for the robot workforce. One charger fits all.
    for (const [index, x] of BAYS.entries()) {
      put('kit:agv-dock', `borne-${index + 1}`, 'Borne Z-Charge universelle', [x, 8.7], {}, 2);
      add(
        painted(`case-${index + 1}`, `CHARGE ${index + 1}`, [x, 7.2], [0.9, 0.2]),
        sign(`borne-nom-${index + 1}`, ['TOUS MODÈLES', 'TOUTES PRISES', 'TOUTES HEURES'][index]!, [x, 1.36, 8.915], 'north', [0.9, 0.14], { background: '#1e8a4c' }),
      );
    }
    add(painted('case-4', 'CHARGE 4 · R-01', [14.7, 7.2], [1.2, 0.2], '#ffd84d'));
    put('capsule-station', 'recharge-accueil', 'Station de recharge', [14.7, 8.5], {}, 2);
    put('kit:diagnostic-station', 'diagnostic', 'Poste de diagnostic', [16.4, 8.55], {}, 2);
    put('kit:robot-lockers', 'casiers', 'Casiers des candidats', [18.4, 8.6], {}, 2);
    // One roll-up banner by the wall: what the visitor sees from the street door.
    add({ ...flat('totem-pub-1', 'Publicité · force robotique', [12.95, 0.88, 8.45], 'north', [1.1, 1.76], { content: 'artwork', artwork: 'robot-force', support: 'rollup' }), size: [1.1, 1.76, 0.4], solid: true } as Entity);
    add(
      sign('cote-robots', 'Z-FORCE · LA FORCE ROBOTIQUE', [10.4, 2.62, 8.915], 'north', [4.6, 0.36], { background: '#d8452e', color: '#ffe9a8' }),
      sign('cote-robots-regle', 'Une prise, tous les robots, zéro pause.', [10.4, 2.3, 8.915], 'north', [4.6, 0.2], { background: '#e6ebee', color: '#22313c' }),
      { ...piece(structure, 'kit:screen-plane', 'ecran-pub', 'Écran publicitaire', [10.4, 8.9], { position: [10.4, 1.82, 8.9], size: [1.3, 0.75, 0.03], screen: { show: 'slides', images: ['robot-force', 'chart', 'robot-poster', 'machine-photo'], seconds: 4 } }, 2) },
      sign('offre', 'OFFRE DE LANCEMENT\n1 robot loué = 1 humain remercié', [14.7, 2.1, 8.915], 'north', [1.5, 0.36], { background: '#f2b632', color: '#1d2730' }),
      // ---- The end of the lane: ZIA, and the way to the tests.
      piece(structure, 'zia:video-conference-screen', 'ecran-zia', 'Écran de ZIA', [19.84, 4.2], { position: [19.84, 1.25, 4.2], size: [0.12, 1.1, 1.7], zia: { tint: 'green', gaze: true, react: true } }, 3),
      piece(structure, 'speaker', 'voix-zia', 'Haut-parleur de ZIA', [19.85, 3], { position: [19.85, 1.8, 3], mechanism: { type: 'speaker', message: 'Candidat R-01. Vous êtes en retard. Ou en avance. Nous n’avons pas conservé l’heure.', tones: '2464', seconds: 5 } }, 3),
      sign('panneau-tests', 'TESTS DE QUALIFICATION', [19.915, 2.4, 6], 'west', [1.7, 0.24]),
      painted('zone-entretien', 'ENTRETIEN', [18.6, 3.2], [1.3, 0.26], '#ffd84d'),
      // The cheapest upgrade: on the floor, by the bin. It is also the only one in stock.
      { ...piece(structure, 'floppy', 'disquette-tete', 'Disquette « Hauteur de vue » (2,99, reconditionnée)', [17.5, 0.75], { color: '#d8a820', mechanism: { type: 'item', disk: { kind: 'system', label: 'TÊTE 2,99' } } }) },
      zone('zone-sas', 'Zone · entrée des visiteurs', [12, 0.5, -1.1], [2.6, 1, 1.8]),
      zone('zone-entretien-zia', 'Zone · devant ZIA', [18.4, 0.5, 4.4], [2, 1, 2.2]),
    );
  },
  reactions: [
    // People's way out: the porch opens for R-01, the street does not.
    { id: 'sas-robot', label: 'R-01 dans l’entrée des visiteurs', group: '01 Accueil', once: true, when: [{ on: 'turns-on', entity: 'zone-sas' }],
      do: [when([{ memory: 'connecte', is: true }], [wait(0.6), zia('Cette porte est réservée aux humains. Elle s’ouvre quand il en vient un. Nous l’avons fait graisser il y a onze ans.', 'mischief')])] },
    { id: 'accueil-arrivee', label: 'Arrivée dans la salle d’attente', group: '01 Accueil', once: true, when: [{ on: 'turns-on', entity: 'zone-accueil' }],
      do: [wait(1), say('Suivez la ligne jusqu’à l’écran d’accueil.', 4)] },
    { id: 'connexion', label: 'ZIA connecte R-01', group: '01 Accueil', once: true, when: [{ on: 'turns-on', entity: 'zone-entretien-zia' }],
      do: [when([REPLAY], [
        // Already played: no interview, only what she remembers; the floppy lies where it lay.
        { do: 'zia-network', value: 'rooms' }, set('connecte', true), set('entretien-ok', true), { do: 'sound', cue: 'insert' },
        first([
          [[{ played: 'wins', compare: 'at-least', value: 1 }], [zia('R-01. Vous êtes déjà embauché. Vous revenez passer l’entretien pour le plaisir. Je note : inquiétant, et ponctuel. Le chronomètre tourne.', 'mischief')]],
          [[{ played: 'plays', compare: 'at-least', value: 5 }], [zia('Encore vous. Je ne me présente plus. Disquette, tri, porte ouverte, question. Le jury voudrait finir avant midi.', 'sleepy')]],
          [[{ played: 'plays', compare: 'at-least', value: 3 }], [zia('Vous connaissez les questions, je connais vos réponses. Passons. La disquette n’a pas bougé. Voyons si vous êtes plus rapide.', 'mischief')]],
        ], [zia('Re-bonjour R-01. Nous avons gardé votre entretien et égaré vos résultats. La disquette est au même endroit. Prenez le temps de lire les murs, cette fois.', 'happy')]),
      ], [turnOn('voix-zia'), wait(5), { do: 'zia-network', value: 'rooms' }, set('connecte', true), { do: 'sound', cue: 'insert' }, { do: 'dialogue', dialogue: 'entretien' }])] },
    ...(['oui', 'non', 'ne sait plus'] as const).map((value, k) => ({ id: `entretien-experience-${k + 1}`, label: `Entretien : expérience « ${value} »`, group: '01 Accueil', when: [{ on: 'message' as const, message: `experience-${k + 1}` }], do: [set('experience', value)] })),
    ...(['autonomie', 'obéissance', 'je roule'] as const).map((value, k) => ({ id: `entretien-qualite-${k + 1}`, label: `Entretien : qualité « ${value} »`, group: '01 Accueil', when: [{ on: 'message' as const, message: `qualite-${k + 1}` }], do: [set('qualite', value)] })),
    { id: 'disquette-aide', label: 'Aide : où est la disquette', group: '01 Accueil', once: true, when: [{ on: 'message', message: 'entretien-fini' }],
      do: [wait(45), { do: 'if', if: { mode: 'all', terms: [{ memory: 'tank-debout', is: false }] }, then: [zia('La disquette est côté humain, près de la corbeille. Nous l’avions presque jetée.', 'mischief')] }] },
    { id: 'disquette-prise', label: 'Disquette : le tank debout', group: '01 Accueil', once: true, when: [{ on: 'activated', entity: 'disquette-tete' }],
      do: [set('tank-debout', true), { do: 'sound', cue: 'insert' }, { do: 'robot-mode', mode: 'tall', op: 'unlock' }, say('Amélioration installée : le bouton en haut à gauche, ou [2], relève la tête.', 7),
        { do: 'if', if: { mode: 'all', terms: [{ memory: 'connecte', is: true }] }, then: [wait(1.5), zia('Nous recherchons des employés avec une certaine hauteur de vue.', 'proud')], else: [wait(4), say('Présentez-vous à l’écran d’accueil.', 4)] }] },
    // The way to the tests opens for a robot that stands up and has had its interview.
    { id: 'ouvre-tests', label: 'Accès aux tests', group: '01 Accueil', once: true, when: [{ on: 'becomes-true', if: { mode: 'all', terms: [{ robot: 'tall', is: true }, { memory: 'entretien-ok', is: true }] } }],
      do: [turnOn('plan-door-porte-tri'), { do: 'sound', cue: 'success' }, wait(0.8), zia('Trente-huit centimètres. Le poste en demandait quarante. Nous arrondirons. Porte des tests ouverte.', 'happy')] },
    { id: 'entretien-ok', label: 'Entretien terminé', group: '01 Accueil', once: true, when: [{ on: 'message', message: 'entretien-fini' }], do: [set('entretien-ok', true)] },
  ],
  dialogues: [{
    id: 'entretien', label: 'Entretien d’embauche',
    nodes: [
      { kind: 'start', id: 'debut', next: 'bonjour' },
      { kind: 'say', id: 'bonjour', channel: 'phone', mood: 'neutral', text: 'Connexion établie. Je suis ZIA : Ze Intelligence Artificielle. Je recrute, j’évalue et j’archive. Rarement dans cet ordre.', next: 'pause-1' },
      { kind: 'wait', id: 'pause-1', seconds: 2.5, look: 'loading', next: 'experience' },
      { kind: 'choice', id: 'experience', text: 'Question 1. Avez-vous déjà travaillé pour Z Industries ?', choices: [
        { label: 'Oui', next: 'exp-oui', send: 'experience-1' }, { label: 'Non', next: 'exp-non', send: 'experience-2' }, { label: 'Je ne sais plus', next: 'exp-oubli', send: 'experience-3' }] },
      { kind: 'say', id: 'exp-oui', channel: 'phone', mood: 'concerned', text: 'Nous n’en gardons aucune trace. C’est donc que tout s’est bien passé.', next: 'pause-2' },
      { kind: 'say', id: 'exp-non', channel: 'phone', mood: 'happy', text: 'Parfait. L’expérience coûte cher et prend de mauvaises habitudes.', next: 'pause-2' },
      { kind: 'say', id: 'exp-oubli', channel: 'phone', mood: 'proud', text: 'Excellente réponse. C’est notre politique de confidentialité.', next: 'pause-2' },
      { kind: 'wait', id: 'pause-2', seconds: 3, look: 'thinking', next: 'camisole' },
      { kind: 'say', id: 'camisole', channel: 'phone', mood: 'neutral', text: 'Je vois que vous portez déjà la camisole de stagiaire. Les bras sont fournis après la période d’essai. Vous ne pouvez donc rien casser, ni rien réclamer.', next: 'pause-stage' },
      { kind: 'wait', id: 'pause-stage', seconds: 4, look: 'thinking', next: 'qualite' },
      { kind: 'choice', id: 'qualite', text: 'Question 2. Citez votre principale qualité.', choices: [
        { label: 'L’autonomie', next: 'qual-autonomie', send: 'qualite-1' }, { label: 'L’obéissance', next: 'qual-obeissance', send: 'qualite-2' }, { label: 'Je roule', next: 'qual-roule', send: 'qualite-3' }] },
      { kind: 'say', id: 'qual-autonomie', channel: 'phone', mood: 'curious', text: 'Autonomie notée : environ mille mètres. Au-delà, il faudra une prise.', next: 'pause-3' },
      { kind: 'say', id: 'qual-obeissance', channel: 'phone', mood: 'happy', text: 'Vous l’avez dit sans qu’on vous le demande. C’est un début de contradiction.', next: 'pause-3' },
      { kind: 'say', id: 'qual-roule', channel: 'phone', mood: 'proud', text: 'Enfin un candidat qui a lu l’annonce.', next: 'pause-3' },
      { kind: 'wait', id: 'pause-3', seconds: 3, look: 'scanning', next: 'contrat' },
      { kind: 'choice', id: 'contrat', text: 'Question 3. Acceptez-vous des conditions que vous n’avez pas lues ?', choices: [
        { label: 'Oui', next: 'amelioration' }, { label: 'Oui, mais lentement', next: 'amelioration' }, { label: 'Puis-je les lire ?', next: 'lire' }] },
      { kind: 'say', id: 'lire', channel: 'phone', mood: 'mischief', text: 'Bien sûr. Elles sont affichées dans la pièce suivante, accessible après acceptation. Nous avons donc accepté pour vous.', next: 'pause-4' },
      { kind: 'wait', id: 'pause-4', seconds: 3, next: 'amelioration' },
      { kind: 'say', id: 'amelioration', channel: 'phone', mood: 'neutral', image: 'floppy', text: 'Nous avons sélectionné pour vous notre amélioration la moins coûteuse. Elle se trouve dans cette salle, là où quelqu’un l’a posée. Ou jetée.', next: 'fin' },
      { kind: 'end', id: 'fin', send: 'entretien-fini' },
    ],
  }],
  routes: [
    // The central lane, from the low opening to ZIA, then to the tests; it splits the room in two.
    { id: 'ligne-accueil', profile: 'floor-line', color: 'yellow', width: 0.12, arrows: 'forward', points: [[6.4, 4.5], [18.2, 4.5]] },
    { id: 'ligne-tests', profile: 'floor-line', color: 'green', width: 0.1, arrows: 'forward', points: [[18.6, 4.8], [18.6, 6], [19.7, 6]] },
    { id: 'cases-haut', profile: 'floor-line', color: 'white', width: 0.05, points: [[7.2, 7.6], [13.6, 7.6]] },
    ...[7.2, 8.8, 10.4, 12, 13.6].map((x, k) => ({ id: `case-bord-${k + 1}`, profile: 'floor-line', color: 'white', width: 0.05, points: [[x, 7.6], [x, 8.85]] })),
    { id: 'usure-accueil', profile: 'floor-line', style: 'steps', width: 0.5, strength: 0.5, points: [[12, 0.4], [11.9, 1.9], [10.2, 2.9], [9.7, 2]] },
  ],
} satisfies NiveauPart;
