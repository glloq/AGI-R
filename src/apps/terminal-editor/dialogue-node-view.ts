import type { AiCastId } from '../../content/ai-cast';
import { consoleFaces } from '../../content/console-faces';
import { comesBack, dialogueStarters, nodeOuts, type NodeOut } from '../../content/dialogue-edit';
import { DIALOGUE_LIMITS, DIALOGUE_LOOPS, DIALOGUE_WAIT_LOOKS, exitTargets, speakerOf, type Dialogue, type DialogueNode, type DialogueNudge } from '../../content/dialogues';
import { conditionText, triggerText } from '../../content/reaction-words';
import { shownText } from '../../content/live-text';
import type { Room } from '../../content/room';
import { artworkNames } from '../../content/surface-materials';
import { ZIA_DIRECTIONS, ZIA_MOODS } from '../../content/zia';
import { ziaSays } from '../../content/zia-lines';
import { normalizeWords, wordFamilies } from '../../content/zia-answers';

/**
 * ZN-2 (docs/166, greg 2026-12-23): what a node does, read on the node itself — its settings in the
 * words of the inspector, wrapped; from afar, its sign and the one thing that matters. Pure: the
 * graph draws these lines.
 */
export interface NodeRow {
  readonly out: NodeOut;
  /** « 🎲 3 »: how many nodes it may lead to, and how one is picked. */
  readonly many: string;
  /** The words listened for, the condition of a case. */
  readonly detail?: string | undefined;
  /** Top of the row in the node. */
  readonly y: number;
  readonly height: number;
}
export interface NodeText {
  /** The settings, one line each. */
  readonly lines: readonly string[];
  /** The same in full, for the tooltip. */
  readonly full: string;
  /** Seen from afar. */
  readonly far: string;
  readonly rows: readonly NodeRow[];
  readonly height: number;
  /** Something the author forgot. */
  readonly warning?: string | undefined;
}

export const HEAD = 24;
const LINE = 14;
const CHARS = 31;

/** `text` cut in at most `lines` lines of `size` characters, between words. */
export function wrap(text: string, size: number, lines: number): string[] {
  const out: string[] = [];
  let line = '';
  for (const word of text.split(/\s+/).filter(Boolean)) {
    if (line && line.length + 1 + word.length > size) { out.push(line); line = word; } else line = line ? `${line} ${word}` : word;
  }
  if (line) out.push(line);
  const kept = out.slice(0, lines).map(item => clip(item, size));
  if (out.length > lines) kept[lines - 1] = `${clip(kept[lines - 1]!, size - 1).replace(/…$/, '')}…`;
  return kept;
}
const clip = (text: string, size: number) => (text.length > size ? `${text.slice(0, size - 1)}…` : text);

/** What a group of words listens for, as it is compared: small letters, no accents. */
export function heardWords(room: Pick<Room, 'ziaKeywords'>, out: Extract<DialogueNode, { kind: 'typed' }>['outs'][number]) {
  const families = wordFamilies(room.ziaKeywords);
  const how = { any: '', all: 'tous : ', order: 'dans l’ordre : ', code: 'code : ' }[out.match ?? 'any'];
  const heard = [...out.words.map(normalizeWords), ...(out.families ?? []).map(id => `#${families.find(item => item.id === id)?.label ?? id}`)];
  return heard.length ? how + heard.join(', ') : 'aucun mot';
}

/** REPLIQUES-3: « ⏰ relance après 20 s, 2 fois ». */
const nudged = (nudge: DialogueNudge | undefined) => (nudge ? [`⏰ relance après ${String(nudge.after).replace('.', ',')} s, ${nudge.times} fois`] : []);

