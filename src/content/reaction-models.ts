import { CLERK_GESTURES, type ClerkGesture } from './clerk-gestures';
import type { Entity } from './room';
import type { Memory, Reaction, Step, Term } from './reactions';
import { commandedInputs } from './reactions';
import { commandableInputs, detects, freshId, isInteractive, reactionObjects, roomIds, type ReactionRoom } from './reaction-words';

/**
 * Models of puzzles (docs/45 § 11.3): each one writes real reactions and memories, nothing
 * hidden, with the objects of the room it found suitable (the selection first). The author then
 * changes them in the card like any other. A closed list of the repository, not code in a room.
 */
type Need = 'command' | 'sensor' | 'target' | 'hunter' | 'clerk';
/** `prefer`: kinds of objects tried first (a « Porte » slot takes a door before a lamp); `near`: the slot whose object it should be beside (absent: the first one). */
interface Slot { readonly key: string; readonly need: Need; readonly label: string; readonly prefer?: readonly string[]; readonly near?: string }
export interface ReactionModel {
  readonly id: string;
  readonly label: string;
  readonly hint: string;
  readonly slots: readonly Slot[];
  build(objects: Readonly<Record<string, Pick<Entity, 'id' | 'label' | 'position'>>>, fresh: (base: string) => string): { reactions: Reaction[]; memories: Memory[] };
}

const fits: Readonly<Record<Need, (room: ReactionRoom, entity: Entity) => boolean>> = {
  command: (_room, entity) => isInteractive(entity),
  sensor: (_room, entity) => detects(entity),
  clerk: (_room, entity) => entity.mechanism?.type === 'clerk',
  hunter: (_room, entity) => entity.slime?.temper === 'hunter',
  target: (room, entity) => commandableInputs(room, entity).some(([input, type]) => input === 'in' && type === 'boolean'),
};
const needNames: Readonly<Record<Need, string>> = {
  command: 'une commande du joueur (interrupteur, bouton, levier…)',
  sensor: 'un capteur (plaque, zone, caméra…)',
  clerk: 'un guichet CLERK',
  hunter: 'un slime réglé en « Chasseur »',
  target: 'un objet à commander (porte, lampe, lumière…) dont l’entrée n’est pas déjà reliée',
};
const doors = ['door', 'exit'];
const lights = ['lamp', 'light'];
/** What a hand or a head presses: a crate is « actionnée » too, but is no key. */
const keys = ['timed-button', 'step-button', 'switch', 'lever'];
const zones = ['zone'];
/** Seconds of the timed run, before the author changes them. */
const RUN_SECONDS = 20;
/** The four keys of the Simon. */
const SIMON = ['a', 'b', 'c', 'd'] as const;
const on = (entity: string): Step => ({ do: 'set', entity, input: 'in', value: true });
const off = (entity: string): Step => ({ do: 'set', entity, input: 'in', value: false });

