import { walkSteps, type Reaction } from './reactions';
import {
  commandNames, nodeExits, programEffects, programResponses, validateTerminals,
  type Dialogue, type TerminalProgram, type TerminalResponse, type TerminalRoom,
} from './terminals';

/**
 * The Lab's checker of terminal programs (docs/47 § 17). The schema refuses what cannot run
 * (`error`: a broken reference, a wrong type); this adds what runs but will surprise the player
 * (`warning`: an unreachable node, a request nobody answers, two commands with the same name,
 * a loop of messages) and what could be better (`suggestion`). Each item says where it is: the
 * Lab opens the element from its `path` (relative to the room).
 */
export type LintLevel = 'error' | 'warning' | 'suggestion';
export interface LintItem {
  readonly level: LintLevel;
  /** Terminal program id, when the item is in one. */
  readonly terminal?: string;
  readonly path: readonly (string | number)[];
  readonly message: string;
}

export interface LintRoom extends TerminalRoom {
  readonly entities: readonly { readonly id: string; readonly label: string; readonly mechanism?: { readonly type: string; readonly faces?: readonly string[] } | undefined }[];
  readonly reactions?: readonly Reaction[] | undefined;
}

/** Nodes after which a dialogue stops by itself until the player or time acts (a cycle through one is fine). */
const pausing = new Set(['choice', 'input', 'wait', 'wait-signal']);

/** Messages a response or an effect list sends. */
function* sentBy(effects: readonly { do: string; message?: string }[]) {
  for (const effect of effects) if (effect.do === 'send' && effect.message) yield effect.message;
}

/** The messages a response waits for, then sends (its effects). */
const responseSends = (response: TerminalResponse | undefined) => (response ? [...sentBy(response.effects)] : []);

/** Every message a program sends: effects and `emit` nodes. */
function programSends(program: TerminalProgram) {
  const sent = new Set<string>();
  for (const { effect } of programEffects(program)) if (effect.do === 'send') sent.add(effect.message);
  for (const dialogue of program.dialogues) for (const node of dialogue.nodes) if (node.type === 'emit') sent.add(node.message);
  return sent;
}

/** Every message a program waits for or listens to, with where. */
function* programListens(program: TerminalProgram): Generator<{ message: string; path: (string | number)[]; blocking: boolean; timeout: boolean }> {
  for (const [index, inbound] of program.inbound.entries()) {
    if (inbound.on.on === 'message') yield { message: inbound.on.message, path: ['inbound', index, 'on'], blocking: false, timeout: true };
  }
  for (const { response, path } of programResponses(program)) {
    if (response.await) yield { message: response.await.message, path: [...path, 'await'], blocking: true, timeout: response.await.timeout !== undefined };
  }
  for (const [d, dialogue] of program.dialogues.entries()) for (const [n, node] of dialogue.nodes.entries()) {
    if (node.type === 'wait-signal') yield { message: node.message, path: ['dialogues', d, 'nodes', n], blocking: true, timeout: node.timeout !== undefined };
  }
}

/** Faces a program shows (they must be drawn by the console). */
function* programFaces(program: TerminalProgram): Generator<{ face: string; path: (string | number)[] }> {
  if (program.idleFace) yield { face: program.idleFace, path: ['idleFace'] };
  for (const { effect, path } of programEffects(program)) if (effect.do === 'face') yield { face: effect.face, path };
  for (const { response, path } of programResponses(program)) {
    if (response.face) yield { face: response.face, path: [...path, 'face'] };
    if (response.await?.face) yield { face: response.await.face, path: [...path, 'await', 'face'] };
  }
  for (const [d, dialogue] of program.dialogues.entries()) for (const [n, node] of dialogue.nodes.entries()) {
    if ((node.type === 'message' || node.type === 'animation') && node.face) yield { face: node.face, path: ['dialogues', d, 'nodes', n, 'face'] };
  }
  for (const [index, hint] of program.hints.entries()) if (hint.face) yield { face: hint.face, path: ['hints', index, 'face'] };
}

