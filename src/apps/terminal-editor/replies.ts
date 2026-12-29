import { aiCast, type AiCastId } from '../../content/ai-cast';
import { CAST_LINES } from '../../content/cast-lines';
import { shownText } from '../../content/live-text';
import type { Room } from '../../content/room';
import { type Step, innerLists } from '../../content/reactions';
import { ziaOwnLines } from '../../content/zia-lines';
import { ZIA_INTENT_MOODS, ZIA_INTENTS, ZIA_MOODS, ZIA_REPLY_LIMITS, ziaIntents, ziaMoods, ziaReplyChoices, type ZiaIntent, type ZiaMood, type ZiaReply } from '../../content/zia';
import { area, button, choice, field, h, input, lines, spokenField } from './dom';

/**
 * « Répliques de ZIA » (lot Z-10, greg answer 483): her typical replies, reusable bricks of the
 * level's logic. Hers (oui, non, énervée, boude, direction, BIG Z…) are listed with their lines in
 * each tone; the author may rewrite one for the level, or add a meaning of their own, as lines of
 * the same sense (one drawn each time). Used by « ZIA répond » in the graph and « ZIA écrit » in
 * Orchestrer. The list is at the centre, the chosen reply's settings at the right.
 */

export interface RepliesHost {
  room(): Room | undefined;
  commit(room: Room): boolean;
  report(text: string): void;
  chosen(): string | undefined;
  choose(id: string | undefined): void;
  /** ZUX-10: the AI chosen above; the replies are shown in her voice. */
  who?(): AiCastId;
}

const isIntent = (id: string): id is ZiaIntent => id in ZIA_INTENTS;
const capital = (text: string) => text.replace(/^./u, first => first.toUpperCase());

/** Where a reply is used: « ZIA écrit » of the reactions, « ZIA répond » of the dialogues. */
export function replyUses(room: Room, id: string): string[] {
  const uses: string[] = [];
  const walk = (steps: readonly Step[], where: string) => {
    for (const step of steps) {
      if (step.do === 'zia' && step.say === id) uses.push(where);
      for (const [, inner] of innerLists(step)) walk(inner, where);
    }
  };
  for (const reaction of room.reactions ?? []) walk(reaction.do, `Orchestrer : ${reaction.label ?? reaction.id}`);
  // ZUX-10: the dialogues of the ZIA tab (a message node « Ce qu'elle dit »).
  for (const dialogue of room.dialogues ?? []) {
    for (const node of dialogue.nodes) if (node.kind === 'say' && node.say === id) uses.push(`Dialogue « ${dialogue.label} » › ${node.id}`);
  }
  for (const program of room.terminals ?? []) {
    for (const dialogue of program.dialogues) {
      for (const node of dialogue.nodes) if (node.type === 'zia' && node.say === id) uses.push(`Conversation « ${dialogue.label} » › ${node.id}`);
    }
  }
  return uses;
}

