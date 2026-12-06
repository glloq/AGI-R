import { uniqueId } from './terminal-edit';
import { blankPart, knownMessages, termKinds, type PartsContext } from './terminal-parts';
import { conditionTerms, programConditions, type TerminalCondition, type TerminalProgram, type TerminalTopic } from './terminals';

/**
 * Building the threads of discussion of the level's terminal (docs/49 § 4, F3), without the DOM:
 * the quick triggers the author starts from (first visit, a zone, a puzzle solved…), a condition
 * kept as a named block to reuse it elsewhere (the « bloc personnalisé » of Scratch), and a
 * conversation opened by a thread. Each is one change of the program: one undo step on the page.
 */

export interface TopicStarter {
  readonly key: string;
  readonly label: string;
  /** At the connection, or as soon as the condition becomes true. */
  readonly when: TerminalTopic['when'];
}

/** The usual moments of a thread, in the order of the « Déclencheur rapide » menu. */
export const topicStarters: readonly TopicStarter[] = [
  { key: 'first-visit', label: 'Première rencontre (1re connexion)', when: 'connection' },
  { key: 'return', label: 'À chaque retour (connexions suivantes)', when: 'connection' },
  { key: 'zone', label: 'Le robot entre dans une zone', when: 'live' },
  { key: 'solved', label: 'Une énigme est résolue (objet, mémoire ou porte logique à oui)', when: 'live' },
  { key: 'objective', label: 'Une étape d’objectif est atteinte', when: 'live' },
  { key: 'message', label: 'Un message de la salle est arrivé', when: 'live' },
  { key: 'after', label: 'Après un autre fil', when: 'live' },
  { key: 'block', label: 'Un bloc logique devient vrai', when: 'live' },
  { key: 'time', label: 'Après une minute dans la salle', when: 'live' },
];

const kind = (key: string) => termKinds.find(item => item.key === key)!;

/** The condition of a starter, with the first thing of the room it may name (throws, in words, when there is none). */
export function starterCondition(context: PartsContext, key: string, self?: string): TerminalCondition {
  switch (key) {
    case 'first-visit': return { count: 'visits', compare: 'equal', value: 1 };
    case 'return': return { count: 'visits', compare: 'at-least', value: 2 };
    case 'time': return { count: 'time', compare: 'at-least', value: 60 };
    case 'zone': return blankPart(context, kind('zone')) as TerminalCondition;
    case 'solved': return blankPart(context, kind('signal-is')) as TerminalCondition;
    case 'objective': return blankPart(context, kind('objective')) as TerminalCondition;
    case 'block': return blankPart(context, kind('block')) as TerminalCondition;
    case 'message': {
      const [message] = knownMessages(context);
      if (!message) throw new Error('Aucun message dans la salle : envoyez-en un depuis Automatiser ou une commande.');
      return { received: message };
    }
    case 'after': {
      const other = context.program.topics.find(topic => topic.id !== self);
      if (!other) throw new Error('Aucun autre fil : créez d’abord celui qui vient avant.');
      return { topic: other.id, told: true };
    }
    default: throw new Error(`Déclencheur inconnu : ${key}.`);
  }
}

/** The thread at `index` started again from a starter: its moment and its condition replaced. */
export function applyStarter(context: PartsContext, index: number, key: string): TerminalProgram {
  const program = context.program;
  const topic = program.topics[index];
  if (!topic) throw new Error('Fil introuvable.');
  const starter = topicStarters.find(item => item.key === key);
  if (!starter) throw new Error(`Déclencheur inconnu : ${key}.`);
  const next: TerminalTopic = { ...topic, when: starter.when, if: starterCondition(context, key, topic.id) };
  return { ...program, topics: program.topics.map((item, at) => (at === index ? next : item)) };
}

/**
 * The condition of the thread at `index` kept as a named block, and the thread reading that block
 * instead: the same test is then picked from « Bloc logique » anywhere (another thread, a command,
 * a hint, a node).
 */
export function blockFromTopic(program: TerminalProgram, index: number, label?: string): { program: TerminalProgram; id: string } {
  const topic = program.topics[index];
  if (!topic) throw new Error('Fil introuvable.');
  if (!topic.if) throw new Error('Ce fil n’a pas de condition à garder.');
  if ('block' in topic.if && topic.if.is) throw new Error('Ce fil lit déjà un bloc.');
  const id = uniqueId(`bloc-${topic.id}`, program.blocks.map(block => block.id));
  const block = { id, label: (label ?? `Condition de « ${topic.label} »`).slice(0, 60), if: topic.if };
  return {
    program: { ...program, blocks: [...program.blocks, block], topics: program.topics.map((item, at) => (at === index ? { ...item, if: { block: id, is: true } } : item)) },
    id,
  };
}

/** A new conversation opened by the thread at `index` (its words become the first message). */
export function conversationForTopic(program: TerminalProgram, index: number): { program: TerminalProgram; id: string } {
  const topic = program.topics[index];
  if (!topic) throw new Error('Fil introuvable.');
  const id = uniqueId(`fil-${topic.id}`, program.dialogues.map(dialogue => dialogue.id));
  const words = topic.response.text.length ? [...topic.response.text] : ['…'];
  const dialogue = {
    id, label: topic.label.slice(0, 80),
    nodes: [
      { id: 'dit', type: 'message', text: words, as: 'terminal', repeat: 'always', next: 'fin' },
      { id: 'fin', type: 'end' },
    ],
  } as unknown as TerminalProgram['dialogues'][number];
  // The words move into the conversation: said once, by it.
  const response = { ...topic.response, text: [], goto: { dialogue: id } };
  return {
    program: { ...program, dialogues: [...program.dialogues, dialogue], topics: program.topics.map((item, at) => (at === index ? { ...item, response } : item)) },
    id,
  };
}

/** Who reads a block, in words: « le fil « … » », « la commande « … » », « le bloc « … » »… */
export function blockReaders(program: TerminalProgram, id: string): string[] {
  const found = new Set<string>();
  for (const { condition, path } of programConditions(program)) {
    if (![...conditionTerms(condition)].some(term => 'block' in term && term.block === id)) continue;
    const at = typeof path[1] === 'number' ? path[1] : -1;
    switch (path[0]) {
      case 'topics': found.add(`le fil « ${program.topics[at]?.label ?? '?'} »`); break;
      case 'blocks': if (program.blocks[at]?.id !== id) found.add(`le bloc « ${program.blocks[at]?.label ?? '?'} »`); break;
      case 'commands': found.add(`la commande « ${program.commands[at]?.name ?? '?'} »`); break;
      case 'hints': found.add(`l’indice « ${program.hints[at]?.id ?? '?'} »`); break;
      case 'inbound': found.add(`la réaction « ${program.inbound[at]?.label ?? program.inbound[at]?.id ?? '?'} »`); break;
      case 'dialogues': found.add(`la conversation « ${program.dialogues[at]?.label ?? '?'} »`); break;
      default: found.add('l’accueil ou l’aide');
    }
  }
  return [...found];
}