export const reactionModels: readonly ReactionModel[] = [
  {
    id: 'button-door', label: 'Un bouton ouvre une porte', hint: 'La porte s’ouvre et le reste.',
    slots: [{ key: 'command', need: 'command', label: 'Bouton' }, { key: 'target', need: 'target', label: 'Porte', prefer: doors }],
    build: (o, fresh) => ({ memories: [], reactions: [
      { id: fresh(`ouvrir-${o.target!.label}`), label: `Ouvrir ${o.target!.label}`, when: [{ on: 'activated', entity: o.command!.id }], do: [on(o.target!.id)], rerun: 'ignore' },
    ] }),
  },
  {
    id: 'toggle', label: 'Un interrupteur va-et-vient', hint: 'Chaque appui inverse l’objet commandé.',
    slots: [{ key: 'command', need: 'command', label: 'Interrupteur' }, { key: 'target', need: 'target', label: 'Objet commandé', prefer: lights }],
    build: (o, fresh) => ({ memories: [], reactions: [
      { id: fresh(`basculer-${o.target!.label}`), label: `Basculer ${o.target!.label}`, when: [{ on: 'activated', entity: o.command!.id }], do: [{ do: 'toggle', entity: o.target!.id, input: 'in' }], rerun: 'ignore' },
    ] }),
  },
  {
    id: 'timed-door', label: 'Une porte ouverte 5 secondes', hint: 'Ouvrir, attendre, fermer ; un nouvel appui recommence l’attente.',
    slots: [{ key: 'command', need: 'command', label: 'Bouton' }, { key: 'target', need: 'target', label: 'Porte', prefer: doors }],
    build: (o, fresh) => ({ memories: [], reactions: [
      { id: fresh(`porte-temporisee-${o.target!.label}`), label: `Ouvrir ${o.target!.label} 5 s`, when: [{ on: 'activated', entity: o.command!.id }], do: [on(o.target!.id), { do: 'wait', seconds: 5 }, off(o.target!.id)], rerun: 'restart' },
    ] }),
  },
  {
    id: 'count-presses', label: 'Trois appuis ouvrent', hint: 'Une mémoire compte les appuis ; à trois, la porte s’ouvre.',
    slots: [{ key: 'command', need: 'command', label: 'Bouton' }, { key: 'target', need: 'target', label: 'Porte', prefer: doors }],
    build: (o, fresh) => {
      const memory = fresh('appuis');
      return {
        memories: [{ id: memory, label: 'Appuis', kind: 'counter', min: 0, max: 3, initial: 0 }],
        reactions: [
          { id: fresh('compter-appuis'), label: 'Compter les appuis', group: 'Appuis', when: [{ on: 'activated', entity: o.command!.id }], do: [{ do: 'add-memory', memory, value: 1 }], rerun: 'ignore' },
          { id: fresh('trois-appuis'), label: 'Trois appuis', group: 'Appuis', when: [{ on: 'memory-reaches', memory, compare: 'equal', value: 3 }],
            do: [on(o.target!.id), { do: 'sound', cue: 'success' }], rerun: 'ignore' },
        ],
      };
    },
  },
  {
    id: 'in-order', label: 'Trois boutons dans l’ordre', hint: 'Le bon ordre ouvre ; une erreur fait tout recommencer.',
    slots: [{ key: 'a', need: 'command', label: 'Premier' }, { key: 'b', need: 'command', label: 'Deuxième' }, { key: 'c', need: 'command', label: 'Troisième' },
      { key: 'target', need: 'target', label: 'Porte', prefer: doors }],
    build: (o, fresh) => {
      const memory = fresh('ordre');
      // Once solved, the buttons do nothing more.
      const open = { mode: 'all' as const, terms: [{ memory, compare: 'at-most' as const, value: 2 }] };
      const press = (key: string, rank: number, right: Step[]): Reaction => ({
        id: fresh(`ordre-${rank}`), label: `${rank} : ${o[key]!.label}`.slice(0, 60), group: 'Ordre', when: [{ on: 'activated', entity: o[key]!.id }], if: open, rerun: 'ignore',
        do: rank === 1 ? right : [{ do: 'if', if: { mode: 'all', terms: [{ memory, compare: 'equal', value: rank - 1 }] }, then: right,
          else: [{ do: 'set-memory', memory, value: 0 }, { do: 'sound', cue: 'error' }] }],
      });
      return {
        memories: [{ id: memory, label: 'Ordre des boutons', kind: 'counter', min: 0, max: 3, initial: 0 }],
        reactions: [
          press('a', 1, [{ do: 'set-memory', memory, value: 1 }]),
          press('b', 2, [{ do: 'set-memory', memory, value: 2 }]),
          press('c', 3, [{ do: 'set-memory', memory, value: 3 }, on(o.target!.id), { do: 'sound', cue: 'success' }]),
        ],
      };
    },
  },
  {
    id: 'timed-run', label: 'Une course chronométrée', hint: '« 3, 2, 1, GO ! » au départ, le temps restant à l’écran. L’arrivée rejointe avant la fin ouvre la porte. Trop tard, on reprend au départ.',
    slots: [{ key: 'start', need: 'sensor', label: 'Départ', prefer: zones }, { key: 'finish', need: 'sensor', label: 'Arrivée', prefer: zones }, { key: 'target', need: 'target', label: 'Porte', prefer: doors }],
    build: (o, fresh) => {
      const state = fresh('etape-de-la-course'), left = fresh('temps-restant'), group = 'Course';
      const is = (step: string) => ({ memory: state, step });
      const running = { mode: 'all' as const, terms: [is('en course')] };
      const say = (text: string, seconds = 2): Step => ({ do: 'say', text, seconds });
      const go = (value: string): Step => ({ do: 'set-memory', memory: state, value });
      // The player sees the time left while it is above zero: nothing on the screen before « GO ! » nor after the run.
      const time = (value: number): Step => ({ do: 'set-memory', memory: left, value });
      const count = (text: string): Step => ({ do: 'say', text, seconds: 0.8, style: 'big' });
      return {
        memories: [
          { id: state, label: 'Course', kind: 'steps', values: ['attente', 'en course', 'gagnée'] },
          { id: left, label: 'Temps restant', kind: 'counter', min: 0, max: 999, initial: 0, hud: 'seconds' },
        ],
        reactions: [
          { id: fresh('course-depart'), label: 'Course : départ', group, when: [{ on: 'turns-on', entity: o.start!.id }], if: { mode: 'all', terms: [is('attente')] }, rerun: 'ignore', do: [
            ...['3', '2', '1'].flatMap((digit): Step[] => [count(digit), { do: 'sound', cue: 'lamp' }, { do: 'wait', seconds: 0.8 }]),
            // Left too early: nothing starts, the mark is there to be taken again.
            { do: 'if', if: { mode: 'all', terms: [{ entity: o.start!.id, is: true }] }, then: [time(RUN_SECONDS), go('en course'), { do: 'sound', cue: 'success' }, count('GO !')], else: [say('Faux départ : revenez sur la marque.')] },
          ] },
          { id: fresh('course-temps'), label: 'Course : une seconde passe', group, when: [{ on: 'every', seconds: 1 }], if: running, rerun: 'ignore', do: [{ do: 'add-memory', memory: left, value: -1 }] },
          { id: fresh('course-bientot-fini'), label: 'Course : les trois dernières secondes', group, when: [3, 2, 1].map(value => ({ on: 'memory-reaches' as const, memory: left, compare: 'at-most' as const, value })), if: running, rerun: 'ignore',
            do: [{ do: 'sound', cue: 'detect' }] },
          { id: fresh('course-perdue'), label: 'Course : temps écoulé', group, when: [{ on: 'memory-reaches', memory: left, compare: 'at-most', value: 0 }], if: running, rerun: 'ignore',
            do: [go('attente'), { do: 'sound', cue: 'error' }, say('Temps écoulé. Reprenez au départ.', 3)] },
          { id: fresh('course-arrivee'), label: 'Course : arrivée', group, when: [{ on: 'turns-on', entity: o.finish!.id }], if: running, rerun: 'ignore',
            do: [go('gagnée'), time(0), on(o.target!.id), { do: 'sound', cue: 'success' }, say('Arrivée !', 3)] },
        ],
      };
    },
  },
  {
    id: 'simon', label: 'Un Simon à quatre touches', hint: 'Quatre lampes montrent une suite tirée au hasard, à refaire avec quatre boutons ; elle s’allonge de 2 à 4, puis la porte s’ouvre.',
    slots: [
      ...SIMON.map((key, index): Slot => ({ key, need: 'command', label: `Bouton ${index + 1}`, prefer: keys })),
      ...SIMON.map((key, index): Slot => ({ key: `lamp-${key}`, need: 'target', label: `Lampe ${index + 1}`, prefer: lights, near: key })),
      { key: 'target', need: 'target', label: 'Porte', prefer: doors },
    ],
    build: (o, fresh) => {
      const state = fresh('simon-etat'), length = fresh('simon-longueur'), rank = fresh('simon-rang'), group = 'Simon';
      const notes = SIMON.map((_, index) => fresh(`simon-note-${index + 1}`));
      const show = fresh('simon-montre'), begin = fresh('simon-nouvelle-suite'), right = fresh('simon-juste'), wrong = fresh('simon-faux');
      const flash = SIMON.map((_, index) => fresh(`simon-eclat-${index + 1}`));
      const is = (step: string) => ({ memory: state, step });
      const equal = (memory: string, value: number) => ({ memory, compare: 'equal' as const, value });
      const put = (memory: string, value: number | string): Step => ({ do: 'set-memory', memory, value });
      const wait = (seconds: number): Step => ({ do: 'wait', seconds });
      const when = (terms: Term[], then: Step[], other?: Step[]): Step => ({ do: 'if', if: { mode: 'all', terms }, then, ...(other ? { else: other } : {}) });
      const call = (reaction: string, waits = false): Step => ({ do: 'call', reaction, ...(waits ? { wait: true } : {}) });
      return {
        memories: [
          { id: state, label: 'Simon', kind: 'steps', values: ['attend', 'montre', 'écoute', 'gagné'] },
          { id: length, label: 'Simon : longueur de la suite', kind: 'counter', min: 2, max: SIMON.length, initial: 2 },
          { id: rank, label: 'Simon : touches justes', kind: 'counter', min: 0, max: SIMON.length, initial: 0 },
          ...notes.map((id, index): Memory => ({ id, label: `Simon : touche ${index + 1} de la suite`, kind: 'counter', min: 1, max: SIMON.length, initial: 1 })),
        ],
        reactions: [
          ...SIMON.map((key, index): Reaction => ({ id: fresh(`simon-touche-${index + 1}`), label: `Simon : bouton ${index + 1}`, group, when: [{ on: 'activated', entity: o[key]!.id }], rerun: 'ignore', do: [
            // The first press only asks for a sequence.
            when([is('attend')], [call(begin)], [when([is('écoute')], [call(flash[index]!),
              { do: 'choose', by: 'first', cases: notes.map((note, at) => ({ if: { mode: 'all' as const, terms: [equal(rank, at), equal(note, index + 1)] }, steps: [{ do: 'add-memory' as const, memory: rank, value: 1 }, call(right)] })), else: [call(wrong)] }])]),
          ] })),
          { id: begin, label: 'Bloc Simon : nouvelle suite', group, when: [], rerun: 'ignore', do: [put(state, 'montre'), put(length, 2), ...notes.map((memory): Step => ({ do: 'calc', memory, a: { random: [1, SIMON.length] } })), call(show)] },
          { id: show, label: 'Bloc Simon : montrer la suite', group, when: [], rerun: 'restart', do: [put(state, 'montre'), put(rank, 0), wait(1),
            ...notes.map((note, at) => when([{ memory: length, compare: 'at-least', value: at + 1 }], [
              { do: 'choose', by: 'first', cases: flash.map((reaction, index) => ({ if: { mode: 'all' as const, terms: [equal(note, index + 1)] }, steps: [call(reaction, true)] })) }, wait(0.2)])),
            put(state, 'écoute')] },
          ...SIMON.map((key, index): Reaction => ({ id: flash[index]!, label: `Bloc Simon : lampe ${index + 1}`, group, when: [], rerun: 'restart', do: [on(o[`lamp-${key}`]!.id), { do: 'sound', cue: 'lamp' }, wait(0.45), off(o[`lamp-${key}`]!.id)] })),
          { id: right, label: 'Bloc Simon : la suite est-elle finie ?', group, when: [], rerun: 'ignore', do: [when([{ a: { memory: rank }, compare: 'at-least', b: { memory: length } }], [
            when([{ memory: length, compare: 'at-least', value: SIMON.length }], [put(state, 'gagné'), wait(0.6), on(o.target!.id), { do: 'sound', cue: 'success' }],
              [put(state, 'montre'), wait(0.8), { do: 'add-memory', memory: length, value: 1 }, call(show)])])] },
          { id: wrong, label: 'Bloc Simon : erreur, elle remontre', group, when: [], rerun: 'ignore', do: [put(state, 'montre'), { do: 'sound', cue: 'error' }, wait(0.8), call(show)] },
        ],
      };
    },
  },
  {
    id: 'turning-stage', label: 'Une estrade qui tourne et monte', hint: 'R-01 sur la marque : elle le tourne vers le nord, puis sa lumière s’allume et l’estrade monte. Elle redescend quand il part.',
    slots: [{ key: 'zone', need: 'sensor', label: 'Zone sur l’estrade', prefer: zones }, { key: 'light', need: 'target', label: 'Lumière qui la fait monter', prefer: lights, near: 'zone' }],
    build: (o, fresh) => {
      const [x, , z] = o.zone!.position;
      return { memories: [], reactions: [
        { id: fresh('estrade-tourne'), label: 'Estrade : elle tourne R-01, puis monte', group: 'Estrade', when: [{ on: 'turns-on', entity: o.zone!.id }], rerun: 'ignore', lock: 'move',
          do: [{ do: 'sound', cue: 'thud' }, { do: 'robot', action: { do: 'carried', heading: 0, seconds: 1.6, ease: 'ease-in-out', about: [x, z], centre: false } }, { do: 'wait', seconds: 1.7 }, on(o.light!.id)] },
        { id: fresh('estrade-redescend'), label: 'Estrade : R-01 est parti, elle redescend', group: 'Estrade', when: [{ on: 'turns-off', entity: o.zone!.id }], rerun: 'ignore', do: [off(o.light!.id)] },
      ] };
    },
  },
  {
    id: 'two-plates', label: 'Deux plaques ensemble', hint: 'La porte s’ouvre quand les deux plaques détectent, se ferme sinon.',
    slots: [{ key: 'a', need: 'sensor', label: 'Plaque A' }, { key: 'b', need: 'sensor', label: 'Plaque B' }, { key: 'target', need: 'target', label: 'Porte', prefer: doors }],
    build: (o, fresh) => ({ memories: [], reactions: [
      { id: fresh('deux-plaques'), label: 'Les deux plaques', group: 'Plaques', when: [{ on: 'turns-on', entity: o.a!.id }, { on: 'turns-on', entity: o.b!.id }],
        if: { mode: 'all', terms: [{ entity: o.a!.id, is: true }, { entity: o.b!.id, is: true }] }, do: [on(o.target!.id)], rerun: 'ignore' },
      { id: fresh('une-plaque-liberee'), label: 'Une plaque libérée', group: 'Plaques', when: [{ on: 'turns-off', entity: o.a!.id }, { on: 'turns-off', entity: o.b!.id }], do: [off(o.target!.id)], rerun: 'ignore' },
    ] }),
  },
  {
    id: 'alarm', label: 'Une alarme qui clignote', hint: 'Une seule fois par partie : un message, puis cinq clignotements.',
    slots: [{ key: 'sensor', need: 'sensor', label: 'Capteur' }, { key: 'target', need: 'target', label: 'Gyrophare', prefer: lights }],
    build: (o, fresh) => ({ memories: [], reactions: [
      { id: fresh('alarme'), label: 'Alarme', group: 'Alarme', once: true, when: [{ on: 'turns-on', entity: o.sensor!.id }], rerun: 'ignore', do: [
        { do: 'say', text: 'Alarme !', seconds: 3 },
        { do: 'repeat', times: 5, steps: [on(o.target!.id), { do: 'wait', seconds: 0.5 }, off(o.target!.id), { do: 'wait', seconds: 0.5 }] },
      ] },
    ] }),
  },
  {
    id: 'spotted', label: 'Repéré par une caméra', hint: 'Dès qu’elle voit R-01, la partie est perdue.',
    slots: [{ key: 'sensor', need: 'sensor', label: 'Caméra', prefer: ['security-camera'] }],
    build: (o, fresh) => ({ memories: [], reactions: [
      { id: fresh(`repere-${o.sensor!.label}`), label: `Repéré : ${o.sensor!.label}`.slice(0, 80), when: [{ on: 'turns-on', entity: o.sensor!.id }], do: [{ do: 'sound', cue: 'error' }, { do: 'lose', text: 'Repéré' }], rerun: 'ignore' },
    ] }),
  },
  {
    id: 'caught', label: 'Attrapé par un slime', hint: 'Dès que le chasseur touche R-01, la partie est perdue.',
    slots: [{ key: 'slime', need: 'hunter', label: 'Slime chasseur' }],
    build: (o, fresh) => ({ memories: [], reactions: [
      { id: fresh(`attrape-${o.slime!.label}`), label: `Attrapé : ${o.slime!.label}`.slice(0, 80), when: [{ on: 'slime', entity: o.slime!.id, event: 'touches' }], do: [{ do: 'sound', cue: 'error' }, { do: 'lose', text: 'Attrapé' }], rerun: 'ignore' },
    ] }),
  },
  {
    id: 'clerk-way-out', label: 'CLERK fait attendre, puis montre la sortie', hint: 'Occupé à l’arrivée de R-01 ; le dossier validé, il montre la sortie, chasse R-01 et se remet au travail. La sortie qu’il ouvre se choisit sur lui, dans Construire.',
    slots: [{ key: 'clerk', need: 'clerk', label: 'Guichet CLERK' }],
    build: (o, fresh) => {
      const entity = o.clerk!.id, group = 'CLERK';
      const act = (gesture: ClerkGesture, text: string, seconds?: number): Step => ({ do: 'clerk', entity, gesture, text, ...(seconds ? { seconds } : {}) });
      const wait = (seconds: number): Step => ({ do: 'wait', seconds });
      return { memories: [], reactions: [
        { id: fresh('clerk-occupe'), label: 'CLERK : finit sa ligne avant de lever la tête', group, when: [{ on: 'clerk', entity, event: 'arrives' }], rerun: 'restart',
          do: [act('type', 'OCCUPE', 2.4), wait(2.4), act('patience', 'UN INSTANT')] },
        { id: fresh('clerk-montre-la-sortie'), label: 'CLERK : montre la sortie, chasse R-01, se remet au travail', group, when: [{ on: 'clerk', entity, event: 'stamps' }], rerun: 'restart',
          do: [wait(0.6), act('point', 'SORTIE'), wait(CLERK_GESTURES.point.seconds), act('shoo', 'OUSTE'), wait(CLERK_GESTURES.shoo.seconds), act('type', 'OCCUPE', 60)] },
      ] };
    },
  },
  {
    id: 'countdown', label: 'Un compte à rebours', hint: 'Une minute pour réussir ; sinon la partie est perdue.', slots: [],
    build: (_o, fresh) => {
      const id = fresh('compte-a-rebours');
      const say = (text: string): Step => ({ do: 'say', text, seconds: 3 });
      return { memories: [], reactions: [
        { id, label: 'Compte à rebours', group: 'Temps', when: [{ on: 'level-starts' }], rerun: 'ignore', do: [
          say('Vous avez une minute.'), { do: 'wait', seconds: 30 }, say('Plus que 30 secondes.'), { do: 'wait', seconds: 20 },
          say('Plus que 10 secondes !'), { do: 'wait', seconds: 10 }, { do: 'lose', text: 'Temps écoulé' },
        ] },
        { id: fresh('temps-arrete'), label: 'Tout est résolu : arrêter le temps', group: 'Temps', when: [{ on: 'objectives-done' }], do: [{ do: 'stop-reaction', reaction: id }], rerun: 'ignore' },
      ] };
    },
  },
  {
    id: 'random-event', label: 'Une surprise au hasard', hint: 'À chaque appui, une réponse tirée parmi trois.',
    slots: [{ key: 'command', need: 'command', label: 'Bouton' }],
    build: (o, fresh) => ({ memories: [], reactions: [
      { id: fresh(`surprise-${o.command!.label}`), label: `Surprise : ${o.command!.label}`.slice(0, 80), when: [{ on: 'activated', entity: o.command!.id }], rerun: 'ignore', do: [
        { do: 'choose', by: 'random', cases: ['Rien ne se passe…', 'Un bruit au loin.', 'Quelque chose a bougé.'].map(text => ({ steps: [{ do: 'say' as const, text, seconds: 3 }] })) },
      ] },
    ] }),
  },
  {
    id: 'secret-number', label: 'Un nombre secret', hint: 'Tiré de 1 à 6 au début de chaque partie, gardé dans une mémoire à comparer.', slots: [],
    build: (_o, fresh) => {
      const memory = fresh('nombre-secret');
      return { memories: [{ id: memory, label: 'Nombre secret', kind: 'counter', min: 0, max: 6, initial: 0 }], reactions: [
        { id: fresh('tirer-le-nombre'), label: 'Tirer le nombre secret', group: 'Nombre secret', when: [{ on: 'level-starts' }], do: [{ do: 'calc', memory, a: { random: [1, 6] } }], rerun: 'ignore' },
      ] };
    },
  },
  {
    id: 'block', label: 'Un bloc réutilisable', hint: 'Une suite d’actions sans déclencheur, lancée par d’autres réactions (« Lancer une réaction »).', slots: [],
    build: (_o, fresh) => ({ memories: [], reactions: [
      { id: fresh('bloc-reussite'), label: 'Bloc : réussite', when: [], do: [{ do: 'sound', cue: 'success' }, { do: 'say', text: 'Bien joué !', seconds: 3 }], rerun: 'restart' },
    ] }),
  },
  {
    id: 'intro', label: 'Un message au début du niveau', hint: 'Affiché au joueur dès l’arrivée.', slots: [],
    build: (_o, fresh) => ({ memories: [], reactions: [
      { id: fresh('intro'), label: 'Intro', when: [{ on: 'level-starts' }], do: [{ do: 'say', text: 'Trouvez la sortie.', seconds: 4 }], rerun: 'ignore' },
    ] }),
  },
  {
    id: 'finale', label: 'Une fin quand tout est résolu', hint: 'Son de réussite et message quand tous les objectifs sont atteints.', slots: [],
    build: (_o, fresh) => ({ memories: [], reactions: [
      { id: fresh('fin'), label: 'Fin', when: [{ on: 'objectives-done' }], do: [{ do: 'sound', cue: 'success' }, { do: 'say', text: 'Bravo !', seconds: 4 }], rerun: 'ignore' },
    ] }),
  },
];

