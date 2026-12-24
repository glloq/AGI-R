// Level 1, room 01: the waiting room, once for people (north, worn), now for robots (south, marked out).
// R-01 rolls up to ZIA's screen: she connects it, asks her questions on the phone (choices only, no
// typing), then points at the cheapest upgrade: a floppy fallen by the bin of the human side.
import { piece, say, turnOn } from '../../demos/demo-kit';
import { first, painted, paper, poster, REPLAY, set, sign, wait, when, zia, zone, type NiveauPart } from './commun';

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
    // ---- The human side, north: furniture of a front desk nobody holds any more.
    put('kit:reception-counter', 'banque', 'Banque d’accueil', [9, 1.35]);
    put('kit:typewriter', 'machine-a-ecrire', 'Machine à écrire', [8.7, 1.3], { position: [8.7, 1.2, 1.3] });
    put('kit:file-stack', 'candidatures', 'Candidatures humaines (en attente depuis 11 ans)', [9.35, 1.3], { position: [9.35, 1.19, 1.3] });
    put('kit:office-chair', 'fauteuil-accueil', 'Fauteuil vide', [9.1, 0.65]);
    put('kit:ticket-dispenser', 'distributeur-tickets', 'Distributeur de tickets', [6.7, 2.6], {}, 1);
    put('kit:queue-display', 'compteur-appel', 'Compteur d’appel', [9, 0.13], { position: [9, 2.35, 0.13] });
    put('kit:waiting-bench', 'banc-1', 'Banquette d’attente', [11.9, 0.45]);
    put('kit:waiting-bench', 'banc-2', 'Banquette d’attente', [14, 0.45]);
    put('kit:armchair', 'fauteuil-1', 'Fauteuil fatigué', [15.4, 1.6], {}, 3);
    put('kit:coffee-table', 'table-basse', 'Table basse', [13, 1.55]);
    put('kit:scattered-papers', 'magazines', 'Magazines périmés', [13, 1.55], { position: [13, 0.44, 1.55], size: [0.6, 0.04, 0.4] });
    put('kit:scattered-papers', 'papiers-sol', 'Papiers tombés', [10.6, 2.6], {}, 1);
    put('kit:brochure-rack', 'brochures', 'Brochures Z Industries', [10.55, 0.32]);
    put('kit:plant', 'plante-1', 'Plante, encore humaine', [6.5, 0.5], { color: '#8a7a3c' });
    put('kit:weeds-tuft', 'plante-2', 'Plante qui a pris ses aises', [15.7, 0.3]);
    put('kit:water-cooler', 'fontaine', 'Fontaine à eau vide', [16.35, 0.32]);
    put('kit:desk', 'vieux-bureau', 'Vieux bureau', [18.3, 0.6]);
    put('kit:fax-machine', 'fax', 'Télécopieur', [18, 0.55], { position: [18, 0.82, 0.55] });
    put('kit:chair', 'chaise-renversee', 'Chaise', [18.4, 1.35], {}, 2);
    put('kit:cobweb', 'toile', 'Toile d’araignée', [19.6, 0.12], { position: [19.6, 2.6, 0.12] });
    put('kit:trash-bin', 'corbeille', 'Corbeille', [17.05, 0.4]);
    put('kit:cardboard-box', 'carton-objets', 'Carton « effets personnels »', [19.5, 0.9], {}, 1);
    add(
      sign('enseigne', 'Z INDUSTRIES', [12.95, 2.35, 0.085], 'south', [2.6, 0.42], { background: '#22313c' }),
      sign('slogan', 'Ici, l’humain est au centre.\nMerci de contourner.', [12.95, 1.99, 0.085], 'south', [2.6, 0.24], { background: '#e6dcc0', color: '#3a342a' }),
      poster('affiche-1', 'collectif', [10.9, 1.55, 0.085], 'south', [0.62, 0.8]),
      poster('affiche-2', 'agir-sourir', [15.2, 1.6, 0.085], 'south', [0.62, 0.62]),
      poster('affiche-3', 'agir-boite-idee', [18.9, 1.75, 0.085], 'south', [0.62, 0.62]),
      // Rouge's question, in test 3, is about this one; from the lane, it takes the zoom: nothing says so (greg, 2026-12-24).
      paper('employe-du-mois', 'EMPLOYÉ DU MOIS', ['La plante verte', '', 'Absences : 0', 'Réclamations : 0'], [7.9, 1.6, 0.085], 'south', [0.42, 0.56]),
      paper('note-accueil', 'ACCUEIL', ['Prenez un ticket.', 'Asseyez-vous.', 'On vous appellera.', '', '(note du 3 mars, reconduite)'], [6.085, 1.5, 1.5], 'east', [0.42, 0.58]),
      // The magazines can be read.
      { ...paper('magazine', 'Z MAG n° 214', ['« Automatiser l’accueil :', 'nos hôtesses témoignent »', '', 'Lire la suite : page', 'supprimée.'], [13.25, 0.6, 1.35], 'south', [0.2, 0.28], { support: 'tilted' }), size: [0.2, 0.28, 0.1],
        inspect: { title: 'Z MAG n° 214', text: '« Automatiser l’accueil : nos hôtesses témoignent. » L’article fait une demi-page. La seconde moitié a été automatisée.' } },
    );
    // ---- The robots' side, south: bays, a charger, the ones who came before.
    for (const [index, x] of [8, 9.6, 11.2].entries()) {
      put('kit:old-robot', `candidat-${index + 1}`, ['Candidat en attente', 'Candidat en attente depuis longtemps', 'Candidat (batterie retirée)'][index]!, [x, 8.2], {}, 2);
      add(painted(`case-${index + 1}`, `ATTENTE ${index + 1}`, [x, 7.35], [0.9, 0.2]));
    }
    add(painted('case-4', 'ATTENTE 4 · R-01', [12.8, 7.35], [1.1, 0.2], '#ffd84d'));
    put('capsule-station', 'recharge-accueil', 'Station de recharge', [14.7, 8.5], {}, 2);
    put('kit:diagnostic-station', 'diagnostic', 'Poste de diagnostic', [16.4, 8.55], {}, 2);
    put('kit:robot-lockers', 'casiers', 'Casiers des candidats', [18.4, 8.6], {}, 2);
    put('kit:guard-rail', 'barriere-1', 'Garde-corps', [8.6, 5.6]);
    put('kit:guard-rail', 'barriere-2', 'Garde-corps', [12.2, 5.6]);
    add(
      sign('cote-robots', 'CANDIDATS ROBOTIQUES', [10.4, 2.1, 8.915], 'north', [2.4, 0.3]),
      sign('cote-robots-regle', 'Merci de patienter dans votre case.\nToute initiative sera évaluée.', [10.4, 1.7, 8.915], 'north', [2.4, 0.3], { background: '#e6ebee', color: '#22313c' }),
      poster('affiche-4', 'agir-discipline', [13.2, 1.7, 8.915], 'north', [0.7, 0.7]),
      poster('affiche-5', 'agir-z', [17.2, 1.9, 8.915], 'north', [0.7, 0.7]),
      // ---- The end of the lane: ZIA, and the way to the tests.
      piece(structure, 'zia:video-conference-screen', 'ecran-zia', 'Écran de ZIA', [19.84, 4.2], { position: [19.84, 1.25, 4.2], size: [0.12, 1.1, 1.7], zia: { tint: 'green', gaze: true, react: true } }, 3),
      piece(structure, 'speaker', 'voix-zia', 'Haut-parleur de ZIA', [19.85, 3], { position: [19.85, 1.8, 3], mechanism: { type: 'speaker', message: 'Candidat R-01. Vous êtes en retard. Ou en avance. Nous n’avons pas conservé l’heure.', tones: '2464', seconds: 5 } }, 3),
      sign('panneau-tests', 'TESTS DE QUALIFICATION', [19.915, 2.4, 6], 'west', [1.7, 0.24]),
      painted('zone-entretien', 'ENTRETIEN', [18.6, 3.2], [1.3, 0.26], '#ffd84d'),
      // The cheapest upgrade: on the floor, by the bin. It is also the only one in stock.
      { ...piece(structure, 'floppy', 'disquette-tete', 'Disquette « Hauteur de vue » (2,99, reconditionnée)', [17.5, 0.75], { color: '#d8a820', mechanism: { type: 'item', disk: { kind: 'system', label: 'TÊTE 2,99' } } }) },
      zone('zone-entretien-zia', 'Zone · devant ZIA', [18.4, 0.5, 4.4], [2, 1, 2.2]),
    );
  },
  reactions: [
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
      do: [set('tank-debout', true), { do: 'sound', cue: 'insert' }, { do: 'robot-mode', mode: 'tall', op: 'unlock' }, say('Amélioration installée : [2] ou le bouton en haut à gauche relève la tête.', 7),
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
    { id: 'frontiere', profile: 'floor-line', color: 'white', width: 0.06, style: 'dashed', points: [[6.4, 3.6], [17.2, 3.6]] },
    { id: 'cases-haut', profile: 'floor-line', color: 'white', width: 0.05, points: [[7.2, 7.6], [13.6, 7.6]] },
    ...[7.2, 8.8, 10.4, 12, 13.6].map((x, k) => ({ id: `case-bord-${k + 1}`, profile: 'floor-line', color: 'white', width: 0.05, points: [[x, 7.6], [x, 8.85]] })),
    { id: 'usure-accueil', profile: 'floor-line', style: 'steps', width: 0.5, strength: 0.5, points: [[7.5, 3], [9, 2.2], [11.9, 1.4]] },
  ],
} satisfies NiveauPart;
