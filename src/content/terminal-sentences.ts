import { capabilityLabels } from './level-settings';
import { ZIA_MOODS } from './zia';
import { heardName } from './zia-answers';
import { historyEndingWords, historyTermWords } from './player-history';
import { PLAY_STATS } from './play-stats';
import { plainNumber } from './mechanism-summary';
import { termText } from './reaction-words';
import { comparisonWords, type LeafTerm } from './reactions';
import type { Room } from './room';
import { counterWords, effectKinds, strategyWords } from './terminal-parts';
import {
  hintLevels, terminalModeWords, type Dialogue, type TerminalBlock, type TerminalCommand, type TerminalCondition, type TerminalEffect, type TerminalHint,
  type TerminalInbound, type TerminalProgram, type TerminalResponse, type TerminalTerm, type TerminalTopic, type TerminalVariable,
} from './terminals';

/**
 * The elements of the level's terminal read as one sentence each (docs/48 § 6.1, U3), like the
 * rules of Orchestrer: the page lists them so, and opens the form of the one clicked. Words
 * only: no id is needed to understand a line (they stay in « Avancé »).
 */

const LONG = 60;
const short = (text: string) => (text.length > LONG ? `${text.slice(0, LONG - 1).trimEnd()}…` : text);
const quote = (text: string) => `« ${short(text.replace(/\s+/g, ' ').trim())} »`;
const lower = (text: string) => text.charAt(0).toLowerCase() + text.slice(1);
const objectName = (room: Room, id: string) => room.entities.find(entity => entity.id === id)?.label ?? id;

/** What an effect does, in a few words. */
export function effectWords(room: Room, effect: TerminalEffect): string {
  switch (effect.do) {
    case 'send': return `envoie ${quote(effect.message)}`;
    case 'print': return `écrit ${quote(effect.text)}`;
    case 'output': return effect.value ? 'active sa sortie' : 'coupe sa sortie';
    default: {
      const target = 'entity' in effect && typeof effect.entity === 'string' ? ` (${objectName(room, effect.entity)})` : '';
      return `${lower(effectKinds.find(kind => kind.key === effect.do)?.label ?? effect.do)}${target}`;
    }
  }
}

/** A response: what it says, what it does, what it waits for. */
export function responseWords(room: Room, response: TerminalResponse): string {
  const parts: string[] = [];
  const said = response.text[0];
  if (said) parts.push(`${response.as === 'terminal' ? 'répond' : response.as === 'system' ? 'affiche' : 'signale'} ${quote(said)}${response.text.length > 1 ? ` (+${response.text.length - 1} variante${response.text.length > 2 ? 's' : ''})` : ''}`);
  parts.push(...response.effects.map(effect => effectWords(room, effect)));
  if (response.await) parts.push(`attend ${quote(response.await.message)}`);
  return parts.length ? parts.join(', ') : 'ne dit rien';
}

/** `open` (ou : ouvrir) — si … : répond « … », envoie « porte-demande » (secrète). */
export function commandSentence(room: Room, command: TerminalCommand): string {
  const head = command.aliases.length ? `${command.name} (ou ${command.aliases.join(', ')})` : command.name;
  const [first] = command.responses;
  let body: string;
  if (!first) body = command.otherwise ? responseWords(room, command.otherwise) : 'ne fait rien encore';
  else if (command.responses.length === 1) body = `${first.if ? 'si sa condition est vraie : ' : ''}${responseWords(room, first)}`;
  else body = `${command.responses.length} réponses selon la situation ; d’abord : ${responseWords(room, first)}`;
  const flags = [
    command.help === 'hidden' ? 'secrète' : '',
    !command.enabled ? 'verrouillée au départ' : '',
    command.showIf ? 'existe sous condition' : '',
    command.maxUses ? `${command.maxUses} fois au plus` : '',
  ].filter(Boolean);
  return `${head} — ${body}${flags.length ? ` (${flags.join(', ')})` : ''}`;
}

/** Niveau 2 (Localisation), après 2 erreurs : « … ». */
export function hintSentence(hint: TerminalHint): string {
  const when = [
    hint.afterAttempts ? `après ${hint.afterAttempts} erreur${hint.afterAttempts > 1 ? 's' : ''}` : '',
    hint.after ? `après ${hint.after} s` : '',
    hint.locked ? 'à déverrouiller' : '',
    hint.if ? 'sous condition' : '',
  ].filter(Boolean);
  return `Niveau ${hint.level} (${hintLevels[hint.level - 1] ?? '?'})${when.length ? `, ${when.join(', ')}` : ''} : ${quote(hint.text)}`;
}

