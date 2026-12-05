import { createClosedRoom } from './room-builder';
import { roomSchema, type Room } from './room';

/**
 * Programmable terminals (docs/47, ADR 0088): the scene the Lab, the tests and the guide share.
 *
 * North-west, the maintenance console (an AGI-R console with a program): commands, HELP that grows
 * with the floppy, a secret command written on the west poster, answers that depend on the door,
 * progressive hints, a dialogue with choices and faces. North-east, the maintenance door: only
 * Automatiser moves it — the console sends a request, a reaction checks the authorisation, opens
 * the door, then confirms; the console says « open » only on that confirmation. Centre, a plate
 * the console notices even when nobody uses it. East, the archives terminal: it sends its report
 * to the console (a message) and leaves a variable shared by the whole game.
 */
export function terminalsLabRoom(): Room {
  const shell = createClosedRoom('terminals-lab', 'Terminaux programmables', { width: 8, depth: 6, height: 2.6 });
  const say = (id: string, text: string, extra: Record<string, unknown> = {}) => ({ id, text: [text], ...extra });
  return roomSchema.parse({
    ...shell,
    spawn: [0, 0, 1.8],
    lighting: { ambient: 1.1, sun: false },
    entities: [
      ...shell.entities,
      { id: 'console-main', label: 'Console de maintenance', position: [-1.6, 0.25, -2.7], size: [0.5, 0.5, 0.32], color: '#9aa63a', solid: true,
        mechanism: {
          type: 'ai-console', power: true, idle: 'neutral', accepts: ['maint-disk'],
          faces: ['neutral', 'happy', 'friendly', 'thinking', 'concerned', 'alert', 'complete', 'error', 'surprised', 'curious', 'talk-a', 'talk-o', 'talk-closed', 'blink', 'listening', 'sleepy'],
        } },
      { id: 'maint-door', label: 'Porte de maintenance', position: [1.6, 0.5, -2.9], size: [1, 1, 0.13], color: '#dd8050', solid: true,
        mechanism: { type: 'door', travel: [0, 0.95, 0] } },
      { id: 'door-lamp', label: 'Voyant de la porte', position: [2.3, 1.15, -2.9], size: [0.16, 0.14, 0.16], color: '#7ee0a1', solid: false, mechanism: { type: 'lamp' } },
      { id: 'center-plate', label: 'Plaque centrale', position: [0, 0.02, -0.4], size: [0.6, 0.04, 0.6], color: '#8a5a5a', solid: false, mechanism: { type: 'plate' } },
      { id: 'archive-term', label: 'Terminal des archives', position: [3.4, 0.32, 0.6], size: [0.4, 0.38, 0.22], color: '#eeae61', solid: true,
        mechanism: { type: 'terminal', prompt: 'Archives (lecture seule).', answers: ['archives'] } },
      { id: 'maint-disk', label: 'Disquette « Maintenance »', position: [2.2, 0.01, 1.6], size: [0.12, 0.02, 0.12], color: '#3a6fd8', solid: false,
        mechanism: { type: 'item', disk: { kind: 'access', label: 'Maintenance', text: 'Profil de maintenance chargé.', face: 'happy' } } },
      { id: 'poster', label: 'Affiche « Procédure »', position: [-3.92, 1.2, 0.2], size: [0.02, 0.6, 0.9], color: '#f2e6c8', solid: false,
        mechanism: { type: 'decal', facing: '+x', content: 'text', text: 'PROCÉDURE DE SECOURS\nmot de passe :\nAURORE', clue: true } },
    ],
    links: [],
    memories: [
      { id: 'access', label: 'Accès de maintenance', kind: 'flag' },
      { id: 'door-power', label: 'Porte alimentée', kind: 'flag', initial: true },
      { id: 'door-open', label: 'Porte ouverte', kind: 'flag' },
    ],
    reactions: [
      { id: 'door-request', label: 'Demande d’ouverture', group: 'Porte de maintenance', when: [{ on: 'message', message: 'porte-demande' }],
        do: [{ do: 'if', if: { mode: 'all', terms: [{ memory: 'access', is: true }, { memory: 'door-power', is: true }] },
          then: [{ do: 'set', entity: 'maint-door', input: 'in', value: true }, { do: 'set', entity: 'door-lamp', input: 'in', value: true },
            { do: 'wait', seconds: 1 }, { do: 'set-memory', memory: 'door-open', value: true }, { do: 'send', message: 'porte-ouverte' }],
          else: [{ do: 'send', message: 'porte-refusee' }] }] },
      { id: 'door-close', label: 'Fermeture', group: 'Porte de maintenance', when: [{ on: 'message', message: 'porte-fermer' }],
        do: [{ do: 'set', entity: 'maint-door', input: 'in', value: false }, { do: 'wait', seconds: 1 }, { do: 'set', entity: 'door-lamp', input: 'in', value: false },
          { do: 'set-memory', memory: 'door-open', value: false }, { do: 'send', message: 'porte-fermee' }] },
      { id: 'disk-inserted', label: 'Disquette de maintenance', group: 'Disquette', when: [{ on: 'turns-on', entity: 'console-main' }],
        do: [{ do: 'set-memory', memory: 'access', value: true }, { do: 'terminal', terminal: 'maintenance', op: 'enable-command', target: 'diag' },
          { do: 'send', message: 'disquette-maintenance' }] },
    ],
    terminals: [
      {
        id: 'maintenance', entity: 'console-main', label: 'Maintenance', template: 'maintenance', mode: 'hybrid', idleFace: 'neutral',
        help: { mode: 'mixed', text: 'TERMINAL DE MAINTENANCE — SECTEUR 3' },
        greeting: [
          say('first', 'Bonjour R-01. Je suis le terminal de maintenance. Tapez help.', { if: { count: 'visits', compare: 'equal', value: 1 }, face: 'happy', priority: 10 }),
          say('again', 'Bon retour, R-01.', { face: 'friendly' }),
        ],
        unknown: [say('unknown', 'Commande inconnue. Tapez help pour la liste.', { as: 'error', face: 'curious' })],
        commands: [
          { id: 'status', name: 'status', aliases: ['etat'], description: 'État de la porte',
            responses: [say('open', 'Porte : ouverte.', { if: { memory: 'door-open', is: true } }), say('closed', 'Porte : fermée. Alimentation : présente.', { if: { memory: 'door-power', is: true } }),
              say('unpowered', 'Porte : fermée, hors tension.')] },
          { id: 'open', name: 'open', aliases: ['ouvrir'], description: 'Demander l’ouverture de la porte',
            responses: [
              say('already', 'La porte est déjà ouverte.', { if: { memory: 'door-open', is: true }, priority: 30 }),
              say('unpowered', 'Porte hors tension.', { if: { memory: 'door-power', is: false }, priority: 20, face: 'concerned' }),
              say('request', 'Demande d’ouverture transmise.', { if: { memory: 'access', is: true }, priority: 10, face: 'thinking',
                effects: [{ do: 'send', message: 'porte-demande' }],
                await: { message: 'porte-ouverte', text: 'Confirmation : la porte est ouverte.', face: 'complete', timeout: 6, timeoutText: 'Aucune confirmation de la porte.' } }),
            ],
            otherwise: say('denied', 'Accès refusé : autorisation de maintenance requise.', { face: 'concerned' }) },
          { id: 'close', name: 'close', aliases: ['fermer'], description: 'Fermer la porte',
            responses: [say('closing', 'Fermeture demandée.', { effects: [{ do: 'send', message: 'porte-fermer' }], await: { message: 'porte-fermee', text: 'La porte est fermée.', timeout: 6 } })] },
          { id: 'login', name: 'login', description: 'S’identifier', responses: [{ id: 'go', goto: { dialogue: 'login' } }] },
          { id: 'diag', name: 'diag', aliases: ['diagnostic'], description: 'Diagnostic des équipements', enabled: false,
            lockedText: 'Diagnostic verrouillé : insérez la disquette de maintenance.',
            responses: [say('report', 'Diagnostic : porte alimentée, plaque centrale fonctionnelle, archives en ligne.', { face: 'complete' })] },
          { id: 'aurore', name: 'aurore', help: 'hidden', description: 'Secret : le mot de passe de l’affiche ouest.',
            responses: [say('secret', 'Protocole Aurore reconnu. Autorisation de maintenance accordée.', { face: 'surprised',
              effects: [{ do: 'set-memory', memory: 'access', value: true }, { do: 'unlock-hint', hint: 'method' }] })] },
          { id: 'hint', name: 'indice', aliases: ['hint'], description: 'Demander un indice', responses: [{ id: 'next', effects: [{ do: 'hint' }] }] },
          { id: 'logs', name: 'logs', aliases: ['journal'], description: 'Journal du secteur',
            responses: [{ id: 'entries', repeat: 'evolve', text: ['Journal 1 : coupure de courant au secteur 3.', 'Journal 2 : la procédure de secours est affichée à l’ouest.', 'Fin du journal.'] }] },
          { id: 'talk', name: 'parler', aliases: ['talk'], description: 'Converser avec le terminal', responses: [{ id: 'go', goto: { dialogue: 'welcome' } }] },
          { id: 'archives', name: 'archives', description: 'Rapport des archives',
            responses: [say('read', 'Les archives m’ont transmis leur rapport : trois entrées.', { if: { var: 'archives-read', is: true } }), say('none', 'Aucune donnée des archives.')] },
          // A picture on the console's screen: the player's view turns to face it (docs/47 § 13).
          { id: 'plan', name: 'plan', aliases: ['carte'], description: 'Plan du secteur à l’écran',
            responses: [say('shown', 'Plan du secteur affiché à l’écran.', { effects: [{ do: 'image', image: 'map' }] })] },
          { id: 'clear', name: 'effacer', aliases: ['clear'], description: 'Effacer l’écran',
            responses: [say('cleared', 'Écran effacé.', { effects: [{ do: 'image', image: null }] })] },
        ],
        dialogues: [
          { id: 'welcome', label: 'Accueil', group: 'Conversation', nodes: [
            { id: 'ask', type: 'message', text: ['Que voulez-vous savoir ?'], face: 'happy' },
            { id: 'menu', type: 'choice', choices: [
              { id: 'who', label: 'Qui es-tu ?', next: 'who' },
              { id: 'door', label: 'Et la porte ?', next: 'door' },
              { id: 'bye', label: 'Rien, merci.', next: 'bye' },
            ] },
            { id: 'who', type: 'message', text: ['Je surveille ce secteur depuis la coupure. Je préserve ce qui reste.'], face: 'thinking', next: 'menu' },
            { id: 'door', type: 'condition', if: { memory: 'door-open', is: true }, then: 'door-open', else: 'door-shut' },
            { id: 'door-open', type: 'message', text: ['La porte est ouverte.'], face: 'happy', next: 'menu' },
            { id: 'door-shut', type: 'message', text: ['La porte est verrouillée. Il faut une autorisation.'], face: 'concerned', next: 'menu' },
            { id: 'bye', type: 'message', text: ['À bientôt, R-01.'], face: 'friendly' },
            { id: 'done', type: 'end' },
          ] },
          { id: 'login', label: 'Identification', group: 'Sécurité', nodes: [
            { id: 'password', type: 'input', text: 'Mot de passe :', accept: { accept: ['aurore'] }, failText: 'Mot de passe incorrect.',
              effects: [{ do: 'set-memory', memory: 'access', value: true }] },
            { id: 'granted', type: 'message', text: ['Autorisation accordée.'], face: 'complete' },
          ] },
        ],
        hints: [
          { id: 'orient', puzzle: 'Porte de maintenance', level: 1, text: 'La porte obéit à ce terminal, mais il lui faut une autorisation.', obsoleteIf: { memory: 'door-open', is: true } },
          { id: 'where', puzzle: 'Porte de maintenance', level: 2, text: 'Une affiche du mur ouest donne un mot de passe.', afterAttempts: 1, obsoleteIf: { memory: 'door-open', is: true } },
          { id: 'method', puzzle: 'Porte de maintenance', level: 4, locked: true, text: 'Autorisé : tapez open.', obsoleteIf: { memory: 'door-open', is: true } },
          { id: 'solution', puzzle: 'Porte de maintenance', level: 6, text: 'login, puis AURORE, puis open.', afterAttempts: 4, obsoleteIf: { memory: 'door-open', is: true } },
        ],
        inbound: [
          { id: 'plate', label: 'Mouvement sur la plaque', on: { on: 'turns-on', entity: 'center-plate' }, strategy: 'notify', cooldown: 5,
            response: say('moved', 'Mouvement détecté sur la plaque centrale.', { face: 'alert', effects: [{ do: 'sound', cue: 'detect' }] }) },
          { id: 'report', label: 'Rapport des archives', on: { on: 'message', message: 'archives-transfert' }, strategy: 'store', priority: 2,
            response: say('report', 'Rapport des archives reçu : trois entrées.') },
          { id: 'refused', label: 'Porte refusée', on: { on: 'message', message: 'porte-refusee' }, strategy: 'append',
            response: say('refused', 'La porte a refusé l’ouverture (sécurité).', { face: 'error' }) },
          { id: 'disk', label: 'Disquette insérée', on: { on: 'message', message: 'disquette-maintenance' }, strategy: 'interrupt', priority: 5,
            response: say('disk', 'Disquette de maintenance détectée : diagnostic disponible.', { face: 'surprised' }) },
        ],
        variables: [{ id: 'archives-read', label: 'Archives lues', kind: 'flag', scope: 'game' }],
        approach: { distance: 0.55 },
      },
      {
        id: 'archives', entity: 'archive-term', label: 'Archives', template: 'archives', mode: 'reading', start: 'index',
        greeting: [say('hello', 'ARCHIVES DU SECTEUR 3 — LECTURE SEULE', { as: 'system' })],
        dialogues: [
          { id: 'index', label: 'Sommaire', nodes: [
            { id: 'menu', type: 'choice', text: 'Sommaire :', choices: [
              { id: 'report', label: 'Lire le rapport de coupure', next: 'report' },
              { id: 'send', label: 'Transmettre le rapport à la maintenance', next: 'send' },
              { id: 'quit', label: 'Quitter', next: 'quit' },
            ] },
            { id: 'report', type: 'message', text: ['Coupure à 03:12. Trois portes verrouillées. La console de maintenance garde la procédure.'], next: 'menu' },
            { id: 'send', type: 'action', effects: [{ do: 'send', message: 'archives-transfert' }, { do: 'set-var', var: 'archives-read', value: true }, { do: 'print', text: 'Rapport transmis à la maintenance.' }], next: 'menu' },
            { id: 'quit', type: 'end' },
          ] },
        ],
        variables: [{ id: 'archives-read', label: 'Archives lues', kind: 'flag', scope: 'game' }],
      },
    ],
    terminalScenarios: [
      { id: 'door-opening', label: 'Ouverture de la porte de maintenance', terminal: 'maintenance',
        steps: [
          { do: 'connect' },
          { do: 'type', text: 'open' }, { do: 'expect-text', contains: 'Accès refusé' },
          { do: 'signal', entity: 'access', value: true },
          { do: 'type', text: 'open' }, { do: 'expect-sent', message: 'porte-demande' }, { do: 'expect-text', contains: 'En attente de confirmation' },
          { do: 'message', message: 'porte-ouverte' }, { do: 'expect-text', contains: 'Confirmation : la porte est ouverte' },
        ] },
      { id: 'secret-help', label: 'La commande secrète n’est pas dans HELP', terminal: 'maintenance',
        steps: [
          { do: 'connect' }, { do: 'type', text: 'help' }, { do: 'expect-text', contains: 'open' }, { do: 'expect-text', contains: 'aurore', not: true },
          { do: 'expect-text', contains: '[VERROUILLÉ]' },
          { do: 'type', text: 'AURORE' }, { do: 'expect-memory', memory: 'access', value: true },
        ] },
    ],
  });
}
