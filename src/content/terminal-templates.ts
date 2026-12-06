import { NEW_TERMINAL_THEME, terminalsSchema, type TerminalProgram, type TerminalProgramInput } from './terminals';

/**
 * Models of terminal programs (docs/47 § 18). Choosing one in the Lab copies it into the room:
 * the copy is independent (editing it never changes the model, nor another copy) and remembers
 * the model it came from in `template`. Each model works alone — it names no memory, object or
 * clip of a room — and is a starting point the author completes: the messages it sends are the
 * requests a reaction of Automatiser will answer (`<id>-…`).
 */
export interface TerminalTemplate {
  readonly key: string;
  readonly label: string;
  readonly summary: string;
  readonly make: (id: string, entity: string, label?: string) => TerminalProgramInput;
}

/** What the author answers when creating a password terminal (or what a plain terminal had). */
export interface PasswordAsk {
  readonly prompt: string;
  readonly answers: readonly string[];
  readonly hint?: string | undefined;
  /** A plain terminal's own yes / no output turns on (what its links already wait for). */
  readonly output?: boolean;
}

/**
 * A password terminal (docs/48 § 6.5, U5): the question, the accepted answers, the hint. Accents
 * count as on a plain terminal (case and spaces do not). Once found, the terminal says so again
 * instead of asking; the room hears `<id>-ok`. The hint comes with the player's hint key (what is
 * typed during the question is an answer).
 */
export function passwordProgram(id: string, entity: string, label: string, ask: PasswordAsk): TerminalProgramInput {
  const answers = ask.answers.map(answer => answer.trim()).filter(Boolean);
  if (!answers.length) throw new Error('Au moins une réponse acceptée.');
  const solved = { var: 'solved', is: true } as const;
  return {
    id, entity, label, template: 'password', mode: 'hybrid', start: 'password', theme: NEW_TERMINAL_THEME,
    matching: { case: false, accents: true, spaces: false },
    variables: [{ id: 'solved', label: 'Mot de passe trouvé', kind: 'flag', initial: false, scope: 'terminal' }],
    dialogues: [{ id: 'password', label: 'Mot de passe', nodes: [
      { id: 'done', type: 'condition', if: solved, then: 'already', else: 'ask' },
      { id: 'ask', type: 'input', text: ask.prompt, accept: { accept: answers }, failText: 'Incorrect.', next: 'win' },
      { id: 'win', type: 'action', effects: [
        { do: 'set-var', var: 'solved', value: true },
        ...(ask.output ? [{ do: 'output', value: true } as const] : []),
        { do: 'send', message: `${id}-ok` },
        { do: 'print', text: 'Accès accordé.', as: 'system' },
      ] },
      { id: 'end', type: 'end' },
      { id: 'already', type: 'message', text: ['Accès déjà accordé.'], as: 'system' },
    ] }],
    hints: ask.hint ? [{ id: 'h1', level: 1, text: ask.hint, obsoleteIf: solved }] : [],
  };
}

const say = (id: string, text: string, extra: Record<string, unknown> = {}) => ({ id, text: [text], ...extra });