/** When something happens in the room, what the terminal does. */
export function triggerWords(room: Room, trigger: TerminalInbound['on']): string {
  switch (trigger.on) {
    case 'message': return `le message ${quote(trigger.message)} arrive`;
    case 'turns-on': return `${quote(objectName(room, trigger.entity))} s’allume`;
    case 'turns-off': return `${quote(objectName(room, trigger.entity))} s’éteint`;
    case 'changes': return `${quote(objectName(room, trigger.entity))} change`;
    case 'connected': return 'le joueur se connecte';
    case 'idle': return `rien n’est tapé depuis ${trigger.seconds} s`;
  }
}

/** Quand la plaque s’allume → répond « … » (dite maintenant si ouvert, sinon gardée). */
export function inboundSentence(room: Room, inbound: TerminalInbound): string {
  return `Quand ${triggerWords(room, inbound.on)}${inbound.if ? ' (sous condition)' : ''} → ${responseWords(room, inbound.response)} (${strategyWords[inbound.strategy]})`;
}

const kindWords = { flag: 'oui / non', number: 'nombre', text: 'texte' } as const;
const scopeWords = { session: 'le temps d’une session', terminal: 'dans ce terminal', game: 'pour toute la partie' } as const;

export function variableSentence(variable: TerminalVariable): string {
  const start = variable.initial === undefined ? '' : `, au départ ${typeof variable.initial === 'boolean' ? (variable.initial ? 'oui' : 'non') : quote(String(variable.initial))}`;
  return `${variable.label} — ${kindWords[variable.kind]}, ${scopeWords[variable.scope]}${start}`;
}

export function dialogueSentence(dialogue: Dialogue): string {
  return `${dialogue.label} — ${dialogue.nodes.length} étape${dialogue.nodes.length > 1 ? 's' : ''}${dialogue.group ? ` (${dialogue.group})` : ''}`;
}

// ---- Conditions, threads, blocks (docs/49) ------------------------------------------------------

type Named = Pick<TerminalProgram, 'variables' | 'commands' | 'dialogues' | 'hints' | 'blocks' | 'topics'>;
const named = (list: readonly { readonly id: string; readonly label?: string; readonly name?: string }[], id: string) => {
  const found = list.find(item => item.id === id);
  return quote(found?.label ?? found?.name ?? id);
};
const yes = (flag: boolean, when: string, otherwise: string) => (flag ? when : otherwise);