export function renderReplies(host: RepliesHost, panel: HTMLElement, settings: HTMLElement) {
  const room = host.room();
  if (!room) return;
  const own = room.ziaReplies ?? [];
  const put = (next: readonly ZiaReply[], text: string) => {
    const current = host.room();
    if (!current) return false;
    const candidate = { ...current, ziaReplies: [...next] } as Room;
    if (!next.length) delete (candidate as { ziaReplies?: unknown }).ziaReplies;
    const done = host.commit(candidate);
    if (done) host.report(text);
    return done;
  };
  const add = () => {
    if (own.length >= ZIA_REPLY_LIMITS.replies) { host.report(`Au plus ${ZIA_REPLY_LIMITS.replies} répliques dans un niveau.`); return; }
    const taken = new Set([...own.map(reply => reply.id), ...ziaIntents]);
    let id = 'replique';
    for (let n = 2; taken.has(id); n++) id = `replique-${n}`;
    if (put([...own, { id, label: 'Nouvelle réplique', lines: ['…'] }], 'Réplique ajoutée : écrivez ses phrases à droite.')) host.choose(id);
  };

  const who = host.who?.() ?? 'zia';
  const name = aiCast[who].name;
  /** Her lines for a meaning of hers (ZIA's own, or the cast's, IA-5). */
  const linesOf = (intent: ZiaIntent) => who === 'zia' ? ziaOwnLines(intent) : CAST_LINES[who][intent].warm;
  panel.append(h('p', { className: 'term-note', textContent: `Les répliques types de ${name} : plusieurs phrases de même sens, une tirée à chaque fois selon son humeur. Elles servent dans les dialogues (« Ce qu’elle dit » d’un message) et dans Orchestrer (« Une IA écrit »). Chaque IA dit le même sens avec sa voix ; une réplique réécrite pour ce niveau vaut pour toutes. Aucune IA ne valide une solution : la réponse d’une énigme passe par le formulaire de BIG Z.` }));
  const list = h('ul', { className: 'term-cards zia-replies' });
  list.dataset.ziaReplies = '';
  const chosen = host.chosen() ?? 'yes';
  for (const [id, label] of ziaReplyChoices(own)) {
    const mine = own.find(reply => reply.id === id);
    const sample = mine?.lines ?? (isIntent(id) ? linesOf(id) : []);
    const card = button('', () => host.choose(id), 'Régler cette réplique (à droite)', { ziaReply: id });
    card.className = 'term-card zia-reply-card';
    card.setAttribute('aria-pressed', String(id === chosen));
    card.append(
      h('strong', { textContent: mine ? mine.label : capital(ZIA_INTENTS[id as ZiaIntent]) }),
      h('span', { className: 'term-badge', textContent: mine ? (isIntent(id) ? 'réécrite' : 'à vous') : `voix de ${name}` }),
      h('span', { className: 'term-note', textContent: shownText(sample.slice(0, 2).map(line => `« ${line} »`).join(' '), room.memories) }),
    );
    void label;
    list.append(h('li', {}, card));
  }
  panel.append(list, button('＋ Nouvelle réplique', add, 'Une réplique de ce niveau : un nom, des phrases de même sens', { ziaReplyAdd: '' }));

  // The settings of the chosen reply.
  const mine = own.find(reply => reply.id === chosen);
  const fiche = h('section', { className: 'term-fiche' });
  fiche.dataset.ziaReplyFiche = chosen;
  const uses = replyUses(room, chosen);
  if (!mine && isIntent(chosen)) {
    fiche.append(h('h3', { textContent: capital(ZIA_INTENTS[chosen]) }), h('p', { className: 'term-note', textContent: `Sa réplique, la même dans tous les niveaux${ZIA_INTENT_MOODS[chosen] ? ` ; elle la rend ${ZIA_MOODS[ZIA_INTENT_MOODS[chosen]!].label}` : ''}.${chosen === 'direction' ? ' « {dir} » devient la direction choisie (à gauche, tout droit…), sa flèche s’affiche en grand.' : ''}` }));
    // ZUX-10: the chosen AI's lines first, in her three tones.
    for (const [tone, mood, key] of [['Calme ou joyeuse', 'neutral', 'warm'], ['Taquine ou curieuse', 'mischief', 'teasing'], ['Vexée, inquiète ou fatiguée', 'sulky', 'low']] as const) {
      const said = who === 'zia' ? ziaOwnLines(chosen, mood) : CAST_LINES[who][chosen][key] ?? CAST_LINES[who][chosen].warm;
      fiche.append(h('h4', { textContent: `${name}, ${tone.toLowerCase()}` }), h('ul', {}, ...said.map(line => h('li', { textContent: line }))));
    }
    // Lot IA-5: the same meaning in the voice of the other AIs of the cast.
    const others = h('ul', { className: 'zia-cast-lines' });
    others.dataset.ziaCastLines = chosen;
    const voices: [AiCastId, readonly string[]][] = [['zia', ziaOwnLines(chosen)], ...(Object.entries(CAST_LINES) as [Exclude<AiCastId, 'zia'>, (typeof CAST_LINES)[keyof typeof CAST_LINES]][]).map(([id, lines]) => [id, lines[chosen].warm] as [AiCastId, readonly string[]])];
    for (const [speaker, said] of voices) {
      if (speaker === who) continue;
      const item = h('li', {}, h('b', { textContent: `${aiCast[speaker].name} : ` }), said.slice(0, 3).map(line => `« ${line} »`).join(' '));
      item.style.borderLeft = `3px solid ${aiCast[speaker].ink}`;
      others.append(item);
    }
    fiche.append(h('h4', { textContent: 'Dans la bouche des autres IA' }), others,
      h('p', { className: 'term-hint', textContent: 'Quand un message de dialogue ou « Une IA écrit » fait parler une IA, la réplique prend sa voix. Une réplique réécrite pour ce niveau vaut pour toutes.' }));
    fiche.append(button('Réécrire pour ce niveau', () => {
      put([...own, { id: chosen, label: capital(ZIA_INTENTS[chosen]), lines: [...linesOf(chosen)], ...(ZIA_INTENT_MOODS[chosen] ? { mood: ZIA_INTENT_MOODS[chosen] } : {}) }], 'Réplique copiée dans le niveau : changez ses phrases.');
    }, 'Ses phrases deviennent celles du niveau, à modifier', { ziaReplyRewrite: '' }));
  } else if (mine) {
    const index = own.indexOf(mine);
    const update = (change: Partial<ZiaReply>, text: string) => put(own.map((reply, at) => (at === index ? { ...reply, ...change } : reply)), text);
    fiche.append(h('h3', { textContent: mine.label }));
    fiche.append(field('Nom', input(mine.label, value => {
      const label = value.trim().slice(0, 40);
      if (label && label !== mine.label) update({ label }, `Réplique renommée « ${label} ».`);
    }, 'text', 'Nom de la réplique', `reply.${mine.id}.label`)));
    if (!isIntent(mine.id)) fiche.append(h('p', { className: 'term-note', textContent: `Identifiant : ${mine.id}` }));
    const text = area(mine.lines.join('\n'), value => {
      const next = [...new Set(lines(value).map(line => line.slice(0, ZIA_REPLY_LIMITS.line)))].slice(0, ZIA_REPLY_LIMITS.lines);
      if (!next.length) { host.report('Une réplique garde au moins une phrase.'); return; }
      if (next.join('\n') !== mine.lines.join('\n')) update({ lines: next }, `${next.length} phrase${next.length > 1 ? 's' : ''} de même sens.`);
    }, 6, 'Phrases de même sens (une par ligne)', `reply.${mine.id}.lines`);
    text.dataset.ziaReplyLines = '';
    fiche.append(...spokenField(`Phrases de même sens (une par ligne, ${ZIA_REPLY_LIMITS.lines} au plus ; « {dir} » : la direction)`, text, room.memories));
    fiche.append(field('Humeur qu’elle donne', choice([['', 'aucune (humeur gardée)'], ...ziaMoods.map(mood => [mood, ZIA_MOODS[mood].label] as const)], mine.mood ?? '', value => {
      const next: ZiaReply = { ...mine, mood: value as ZiaMood };
      if (!value) delete (next as { mood?: ZiaMood }).mood;
      put(own.map((reply, at) => (at === index ? next : reply)), value ? `Elle sera ${ZIA_MOODS[value as ZiaMood].label}.` : 'Humeur gardée.');
    }, 'Humeur qu’elle donne', `reply.${mine.id}.mood`)));
    fiche.append(button(isIntent(mine.id) ? 'Revenir à ses phrases' : 'Supprimer la réplique', () => {
      if (put(own.filter((_, at) => at !== index), isIntent(mine.id) ? 'Elle reprend ses propres phrases.' : 'Réplique supprimée (Ctrl+Z pour revenir).') && !isIntent(mine.id)) host.choose(undefined);
    }, uses.length && !isIntent(mine.id) ? 'Encore utilisée : les vérifications la signaleront' : 'Retirer du niveau', { ziaReplyRemove: '' }));
  }
  fiche.append(h('h4', { textContent: 'Utilisée par' }), h('ul', {}, ...(uses.length ? uses.map(use => h('li', { textContent: use })) : [h('li', { textContent: '— rien pour l’instant —' })])));
  settings.append(fiche);
}