export const terminalTemplates: readonly TerminalTemplate[] = [
  {
    key: 'password', label: 'Mot de passe', summary: 'Une question, les réponses acceptées, un indice : la bonne réponse prévient la salle (et active la sortie d’un terminal à réponse).',
    make: (id, entity, label = 'Mot de passe') => passwordProgram(id, entity, label, { prompt: 'Mot de passe :', answers: ['changez-moi'] }),
  },
  {
    key: 'narrative', label: 'Terminal narratif', summary: 'Une IA qui parle : accueil, dialogue à choix, souvenirs qui évoluent.',
    make: (id, entity, label = 'Terminal narratif') => ({
      id, entity, label, template: 'narrative', mode: 'dialogue', start: 'talk', idleFace: 'neutral',
      greeting: [say('first', 'Oh… quelqu’un. Cela faisait longtemps.', { if: { count: 'visits', compare: 'equal', value: 1 }, face: 'surprised' }), say('again', 'Te revoilà.', { face: 'friendly' })],
      dialogues: [{ id: 'talk', label: 'Conversation', nodes: [
        { id: 'ask', type: 'choice', text: 'Que veux-tu savoir ?', choices: [
          { id: 'who', label: 'Qui es-tu ?', next: 'who' },
          { id: 'place', label: 'Où sommes-nous ?', next: 'place' },
          { id: 'bye', label: 'Au revoir.', next: 'bye' },
        ] },
        { id: 'who', type: 'message', text: ['J’étais l’assistante de ce laboratoire.', 'Je te l’ai dit : l’assistante du laboratoire.', 'Toujours la même, tu sais.'], repeat: 'evolve', face: 'thinking', next: 'ask' },
        { id: 'place', type: 'message', text: ['Un laboratoire abandonné. Le reste, tu le découvriras.'], face: 'concerned', next: 'ask' },
        { id: 'bye', type: 'message', text: ['À bientôt.'], face: 'happy' },
        { id: 'end', type: 'end' },
      ] }],
    }),
  },
  {
    key: 'computer', label: 'Terminal informatique', summary: 'Invite de commandes : help, ls, cat, whoami, commandes inconnues.',
    make: (id, entity, label = 'Terminal informatique') => ({
      id, entity, label, template: 'computer', mode: 'command', prompt: '$',
      greeting: [say('boot', 'SYS-OS 2.1 — tapez help.', { as: 'system' })],
      help: { mode: 'auto', names: ['help', 'aide', '?'] },
      unknown: [say('unknown', 'commande introuvable', { as: 'error' })],
      commands: [
        { id: 'ls', name: 'ls', aliases: ['dir'], description: 'liste les fichiers', responses: [say('files', 'journal.txt   notes.txt')] },
        { id: 'cat', name: 'cat', description: 'affiche un fichier', args: { min: 1, max: 1, values: ['journal.txt', 'notes.txt'], usage: 'cat <fichier>' },
          responses: [say('journal', 'Jour 12 : le système refuse toujours de redémarrer.', { if: { arg: 0, equals: 'journal.txt' } }), say('notes', 'Ne pas oublier : le code est sur le tableau.', { if: { arg: 0, equals: 'notes.txt' } })],
          argsText: 'cat : fichier introuvable' },
        { id: 'whoami', name: 'whoami', responses: [say('me', 'invité')] },
        { id: 'clear', name: 'clear', aliases: ['cls'], description: 'efface l’écran', responses: [{ id: 'reset', effects: [{ do: 'reset' }] }] },
      ],
    }),
  },
  {
    key: 'maintenance', label: 'Terminal de maintenance', summary: 'Statut, demande d’ouverture avec attente de confirmation, refus.',
    make: (id, entity, label = 'Terminal de maintenance') => ({
      id, entity, label, template: 'maintenance', mode: 'hybrid',
      greeting: [say('hello', 'Maintenance en ligne. Tapez help.', { face: 'neutral' })],
      help: { mode: 'mixed', text: 'MAINTENANCE — commandes disponibles :', names: ['help', 'aide', '?'] },
      commands: [
        { id: 'status', name: 'status', aliases: ['etat'], description: 'état de l’installation', responses: [say('status', 'Tous les systèmes répondent.')] },
        { id: 'open', name: 'open', aliases: ['ouvrir'], description: 'demande l’ouverture',
          responses: [{ id: 'request', text: ['Demande transmise.'], face: 'processing', effects: [{ do: 'send', message: `${id}-ouvrir` }],
            await: { message: `${id}-ouvert`, text: 'Confirmation : ouvert.', face: 'complete', timeout: 6, timeoutText: 'Aucune confirmation.' } }] },
        { id: 'close', name: 'close', aliases: ['fermer'], description: 'demande la fermeture', responses: [{ id: 'request', text: ['Demande transmise.'], effects: [{ do: 'send', message: `${id}-fermer` }] }] },
      ],
      inbound: [{ id: 'refused', on: { on: 'message', message: `${id}-refuse` }, strategy: 'append', response: say('refused', 'Demande refusée.', { as: 'error', face: 'error' }) }],
    }),
  },
  {
    key: 'security', label: 'Terminal de sécurité', summary: 'Authentification par mot de passe, tentatives limitées, verrouillage.',
    make: (id, entity, label = 'Terminal de sécurité') => ({
      id, entity, label, template: 'security', mode: 'auth', start: 'login',
      variables: [{ id: 'granted', label: 'Accès accordé', kind: 'flag', initial: false, scope: 'terminal' }],
      lockedText: 'Terminal verrouillé après trop d’essais.',
      dialogues: [{ id: 'login', label: 'Identification', nodes: [
        { id: 'already', type: 'condition', if: { var: 'granted', is: true }, then: 'welcome', else: 'password' },
        { id: 'password', type: 'input', text: 'Mot de passe :', accept: { accept: ['changez-moi'] }, failText: 'Refusé.', fail: 'count', next: 'ok' },
        { id: 'count', type: 'condition', if: { count: 'attempts', compare: 'at-least', value: 3 }, then: 'lock', else: 'password' },
        { id: 'lock', type: 'action', effects: [{ do: 'print', text: 'Trop d’essais : verrouillage.', as: 'error' }, { do: 'send', message: `${id}-alerte` }, { do: 'lock' }], next: 'stop' },
        { id: 'ok', type: 'action', effects: [{ do: 'set-var', var: 'granted', value: true }, { do: 'send', message: `${id}-acces` }, { do: 'face', face: 'complete' }], next: 'welcome' },
        { id: 'welcome', type: 'mode', mode: 'command', next: 'hello' },
        { id: 'hello', type: 'message', text: ['Accès accordé.'], as: 'system' },
        { id: 'stop', type: 'end' },
      ] }],
      commands: [{ id: 'logout', name: 'logout', description: 'ferme la session', responses: [{ id: 'bye', text: ['Session fermée.'], effects: [{ do: 'set-var', var: 'granted', value: false }, { do: 'close' }] }] }],
    }),
  },
  {
    key: 'archives', label: 'Terminal d’archives', summary: 'Lecture seule : menu d’entrées, lecture suivie d’une variable.',
    make: (id, entity, label = 'Archives') => ({
      id, entity, label, template: 'archives', mode: 'reading', start: 'index',
      variables: [{ id: 'read', label: 'Archives lues', kind: 'number', initial: 0, scope: 'terminal' }],
      dialogues: [{ id: 'index', label: 'Sommaire', nodes: [
        { id: 'menu', type: 'choice', text: 'ARCHIVES — choisissez une entrée.', choices: [
          { id: 'one', label: 'Entrée 1 — Mise en service', next: 'one' },
          { id: 'two', label: 'Entrée 2 — Incident', next: 'two' },
          { id: 'quit', label: 'Quitter', next: 'quit' },
        ] },
        { id: 'one', type: 'message', text: ['Mise en service du site. Tout fonctionnait.'], as: 'system', next: 'count' },
        { id: 'two', type: 'message', text: ['Incident : coupure générale. Cause inconnue.'], as: 'system', next: 'count' },
        { id: 'count', type: 'action', effects: [{ do: 'add-var', var: 'read', value: 1 }], next: 'menu' },
        { id: 'quit', type: 'action', effects: [{ do: 'close' }] },
      ] }],
    }),
  },
  {
    key: 'diagnostic', label: 'Terminal de diagnostic', summary: 'Mode diagnostic : tests successifs, rapport, réaction aux pannes.',
    make: (id, entity, label = 'Diagnostic') => ({
      id, entity, label, template: 'diagnostic', mode: 'diagnostic',
      greeting: [say('ready', 'Module de diagnostic prêt. Tapez test.', { as: 'system', face: 'analyzing' })],
      commands: [
        { id: 'test', name: 'test', aliases: ['diag'], description: 'lance les tests',
          responses: [{ id: 'run', text: ['Test en cours…'], face: 'processing', effects: [{ do: 'send', message: `${id}-test` }],
            await: { message: `${id}-ok`, text: 'Tous les tests sont passés.', face: 'complete', timeout: 5, timeoutText: 'Test sans réponse : vérifiez le câblage.' } }] },
        { id: 'report', name: 'rapport', aliases: ['report'], description: 'dernier rapport', responses: [say('report', 'Aucune panne enregistrée.', { if: { received: `${id}-ok` } }), say('none', 'Aucun test lancé.')] },
      ],
      inbound: [{ id: 'fault', on: { on: 'message', message: `${id}-panne` }, strategy: 'notify', priority: 5, response: say('fault', 'Panne signalée.', { as: 'error', face: 'alert' }) }],
    }),
  },
  {
    key: 'faulty', label: 'Terminal défectueux', summary: 'Réponses brouillées, aide incomplète, une commande qui finit par répondre.',
    make: (id, entity, label = 'Terminal défectueux') => ({
      id, entity, label, template: 'faulty', mode: 'command',
      greeting: [say('glitch', 'ERR▒R… mém▒ire c▒rrompue', { as: 'error', face: 'error' })],
      help: { mode: 'partial', names: ['help', 'aide', '?'] },
      unknown: [{ id: 'noise', repeat: 'random', text: ['▒▒▒ ?', 'inc▒nnu', '… … …'], as: 'error' }],
      commands: [
        { id: 'reboot', name: 'reboot', description: 'redémarre', responses: [{ id: 'try', repeat: 'evolve', text: ['Redémarrage… échec.', 'Redémarrage… échec.', 'Redémarrage… réussi. Bonjour.'], effects: [] }] },
        { id: 'log', name: 'log', description: 'journal', responses: [say('log', 'L▒ code est ▒ 4 chi▒fres.')] },
      ],
    }),
  },
  {
    key: 'equipment', label: 'Contrôle d’équipement', summary: 'Allumer, éteindre, régler : des demandes confirmées par Automatiser.',
    make: (id, entity, label = 'Contrôle d’équipement') => ({
      id, entity, label, template: 'equipment', mode: 'hybrid',
      greeting: [say('hello', 'Pupitre de contrôle. Commandes : on, off, etat.', { as: 'system' })],
      commands: [
        { id: 'on', name: 'on', aliases: ['allumer'], description: 'met l’équipement en marche',
          responses: [{ id: 'request', text: ['Mise en marche demandée.'], effects: [{ do: 'send', message: `${id}-marche` }], await: { message: `${id}-en-marche`, text: 'Équipement en marche.', timeout: 5, timeoutText: 'L’équipement ne répond pas.' } }] },
        { id: 'off', name: 'off', aliases: ['eteindre'], description: 'arrête l’équipement',
          responses: [{ id: 'request', text: ['Arrêt demandé.'], effects: [{ do: 'send', message: `${id}-arret` }], await: { message: `${id}-arrete`, text: 'Équipement arrêté.', timeout: 5, timeoutText: 'L’équipement ne répond pas.' } }] },
        { id: 'state', name: 'etat', aliases: ['status'], description: 'état connu', responses: [say('on', 'En marche.', { if: { received: `${id}-en-marche` } }), say('unknown', 'État inconnu.')] },
      ],
    }),
  },
  {
    key: 'riddle', label: 'Énigme textuelle', summary: 'Une question, une réponse libre, des indices progressifs.',
    make: (id, entity, label = 'Énigme') => ({
      id, entity, label, template: 'riddle', mode: 'hybrid', start: 'riddle',
      variables: [{ id: 'solved', label: 'Énigme résolue', kind: 'flag', initial: false, scope: 'terminal' }],
      dialogues: [{ id: 'riddle', label: 'Énigme', nodes: [
        { id: 'done', type: 'condition', if: { var: 'solved', is: true }, then: 'already', else: 'ask' },
        { id: 'ask', type: 'input', text: 'Je parle sans bouche et j’entends sans oreilles. Qui suis-je ?', accept: { match: 'keywords', accept: ['echo'] }, failText: 'Non. Tapez indice si besoin.', next: 'win' },
        { id: 'win', type: 'action', effects: [{ do: 'set-var', var: 'solved', value: true }, { do: 'send', message: `${id}-resolue` }, { do: 'face', face: 'proud' }, { do: 'print', text: 'Exact !', as: 'terminal' }] },
        { id: 'end', type: 'end' },
        { id: 'already', type: 'message', text: ['Vous avez déjà trouvé.'] },
      ] }],
      commands: [{ id: 'hint', name: 'indice', aliases: ['hint'], description: 'un indice', responses: [{ id: 'hint', effects: [{ do: 'hint' }] }] }],
      hints: [
        { id: 'h1', level: 1, text: 'Pensez aux montagnes.', obsoleteIf: { var: 'solved', is: true } },
        { id: 'h2', level: 3, text: 'Il répète ce que vous dites.', afterAttempts: 2, obsoleteIf: { var: 'solved', is: true } },
        { id: 'h3', level: 6, text: 'La réponse est « écho ».', afterAttempts: 4, obsoleteIf: { var: 'solved', is: true } },
      ],
    }),
  },
];

/** A fresh program from a model (validated: the copy is independent of the model and of other copies). */
export function fromTemplate(key: string, id: string, entity: string, label?: string): TerminalProgram {
  const template = terminalTemplates.find(item => item.key === key);
  if (!template) throw new Error(`Modèle de terminal inconnu : ${key}`);
  // A new terminal takes today's look (docs/50); a model may still choose its own.
  return terminalsSchema.parse([{ theme: NEW_TERMINAL_THEME, ...structuredClone(template.make(id, entity, label)) }])[0]!;
}

/** An independent copy of a program under a new id (and entity): ids inside stay, they are local to it. */
export function duplicateProgram(program: TerminalProgram, id: string, entity: string): TerminalProgram {
  return terminalsSchema.parse([{ ...structuredClone(program), id, entity, label: `${program.label} (copie)` }])[0]!;
}