/** One term in words: those of Orchestrer as Orchestrer says them, the others likewise. */
export function termSentence(room: Room, program: Named, term: TerminalTerm): string {
  if ('entity' in term || 'memory' in term || 'clip' in term) {
    // A memory picked as a signal reads as the memory it is.
    const memory = 'entity' in term && room.memories?.some(item => item.id === term.entity) && !room.entities.some(item => item.id === term.entity);
    const read = memory ? ('is' in term ? { memory: term.entity, is: term.is } : { memory: term.entity, compare: term.compare, value: term.value }) : term;
    return termText(room, read as LeafTerm);
  }
  if ('var' in term) {
    const name = `la variable ${named(program.variables, term.var)}`;
    if ('is' in term) return `${name} vaut ${term.is ? 'oui' : 'non'}`;
    if ('equals' in term) return `${name} vaut ${quote(term.equals)}`;
    return `${name} ${comparisonWords[term.compare]} ${plainNumber(term.value)}`;
  }
  if ('count' in term) return `${counterWords[term.count]} : ${comparisonWords[term.compare]} ${plainNumber(term.value)}`;
  if ('command' in term) return `la commande ${named(program.commands, term.command)} ${yes(term.used, 'a déjà servi', 'n’a pas encore servi')}`;
  if ('dialogue' in term) return `la conversation ${named(program.dialogues, term.dialogue)} ${yes(term.seen, 'a été vue', 'n’a pas encore été vue')}`;
  if ('hint' in term) return `l’indice ${quote(term.hint)} ${yes(term.shown, 'a été montré', 'n’a pas encore été montré')}`;
  if ('carries' in term) return `le robot porte ${quote(objectName(room, term.carries))}`;
  if ('disk' in term) return `la disquette ${quote(objectName(room, term.disk))} est dans la fente`;
  if ('capability' in term) return `le robot a la capacité ${quote(capabilityLabels[term.capability])}`;
  if ('mode' in term) return `le terminal est en mode ${quote(terminalModeWords[term.mode])}`;
  if ('received' in term) return `le message ${quote(term.received)} est arrivé`;
  if ('arg' in term) return `l’argument ${term.arg + 1} de la commande ${term.equals === undefined ? 'est donné' : `vaut ${quote(term.equals)}`}`;
  if ('zone' in term) return `le robot ${yes(term.is, 'est dans', 'n’est pas dans')} ${quote(objectName(room, term.zone))}`;
  if ('objective' in term) {
    const step = room.objectives?.steps.find(item => item.id === term.objective) as { label?: string } | undefined;
    return `l’étape ${quote(step?.label ?? term.objective)} ${yes(term.done, 'est atteinte', 'n’est pas encore atteinte')}`;
  }
  if ('block' in term) return `${named(program.blocks, term.block)} ${yes(term.is, 'est vrai', 'est faux')}`;
  if ('stat' in term) return `${PLAY_STATS[term.stat].label} de la partie ${comparisonWords[term.compare]} ${plainNumber(term.value)}`;
  if ('played' in term) return `le joueur compte ${comparisonWords[term.compare]} ${plainNumber(term.value)} ${historyTermWords[term.played]}`;
  if ('lastEnding' in term) return `la partie précédente ${yes(term.is, 'a fini', 'n’a pas fini')} : ${historyEndingWords[term.lastEnding]}`;
  if ('ziaMood' in term) return `ZIA ${yes(term.is, 'est', 'n’est pas')} ${ZIA_MOODS[term.ziaMood].label}`;
  if ('ziaAffection' in term) return `l’affection de ZIA ${comparisonWords[term.ziaAffection]} ${plainNumber(term.value)}`;
  if ('ziaHeard' in term) return `ZIA a entendu ${heardName(room.ziaKeywords, term.ziaHeard)} ${comparisonWords[term.compare]} ${plainNumber(term.value)} fois`;
  return `le fil ${named(program.topics, term.topic)} ${yes(term.told, 'a été raconté', 'n’a pas encore été raconté')}`;
}

/** A whole condition: « et », « ou », « pas », groups inside parentheses. Empty: « toujours ». */
export function conditionSentence(room: Room, program: Named, condition: TerminalCondition | undefined, nested = false): string {
  if (!condition) return 'toujours';
  if ('not' in condition) return `pas : ${conditionSentence(room, program, condition.not, true)}`;
  if ('all' in condition || 'any' in condition) {
    const items = 'all' in condition ? condition.all : condition.any;
    const joined = items.map(item => conditionSentence(room, program, item, true)).join('all' in condition ? ' et ' : ' ou ');
    return nested && items.length > 1 ? `(${joined})` : joined;
  }
  return termSentence(room, program, condition);
}

/** À la connexion, si … : répond « … » (une seule fois, priorité 10). */
export function topicSentence(room: Room, program: Named, topic: TerminalTopic): string {
  const when = topic.when === 'connection'
    ? `À la connexion${topic.if ? `, si ${conditionSentence(room, program, topic.if)}` : ''}`
    : `Dès que ${topic.if ? conditionSentence(room, program, topic.if) : '(condition à choisir)'}`;
  const said = responseWords(room, topic.response);
  const goto = topic.response.goto ? `ouvre la conversation ${named(program.dialogues, topic.response.goto.dialogue)}` : '';
  const body = goto && said === 'ne dit rien' ? goto : [said, goto].filter(Boolean).join(', ');
  const flags = [topic.once ? 'une seule fois' : 'à chaque fois', topic.priority ? `priorité ${topic.priority}` : ''].filter(Boolean);
  return `${when} : ${body} (${flags.join(', ')})`;
}

/** « Prêt » = la porte est ouverte et le robot est dans « Devant la console ». */
export function blockSentence(room: Room, program: Named, block: TerminalBlock): string {
  return `${quote(block.label)} = ${conditionSentence(room, program, block.if)}`;
}