/** Whether every slot can still get an object of its own once `used` are taken. */
function fillable(room: ReactionRoom, slots: readonly Slot[], objects: readonly Entity[], used: ReadonlySet<string>): boolean {
  const [slot, ...rest] = slots;
  if (!slot) return true;
  return objects.some(entity => !used.has(entity.id) && fits[slot.need](room, entity) && fillable(room, rest, objects, new Set([...used, entity.id])));
}

/** The slots of a model no object of the room can fill yet, by their label (« Porte »): LIENS-6, docs/140. */
export function missingForModel(room: ReactionRoom, model: ReactionModel): string[] {
  const objects = reactionObjects(room);
  const filled: Slot[] = [];
  return model.slots.flatMap(slot => {
    if (!fillable(room, [...filled, slot], objects, new Set())) return [slot.label];
    filled.push(slot);
    return [];
  });
}

/**
 * A model written into a room: its slots filled with suitable objects (`preferred` first, each
 * object once), its identifiers fresh. A refusal says which object is missing.
 */
export function applyModel<R extends ReactionRoom>(room: R, model: ReactionModel, preferred: readonly string[] = []):
  { room: R; reactions: Reaction[]; text: string } | { refusal: string } {
  const objects = reactionObjects(room);
  const used = new Set<string>();
  const chosen: Record<string, Entity> = {};
  // Objects reactions already command are taken last: a model is usually written for free ones.
  const busy = new Set([...commandedInputs(room.reactions ?? [])].map(([key]) => key.split('/')[0]!));
  for (const [index, slot] of model.slots.entries()) {
    const free = objects.filter(entity => fits[slot.need](room, entity) && !used.has(entity.id));
    // An exit is used by hand and commanded too: chosen in the room, it must not take the place of
    // the button and leave the « Porte » slot empty.
    const leaves = free.filter(entity => fillable(room, model.slots.slice(index + 1), objects, new Set([...used, entity.id])));
    const suitable = leaves.length ? leaves : free;
    // The selection first, then the kind the slot asks for, a free object, the nearest to the first one chosen.
    const anchor = (slot.near && chosen[slot.near] || Object.values(chosen)[0])?.position;
    const score = (entity: Entity) => (preferred.includes(entity.id) && !(slot.need === 'command' && doors.includes(entity.mechanism?.type ?? '')) ? -1e4 : 0) + (slot.need === 'command' && doors.includes(entity.mechanism?.type ?? '') ? 1e3 : 0) + (slot.prefer && !slot.prefer.includes(entity.mechanism?.type ?? '') ? 1e3 : 0)
      // The volume of a staircase or a duct, a pit, a checkpoint: zones of their own, not places of a puzzle.
      + (entity.mechanism?.type === 'zone' && (entity.structure === 'trigger' || entity.mechanism.pit || entity.mechanism.checkpoint) ? 1e3 : 0)
      // A ceiling lamp of the plan lights its room before it says anything; the way out of the level is no ordinary door.
      + (entity.mechanism?.type === 'light' && entity.id.startsWith('plan-') ? 200 : 0) + (slot.need === 'target' && entity.mechanism?.type === 'exit' ? 200 : 0)
      + (busy.has(entity.id) ? 100 : 0) + (anchor ? Math.hypot(entity.position[0] - anchor[0], entity.position[2] - anchor[2]) : 0);
    const pick = [...suitable].sort((a, b) => score(a) - score(b))[0];
    if (!pick) return { refusal: `Le modèle « ${model.label} » demande ${needNames[slot.need]} : posez-en ${model.slots.filter(item => item.need === slot.need).length > 1 ? 'assez' : 'un'} dans « Construire », puis recommencez. Il manque : ${missingForModel(room, model).join(', ') || slot.label}.` };
    used.add(pick.id);
    chosen[slot.key] = pick;
  }
  const taken = new Set(roomIds(room));
  const fresh = (base: string) => { const id = freshId(base, taken); taken.add(id); return id; };
  const made = model.build(chosen, fresh);
  // Written a second time, a puzzle keeps a name of its own: « Course », then « Course 2 ».
  const groups = new Set((room.reactions ?? []).map(item => item.group));
  const groupOf = (name: string) => { let own = name; for (let n = 2; groups.has(own); n++) own = `${name} ${n}`; return own; };
  made.reactions = made.reactions.map(item => (item.group ? { ...item, group: groupOf(item.group) } : item));
  const names = model.slots.map(slot => `${slot.label} : « ${chosen[slot.key]!.label} »`).join(', ');
  // A slot filled for want of the kind it asks for (a lamp in « Porte ») is said, not left to be found (docs/190).
  const odd = model.slots.filter(slot => slot.prefer && !slot.prefer.includes(chosen[slot.key]!.mechanism?.type ?? '') && !preferred.includes(chosen[slot.key]!.id));
  const lacking = odd.map(slot => ` Rien de libre pour « ${slot.label} » : « ${chosen[slot.key]!.label} » en tient lieu.`).join('');
  return {
    room: { ...room, reactions: [...room.reactions ?? [], ...made.reactions], ...(made.memories.length || room.memories ? { memories: [...room.memories ?? [], ...made.memories] } : {}) },
    reactions: made.reactions,
    text: `Modèle « ${model.label} » écrit${names ? ` avec ${names}` : ''}.${lacking} Changez les objets dans la fiche si ce ne sont pas les bons.`,
  };
}