/** Where dialogues are entered: start, gotos, calls (with the node when named). */
function dialogueEntries(program: TerminalProgram) {
  const entries = new Map<string, Set<string | undefined>>();
  const add = (dialogue: string, node?: string) => {
    if (!entries.has(dialogue)) entries.set(dialogue, new Set());
    entries.get(dialogue)!.add(node);
  };
  if (program.start) add(program.start);
  for (const { effect } of programEffects(program)) if (effect.do === 'goto') add(effect.dialogue, effect.node);
  for (const { response } of programResponses(program)) if (response.goto) add(response.goto.dialogue, response.goto.node);
  for (const dialogue of program.dialogues) for (const node of dialogue.nodes) if (node.type === 'call') add(node.dialogue);
  return entries;
}

/** Nodes reachable from the dialogue's entries. */
function reachable(dialogue: Dialogue, entries: ReadonlySet<string | undefined>) {
  const index = new Map(dialogue.nodes.map((node, at) => [node.id, at]));
  const seen = new Set<string>();
  const stack = [...entries].map(entry => entry ?? dialogue.nodes[0]!.id).filter(id => index.has(id));
  while (stack.length) {
    const id = stack.pop()!;
    if (seen.has(id)) continue;
    seen.add(id);
    for (const next of nodeExits(dialogue, index.get(id)!)) if (!seen.has(next)) stack.push(next);
  }
  return seen;
}

/** A cycle of nodes none of which waits for anything: the dialogue would spin (the engine cuts it). */
function spinningCycle(dialogue: Dialogue): string[] | undefined {
  const index = new Map(dialogue.nodes.map((node, at) => [node.id, at]));
  const state = new Map<string, 1 | 2>();
  const path: string[] = [];
  const visit = (id: string): string[] | undefined => {
    state.set(id, 1);
    path.push(id);
    const at = index.get(id)!;
    const node = dialogue.nodes[at]!;
    if (!pausing.has(node.type)) {
      for (const next of nodeExits(dialogue, at)) {
        if (!index.has(next) || pausing.has(dialogue.nodes[index.get(next)!]!.type)) continue;
        if (state.get(next) === 1) return path.slice(path.indexOf(next));
        if (!state.has(next)) {
          const found = visit(next);
          if (found) return found;
        }
      }
    }
    path.pop();
    state.set(id, 2);
    return undefined;
  };
  for (const node of dialogue.nodes) if (!state.has(node.id) && !pausing.has(node.type)) {
    const found = visit(node.id);
    if (found) return found;
  }
  return undefined;
}

/** Message graph: a message heard by a reaction or a terminal leads to the messages it sends. */
function messageCycles(room: LintRoom) {
  const edges = new Map<string, Set<string>>();
  const link = (from: string, to: string) => {
    if (!edges.has(from)) edges.set(from, new Set());
    edges.get(from)!.add(to);
  };
  for (const reaction of room.reactions ?? []) {
    const heard = reaction.when.flatMap(trigger => (trigger.on === 'message' ? [trigger.message] : []));
    const sends = [...walkSteps(reaction.do)].flatMap(({ step }) => (step.do === 'send' ? [step.message] : []));
    for (const from of heard) for (const to of sends) link(from, to);
  }
  for (const program of room.terminals ?? []) for (const inbound of program.inbound) {
    if (inbound.on.on !== 'message') continue;
    for (const to of responseSends(inbound.response)) link(inbound.on.message, to);
  }
  const cycles: string[][] = [];
  const done = new Set<string>();
  const walk = (start: string) => {
    const stack: string[] = [];
    const on = new Set<string>();
    const go = (node: string) => {
      if (on.has(node)) {
        const cycle = stack.slice(stack.indexOf(node));
        const key = [...cycle].sort().join('>');
        if (!cycles.some(item => [...item].sort().join('>') === key)) cycles.push(cycle);
        return;
      }
      if (done.has(node)) return;
      on.add(node);
      stack.push(node);
      for (const next of edges.get(node) ?? []) go(next);
      stack.pop();
      on.delete(node);
      done.add(node);
    };
    go(start);
  };
  for (const start of edges.keys()) walk(start);
  return cycles;
}

/**
 * Lints the terminals of a room: the blocking errors of the schema first, then warnings and
 * suggestions. Pure and fast (a few milliseconds for the 16 programs a room may hold).
 */
