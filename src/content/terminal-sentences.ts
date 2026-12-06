import type { Room } from './room';
import { effectKinds, strategyWords } from './terminal-parts';
import {
  hintLevels, type Dialogue, type TerminalCommand, type TerminalEffect, type TerminalHint, type TerminalInbound, type TerminalResponse, type TerminalVariable,
} from './terminals';

/**
 * The elements of the level's terminal read as one sentence each (docs/48 § 6.1, U3), like the
 * rules of Automatiser: the page lists them so, and opens the form of the one clicked. Words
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