export function nodeText(room: Room, dialogue: Dialogue, node: DialogueNode, speaker: AiCastId = speakerOf(dialogue, 'who' in node ? node : {})): NodeText {
  const named = (text: string) => shownText(text, room.memories);
  const said = (text: string, max = 3) => wrap(`« ${text} »`, CHARS, max);
  let lines: string[] = [];
  let full = '';
  let far = '';
  let warning: string | undefined;
  const details: (string | undefined)[] = [];
  const set = (words: string, max = 3, short = words) => { full = words; lines = wrap(words, CHARS, max); far = short; };
  switch (node.kind) {
    case 'start': {
      // LIENS-30 (docs/140): what launches it, in the words of « Orchestrer ».
      const when = dialogueStarters(room, dialogue.id).flatMap(reaction => reaction.when.map(trigger => triggerText(room, trigger)));
      set(when.length ? `quand ${when.join(' ou ')}` : 'pas encore lancé', 2, 'Départ');
      break;
    }
    case 'end': set(node.send ? `envoie « ${node.send} »` : 'la conversation s’arrête', 2, node.send ?? 'Fin'); break;
    case 'say': {
      const text = named(node.text ?? (node.say ? ziaSays(node.say, node.mood ?? 'neutral', 0, room.ziaReplies, node.direction, speaker)?.text ?? node.say : ''));
      const extras = [
        node.say !== undefined ? `réplique « ${node.say} »` : '', node.mood ? `☺ ${ZIA_MOODS[node.mood].label}` : '',
        node.direction ? `${ZIA_DIRECTIONS[node.direction].symbol} ${ZIA_DIRECTIONS[node.direction].words}` : '', node.image ? `🖼 ${artworkNames[node.image]}` : '',
      ].filter(Boolean).join(' · ');
      full = `« ${text} »${extras ? `\n${extras}` : ''}`;
      lines = [...said(text), ...(extras ? [clip(extras, CHARS)] : [])];
      far = text;
      break;
    }
    case 'choice':
      full = far = named(node.text);
      lines = [...said(full, 2), ...nudged(node.nudge)];
      break;
    case 'typed':
      full = node.text === undefined ? 'écoute ce que le joueur écrit' : named(node.text);
      far = `${node.text === undefined ? 'Écoute :' : full} ${node.outs.map(out => out.label).join(' / ')}`;
      lines = node.text === undefined ? ['écoute, sans rien demander'] : said(full, 2);
      lines = [...lines, ...nudged(node.nudge)];
      details.push(...node.outs.map(out => heardWords(room, out)), ...(node.chat ? ['autre chose : elle répond, puis attend encore'] : []));
      if (node.outs.some(out => !out.words.length && !out.families?.length)) warning = 'un groupe n’écoute aucun mot';
      break;
    case 'if': set(`si ${conditionText(room, node.if)}`, 4, conditionText(room, node.if)); break;
    case 'cases':
      full = node.cases.map((item, at) => `${at ? 'sinon si' : 'si'} ${conditionText(room, item.if)}`).join('\n');
      lines = ['la première condition vraie'];
      far = nodeOuts(node).map(out => out.label).join(' / ');
      details.push(...node.cases.map(item => conditionText(room, item.if)));
      break;
    case 'loop': {
      const times = `${node.times} fois`;
      const test = node.if ? conditionText(room, node.if) : '';
      if (node.mode === 'times') set(`répète ${times}`, 1, `× ${node.times}`);
      else set(`${node.mode === 'do' ? 'une fois, puis tant que' : 'tant que'} ${test} (au plus ${times})`, 4, `tant que ${test}`);
      if (!comesBack(dialogue, node.id, 'body')) warning = 'aucun tour ne revient ici';
      break;
    }
    case 'net': set('le meilleur canal là où est R-01', 2, 'Réseau ?'); break;
    case 'wait': set(`${String(node.seconds).replace('.', ',')} s${node.look === 'none' ? '' : `, ${DIALOGUE_WAIT_LOOKS[node.look]}`}`, 1, `${String(node.seconds).replace('.', ',')} s`); break;
    case 'mood': set([node.mood ? `devient ${ZIA_MOODS[node.mood].label}` : '', node.affection ? `affection ${node.affection > 0 ? '+' : '−'}${Math.abs(node.affection)}` : ''].filter(Boolean).join(', ') || 'rien ne change', 2); break;
    case 'face': set(`${consoleFaces[node.face]?.label ?? node.face}, ${String(node.seconds).replace('.', ',')} s`, 2, consoleFaces[node.face]?.label ?? node.face); break;
  }
  let y = HEAD + (lines.length + (warning ? 1 : 0)) * LINE + 4;
  const rows = nodeOuts(node).map((out, at): NodeRow => {
    const count = exitTargets(out).length;
    const row = { out, many: count > 1 ? `${out.vary === 'order' ? '⇉' : '🎲'} ${count}` : '', detail: details[at], y, height: details[at] === undefined ? 20 : 32 };
    y += row.height;
    return row;
  });
  return { lines, full, far, rows, height: y + 4, ...(warning ? { warning } : {}) };
}

/** What a loop does, in the inspector. */
export const loopModes = Object.entries(DIALOGUE_LOOPS);
export const loopLimit = DIALOGUE_LIMITS.turns;
export { clip };
