import { consoleFaces } from '../../content/console-faces';
import type { Room } from '../../content/room';
import type { Term } from '../../content/reactions';
import { ZIA_AFFECTION_START, ZIA_AFFECTION_TONES, ZIA_MOODS, ziaMoods, type ZiaMood } from '../../content/zia';
import { ziaSays } from '../../content/zia-lines';
import { walkSteps } from '../../content/zia-exchanges';
import { paintFace } from '../../rendering/console/face-painter';
import { button, h } from './dom';
import type { ExchangesHost } from './exchanges';

/**
 * « Humeurs » of the atelier ZIA (lot ZA-4, greg's answer 488): her nine moods with her face and
 * one of her lines in each, where the level sets them; then her affection for R-01 (0 to 100, 50
 * at first, kept between plays): what raises or lowers it, and the conditions that read it.
 */
export function renderMoods(host: ExchangesHost & { open(id: string): void }, panel: HTMLElement, settings: HTMLElement) {
  const room = host.room();
  if (!room) return;
  const uses = moodUses(room);
  const cards = ziaMoods.map(mood => {
    const canvas = h('canvas', { width: 64, height: 64 });
    const g = canvas.getContext('2d');
    if (g) {
      g.fillStyle = '#041a0b';
      g.fillRect(0, 0, 64, 64);
      paintFace(g, consoleFaces[ZIA_MOODS[mood].face], 32, 33, 22, '#a6ff3a');
    }
    const line = ziaSays('hello', mood, 1)?.text ?? '';
    const where = uses.moods.get(mood) ?? [];
    const card = h('article', { className: 'zia-mood' }, canvas,
      h('div', {}, h('h4', { textContent: ZIA_MOODS[mood].label }), h('p', { className: 'zia-sample', textContent: `« ${line} »` }),
        where.length ? h('p', {}, `Dans ${where.length} message${where.length > 1 ? 's' : ''} : `, ...where.slice(0, 3).flatMap((use, at) => [at ? ', ' : '', button(use.label, () => host.open(use.id), 'Ouvrir cet échange')]))
          : h('p', { className: 'term-hint', textContent: 'Aucun message ne la met dans cette humeur.' })));
    card.dataset.ziaMoodCard = mood;
    return card;
  });
  panel.append(h('div', { className: 'zia-thread-head' }, h('h3', { textContent: 'Humeurs de ZIA' }),
    h('p', { className: 'term-hint', textContent: 'Chaque message peut changer son humeur : son visage, le ton de ses répliques types et la couleur de sa bulle suivent. Son humeur revient à la partie suivante du joueur.' })),
  h('div', { className: 'zia-moods' }, ...cards));

  // Her affection.
  const raise = uses.affection.filter(use => use.by > 0);
  const lower = uses.affection.filter(use => use.by < 0);
  const list = (items: typeof uses.affection) => h('ul', {}, ...items.map(use => h('li', {}, use.id ? button(use.label, () => host.open(use.id!), 'Ouvrir cet échange') : use.label, ` (♥ ${use.by > 0 ? '+' : ''}${use.by})`)));
  const block = h('section', { className: 'zia-affection' },
    h('h3', { textContent: '♥ Affection pour R-01' }),
    h('p', { textContent: `De 0 à 100, ${ZIA_AFFECTION_START} à la première partie, gardée d’une partie à l’autre. Sous ${ZIA_AFFECTION_TONES.cold}, ses répliques types prennent un ton vexé ; au-dessus de ${ZIA_AFFECTION_TONES.warm}, un ton joyeux (sauf si le message choisit l’humeur). La condition « Affection de ZIA » d’Automatiser la lit.` }),
    h('h4', { textContent: 'La font monter' }), raise.length ? list(raise) : h('p', { className: 'term-hint', textContent: 'Rien : réglez « ♥ » dans une bulle ou un mot-clé.' }),
    h('h4', { textContent: 'La font baisser' }), lower.length ? list(lower) : h('p', { className: 'term-hint', textContent: 'Rien.' }),
    h('h4', { textContent: 'La lisent' }), uses.reads.length ? h('ul', {}, ...uses.reads.map(use => h('li', {}, button(use.label, () => host.open(use.id), 'Ouvrir cet échange')))) : h('p', { className: 'term-hint', textContent: 'Aucune condition ne la lit encore.' }));
  block.dataset.ziaAffectionSummary = '';
  settings.append(block);
}

/** Where the level sets each mood and changes or reads her affection. */
export function moodUses(room: Room) {
  const moods = new Map<ZiaMood, { id: string; label: string }[]>();
  const affection: { id?: string; label: string; by: number }[] = [];
  const reads: { id: string; label: string }[] = [];
  const readsTerm = (terms: readonly Term[]) => terms.some(term => 'ziaAffection' in term);
  for (const reaction of room.reactions ?? []) {
    const use = { id: reaction.id, label: reaction.label };
    if (reaction.if && readsTerm(reaction.if.terms)) reads.push(use);
    for (const { step } of walkSteps(reaction.do)) {
      if (step.do === 'if' && readsTerm(step.if.terms) && !reads.includes(use)) reads.push(use);
      if (step.do !== 'zia') continue;
      if (step.mood) {
        const list = moods.get(step.mood) ?? [];
        if (!list.some(item => item.id === use.id)) list.push(use);
        moods.set(step.mood, list);
      }
      if (step.affection) affection.push({ ...use, by: step.affection });
    }
  }
  for (const entry of room.ziaKeywords?.entries ?? []) if (entry.affection) affection.push({ label: `mot-clé « ${entry.words[0]} »`, by: entry.affection });
  return { moods, affection, reads };
}
