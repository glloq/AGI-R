import { aiCast, type AiCastId } from '../../content/ai-cast';
import type { Room } from '../../content/room';
import { conditionTerms, reactionConditions, type Condition } from '../../content/reactions';
import { ZIA_AFFECTION_START, ZIA_AFFECTION_TONES, ZIA_MOODS, ziaMoods, type ZiaMood } from '../../content/zia';
import { ziaSays } from '../../content/zia-lines';
import { walkSteps } from '../../content/zia-exchanges';
import { entriesOf } from '../../content/zia-keywords';
import { ruleOf, talkLabel, talkThemes } from '../../content/talk/base';
import { voiceOf } from './talk-panel';
import { button, h } from './dom';
import { paintCastFace } from './cast-bar';
import type { ExchangesHost } from './exchanges';

/**
 * « Humeurs » of the atelier ZIA (lot ZA-4, greg's answer 488): her nine moods with her face and
 * one of her lines in each, where the level sets them; then her affection for R-01 (0 to 100, 50
 * at first, kept between plays): what raises or lowers it, and the conditions that read it.
 * Lot ALL-IA (greg 2026-12-20): the same page for each AI of the cast, her face, her lines, her own affection.
 */
export function renderMoods(host: ExchangesHost & { open(id: string): void }, panel: HTMLElement, settings: HTMLElement) {
  const room = host.room();
  if (!room) return;
  const open = (use: Partial<Use>) => { if (use.id) { if (use.dialogue) host.openDialogue?.(use.id); else host.open(use.id); } };
  const who = host.who?.() ?? 'zia';
  const name = aiCast[who].name;
  const uses = moodUses(room, who);
  const cards = ziaMoods.map(mood => {
    const canvas = h('canvas', { width: 64, height: 64 });
    void paintCastFace(canvas, who, ZIA_MOODS[mood].face);
    const line = ziaSays('hello', mood, 1, undefined, undefined, who)?.text ?? '';
    const where = uses.moods.get(mood) ?? [];
    const card = h('article', { className: 'zia-mood' }, canvas,
      h('div', {}, h('h4', { textContent: ZIA_MOODS[mood].label }), h('p', { className: 'zia-sample', textContent: `« ${line} »` }),
        where.length ? h('p', {}, `Dans ${where.length} message${where.length > 1 ? 's' : ''} : `, ...where.slice(0, 3).flatMap((use, at) => [at ? ', ' : '', button(use.label, () => open(use), 'Ouvrir')]))
          : h('p', { className: 'term-hint', textContent: 'Aucun message ne la met dans cette humeur.' })));
    card.dataset.ziaMoodCard = mood;
    return card;
  });
  panel.dataset.ziaMoodsOf = who;
  panel.append(h('div', { className: 'zia-thread-head' }, h('h3', { textContent: `Humeurs de ${name}` }),
    h('p', { className: 'term-hint', textContent: 'Chaque message peut changer son humeur : son visage, le ton de ses répliques types et la couleur de sa bulle suivent. Son humeur revient à la partie suivante du joueur.' })),
  h('div', { className: 'zia-moods' }, ...cards));

  // Her affection.
  const raise = uses.affection.filter(use => use.by > 0);
  const lower = uses.affection.filter(use => use.by < 0);
  const list = (items: typeof uses.affection) => h('ul', {}, ...items.map(use => h('li', {}, use.id ? button(use.label, () => open(use), 'Ouvrir') : use.label, ` (♥ ${use.by > 0 ? '+' : ''}${use.by})`)));
  const block = h('section', { className: 'zia-affection' },
    h('h3', { textContent: `♥ Affection de ${name} pour R-01` }),
    h('p', { textContent: `De 0 à 100, ${ZIA_AFFECTION_START} à la première partie, gardée d’une partie à l’autre. Sous ${ZIA_AFFECTION_TONES.cold}, ses répliques types prennent un ton vexé ; au-dessus de ${ZIA_AFFECTION_TONES.warm}, un ton joyeux (sauf si le message choisit l’humeur). La condition « Affection de ${name} » (nœud Condition d’un dialogue, Orchestrer) la lit.` }),
    h('h4', { textContent: 'La font monter' }), raise.length ? list(raise) : h('p', { className: 'term-hint', textContent: 'Rien : réglez « ♥ » dans une bulle ou un mot-clé.' }),
    h('h4', { textContent: 'La font baisser' }), lower.length ? list(lower) : h('p', { className: 'term-hint', textContent: 'Rien.' }),
    h('h4', { textContent: 'La lisent' }), uses.reads.length ? h('ul', {}, ...uses.reads.map(use => h('li', {}, button(use.label, () => open(use), 'Ouvrir')))) : h('p', { className: 'term-hint', textContent: 'Aucune condition ne la lit encore.' }));
  block.dataset.ziaAffectionSummary = who;
  settings.append(block);
}

/** An exchange (or a dialogue, lot ALL-IA) that uses a mood or the affection. */
interface Use { id: string; label: string; dialogue?: true }

/** Where the level sets each mood of `who` and changes or reads her affection. */
export function moodUses(room: Room, who: AiCastId = 'zia') {
  const moods = new Map<ZiaMood, Use[]>();
  const affection: (Partial<Use> & { label: string; by: number })[] = [];
  const reads: Use[] = [];
  const readsTerm = (condition: Condition) => [...conditionTerms(condition)].some(term => 'ziaAffection' in term && (term.who ?? 'zia') === who);
  for (const reaction of room.reactions ?? []) {
    const use = { id: reaction.id, label: reaction.label };
    if ([...reactionConditions(reaction)].some(readsTerm)) reads.push(use);
    for (const { step } of walkSteps(reaction.do)) {
      if (step.do !== 'zia' || (step.who ?? 'zia') !== who) continue;
      if (step.mood) {
        const list = moods.get(step.mood) ?? [];
        if (!list.some(item => item.id === use.id)) list.push(use);
        moods.set(step.mood, list);
      }
      if (step.affection) affection.push({ ...use, by: step.affection });
    }
  }
  for (const entry of entriesOf(room.ziaKeywords, who)) if (entry.affection) affection.push({ label: `mot-clé « ${entry.words[0] ?? entry.families?.[0] ?? entry.id} »`, by: entry.affection });
  // docs/192: her base of conversation moves it too.
  const voice = voiceOf(who);
  const talk = room.ziaKeywords?.talk?.[who];
  if (voice && talk) for (const theme of talkThemes) {
    const by = Math.round((ruleOf(theme).by ?? 0) * voice.heart);
    if (by && !talk.off?.includes(theme)) affection.push({ label: `base de discussion, « ${talkLabel(theme)} »`, by });
  }
  // Lot ALL-IA: the dialogues' mood nodes and conditions count too.
  for (const dialogue of room.dialogues ?? []) {
    const use: Use = { id: dialogue.id, label: `dialogue « ${dialogue.label} »`, dialogue: true };
    for (const node of dialogue.nodes) {
      const speaker = ('who' in node && node.who) || dialogue.who || 'zia';
      if (node.kind === 'mood' && speaker === who) {
        if (node.affection) affection.push({ ...use, by: node.affection });
        if (node.mood) {
          const list = moods.get(node.mood) ?? [];
          if (!list.some(item => item.id === use.id)) list.push(use);
          moods.set(node.mood, list);
        }
      }
      const read = node.kind === 'cases' ? node.cases.map(item => item.if) : (node.kind === 'if' || node.kind === 'loop') && node.if ? [node.if] : [];
      if (read.some(readsTerm) && !reads.some(item => item.id === use.id)) reads.push(use);
    }
  }
  return { moods, affection, reads };
}