export function lintTerminals(room: LintRoom): LintItem[] {
  const items: LintItem[] = [];
  const programs = room.terminals ?? [];
  const terminalAt = (path: readonly (string | number)[]) => (path[0] === 'terminals' && typeof path[1] === 'number' ? programs[path[1]]?.id : undefined);
  validateTerminals(room, (path, message) => {
    const terminal = terminalAt(path);
    items.push({ level: 'error', ...(terminal ? { terminal } : {}), path, message });
  });
  // One terminal per level (docs/48 § 8): the Lab creates one; a room that holds more is flagged.
  programs.slice(1).forEach((program, index) => {
    items.push({ level: 'error', terminal: program.id, path: ['terminals', index + 1], message: `Un seul terminal par niveau : « ${program.label} » est en trop (le terminal du niveau est « ${programs[0]!.label} »). Supprimez-le ou fusionnez son contenu.` });
  });

  // What the whole room sends and listens to (reactions, terminals), and what Automatiser orders.
  const roomSends = new Set<string>();
  const roomListens = new Set<string>();
  const orders: { terminal: string; op: string; target?: string | undefined }[] = [];
  for (const reaction of room.reactions ?? []) {
    for (const trigger of reaction.when) if (trigger.on === 'message') roomListens.add(trigger.message);
    for (const { step } of walkSteps(reaction.do)) {
      if (step.do === 'send') roomSends.add(step.message);
      if (step.do === 'terminal') orders.push(step);
    }
  }
  const sendsOf = new Map(programs.map(program => [program.id, programSends(program)]));
  for (const sent of sendsOf.values()) for (const message of sent) roomSends.add(message);
  for (const program of programs) for (const { message } of programListens(program)) roomListens.add(message);
  const scenarioMessages = new Set((room.terminalScenarios ?? []).flatMap(scenario => scenario.steps.flatMap(step => (step.do === 'message' ? [step.message] : []))));

  programs.forEach((program, p) => {
    const base = ['terminals', p] as const;
    const add = (level: LintLevel, path: readonly (string | number)[], message: string) => items.push({ level, terminal: program.id, path: [...base, ...path], message });
    const ordered = (op: string, target?: string) => orders.some(order => order.terminal === program.id && order.op === op && (target === undefined || order.target === target));
    const effects = [...programEffects(program)].map(item => item.effect);
    const nodes = program.dialogues.flatMap(dialogue => dialogue.nodes);

    // Dialogues and nodes nobody reaches, cycles that never pause, endings.
    const entries = dialogueEntries(program);
    program.dialogues.forEach((dialogue, d) => {
      const into = entries.get(dialogue.id);
      if (!into) {
        add('warning', ['dialogues', d], `Le dialogue « ${dialogue.label} » n’est jamais ouvert (ni départ, ni « aller à », ni appel).`);
        return;
      }
      const seen = reachable(dialogue, into);
      dialogue.nodes.forEach((node, n) => {
        if (!seen.has(node.id)) add('warning', ['dialogues', d, 'nodes', n], `Le nœud « ${node.id} » de « ${dialogue.label} » n’est jamais atteint.`);
      });
      const cycle = spinningCycle(dialogue);
      if (cycle) add('warning', ['dialogues', d], `Boucle sans attente dans « ${dialogue.label} » : ${cycle.join(' → ')} (le moteur l’interrompt).`);
      dialogue.nodes.forEach((node, n) => {
        if (node.type === 'choice' && node.choices.every(choice => choice.if !== undefined)) add('warning', ['dialogues', d, 'nodes', n], `Tous les choix de « ${node.id} » sont conditionnels : il peut n’en rester aucun.`);
        if (node.type === 'input' && node.accept.match !== 'pattern' && node.accept.accept.length === 0) add('warning', ['dialogues', d, 'nodes', n], `La saisie « ${node.id} » n’accepte aucune réponse.`);
        if (node.type === 'message' && node.repeat === 'random' && node.text.length < 2) add('suggestion', ['dialogues', d, 'nodes', n], `« ${node.id} » est au hasard avec une seule variante.`);
      });
    });

    // Commands: names shared, conflicts with HELP, fallbacks, never enabled.
    const names = new Map<string, number>();
    const help = new Set(program.help.mode === 'off' ? [] : program.help.names.map(name => name.toLowerCase()));
    program.commands.forEach((command, c) => {
      for (const name of commandNames(command, program.matching)) {
        const other = names.get(name);
        if (other !== undefined && other !== c) {
          const first = program.commands[other]!;
          const level = first.showIf === undefined && command.showIf === undefined ? 'warning' : 'suggestion';
          add(level, ['commands', c, 'aliases'], `« ${name} » désigne déjà la commande « ${first.name} » : la plus prioritaire (puis la première) l’emporte.`);
        } else names.set(name, c);
        if (help.has(name)) add('warning', ['commands', c, 'name'], `« ${name} » est un mot de l’aide : la commande n’est jamais appelée.`);
      }
      if (command.responses.length === 0 && !command.otherwise) add('warning', ['commands', c, 'responses'], `La commande « ${command.name} » n’a aucune réponse.`);
      else if (command.responses.length > 0 && command.responses.every(response => response.if !== undefined || response.repeat === 'once') && !command.otherwise) {
        add('warning', ['commands', c, 'otherwise'], `« ${command.name} » : aucune réponse de secours quand aucune condition ne tient.`);
      }
      // Two responses of the same priority without condition: the second is never chosen.
      const open = command.responses.filter(response => response.if === undefined && response.repeat !== 'once');
      for (const response of open.slice(1)) {
        const first = open[0]!;
        if (response.priority === first.priority) {
          add('warning', ['commands', c, 'responses', command.responses.indexOf(response)], `« ${response.id} » n’est jamais choisie : « ${first.id} » (même priorité, sans condition) passe avant.`);
        }
      }
      if (!command.enabled && !ordered('enable-command', command.id) && !effects.some(effect => effect.do === 'enable-command' && effect.command === command.id)) {
        add('warning', ['commands', c, 'enabled'], `« ${command.name} » est désactivée et rien ne l’active (ni effet, ni Automatiser).`);
      }
      if (command.help === 'hidden' && program.help.mode !== 'off' && command.description === undefined) {
        add('suggestion', ['commands', c, 'description'], `Commande secrète « ${command.name} » : notez où le joueur la découvre (description).`);
      }
    });
    if (program.help.mode === 'custom' && !program.help.text) add('warning', ['help', 'text'], 'L’aide « écrite » n’a pas de texte.');
    if (program.commands.length > 0 && program.unknown.length === 0) add('suggestion', ['unknown'], 'Aucune réponse aux commandes inconnues : une ligne générique est utilisée.');

    // Messages: requests nobody answers, messages nobody hears.
    for (const { message, path, blocking, timeout } of programListens(program)) {
      if (roomSends.has(message) || scenarioMessages.has(message)) continue;
      add(blocking && !timeout ? 'warning' : 'suggestion', path, blocking && !timeout
        ? `Attente sans fin : personne n’envoie « ${message} » et aucun délai n’est prévu.`
        : `Personne n’envoie « ${message} » dans cette salle (un autre niveau peut-être).`);
    }
    for (const message of sendsOf.get(program.id)!) {
      if (!roomListens.has(message)) add('suggestion', [], `Le message « ${message} » n’est écouté par aucune réaction ni aucun terminal de la salle.`);
    }

    // Threads (docs/49): « dès que » without a condition, blocks nobody uses, threads hidden by another.
    program.topics.forEach((topic, t) => {
      if (topic.when === 'live' && !topic.if) add('warning', ['topics', t, 'if'], `Le fil « ${topic.label} » est « dès que » sans condition : il est raconté à la première occasion.`);
    });
    program.blocks.forEach((block, b) => {
      const readers = JSON.stringify([program.commands, program.dialogues, program.hints, program.inbound, program.greeting, program.topics, program.blocks.filter(other => other.id !== block.id)]);
      if (!readers.includes(`"block":"${block.id}"`)) add('suggestion', ['blocks', b], `Le bloc « ${block.label} » n’est lu par aucun fil ni aucune condition.`);
    });
    const opening = program.topics.filter(topic => topic.when === 'connection' && !topic.if && !topic.once);
    if (opening.length) {
      const top = Math.max(...opening.map(topic => topic.priority));
      program.topics.forEach((topic, t) => {
        if (topic.when === 'connection' && topic.priority < top) add('warning', ['topics', t], `Le fil « ${topic.label} » n’est jamais raconté : « ${opening.find(item => item.priority === top)!.label} » (sans condition, à chaque fois) passe avant à chaque connexion.`);
      });
    }

    // Hints locked forever, variables never used, faces the console does not draw.
    program.hints.forEach((hint, h) => {
      if (hint.locked && !ordered('unlock-hint', hint.id) && !effects.some(effect => effect.do === 'unlock-hint' && effect.hint === hint.id)) {
        add('warning', ['hints', h, 'locked'], `L’indice « ${hint.id} » est verrouillé et rien ne le déverrouille.`);
      }
    });
    if (program.hints.length > 0 && !program.hints.some(hint => hint.level >= 6)) add('suggestion', ['hints'], 'Aucun indice de niveau « Solution » : le joueur bloqué n’a pas de dernier recours.');
    if (program.hints.length > 0 && !effects.some(effect => effect.do === 'hint') && !nodes.some(node => node.type === 'hint')) {
      add('suggestion', ['hints'], 'Aucune commande ni aucun nœud ne donne les indices : le joueur les obtient par le bouton « Indice » seulement.');
    }
    const usedVars = new Set<string>();
    for (const effect of effects) if (effect.do === 'set-var' || effect.do === 'add-var') usedVars.add(effect.var);
    for (const node of nodes) if (node.type === 'set-var') usedVars.add(node.var);
    const text = JSON.stringify([program.commands, program.dialogues, program.hints, program.inbound, program.greeting, program.approach, program.topics, program.blocks]);
    program.variables.forEach((variable, v) => {
      if (!usedVars.has(variable.id) && !text.includes(`"var":"${variable.id}"`)) add('suggestion', ['variables', v], `La variable « ${variable.label} » n’est ni lue ni écrite.`);
    });
    const entity = room.entities.find(item => item.id === program.entity);
    const drawn = entity?.mechanism?.type === 'ai-console' ? new Set(entity.mechanism.faces ?? []) : undefined;
    if (drawn) {
      for (const { face, path } of programFaces(program)) {
        if (!drawn.has(face)) add('warning', path, `L’écran de « ${entity!.label} » ne dessine pas le visage « ${face} » (ajoutez-le à ses visages).`);
      }
    }

    // Start states that keep the player out.
    if ((program.mode === 'locked' || program.mode === 'off') && !ordered('unlock') && !ordered('mode') && !effects.some(effect => effect.do === 'unlock' || effect.do === 'mode')) {
      add('warning', ['mode'], `Le terminal démarre « ${program.mode === 'off' ? 'éteint' : 'verrouillé'} » et rien ne le rouvre.`);
    }
    if ((program.mode === 'reading' || program.mode === 'dialogue') && program.commands.length > 0 && !effects.some(effect => effect.do === 'mode') && !nodes.some(node => node.type === 'mode') && !ordered('mode')) {
      add('warning', ['mode'], 'Ce mode n’a pas de saisie libre : les commandes ne peuvent pas être tapées.');
    }
    if (program.greeting.length === 0 && program.start === undefined) add('suggestion', ['greeting'], 'Ni accueil ni dialogue de départ : l’écran est vide à la connexion.');
  });

  // Loops of messages through reactions and terminals.
  for (const cycle of messageCycles(room)) {
    items.push({ level: 'warning', path: ['reactions'], message: `Boucle de messages : ${[...cycle, cycle[0]].join(' → ')} (la garde du bus la coupe au bout de 30 répétitions).` });
  }
  return items;
}

/** Counts by level, for the Lab's badge. */
export function lintCounts(items: readonly LintItem[]) {
  return {
    errors: items.filter(item => item.level === 'error').length,
    warnings: items.filter(item => item.level === 'warning').length,
    suggestions: items.filter(item => item.level === 'suggestion').length,
  };
}
