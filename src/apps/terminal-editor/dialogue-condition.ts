import { historyEndings, historyEndingWords, historyTermCounters, historyTermWords } from '../../content/player-history';
import { comparisons, comparisonWords, REACTION_LIMITS, type Condition, type Term } from '../../content/reactions';
import { conditionText } from '../../content/reaction-words';
import type { Room } from '../../content/room';
import { ZIA_MOODS, ziaMoods } from '../../content/zia';
import { aiCast, aiCastIds, type AiCastId } from '../../content/ai-cast';
import { button, choice, h, input, type Pair } from './dom';

/**
 * The condition of a « Condition » node of a dialogue (lot DG-4a, greg's answer 945): what a
 * dialogue reads most — the mood of each AI of the cast (ORCH-IA), ZIA's affection, the level's memories, the player's earlier plays.
 * A term about anything else (an object, a statistic, a word heard) stays as Orchestrer wrote it.
 */
export function conditionEditor(room: Room, condition: Condition, set: (next: Condition) => void, key = 'dlg-if') {
  const box = h('div', { className: 'dlg-condition' });
  box.dataset.dlgCondition = '';
  box.append(h('p', { className: 'term-hint', textContent: `Si ${conditionText(room, condition)}` }));
  if (condition.terms.length > 1) {
    box.append(choice([['all', 'toutes ces conditions'], ['any', 'au moins une']], condition.mode === 'any' ? 'any' : 'all',
      value => { const rest = { ...condition }; delete rest.count; set({ ...rest, mode: value as 'all' | 'any' }); }, 'Combien', `${key}-mode`));
  }
  const memories = room.memories ?? [];
  const subjects: Pair[] = [
    ...aiCastIds.map(who => [who === 'zia' ? 'mood' : `mood:${who}`, `Humeur de ${aiCast[who].name}`] as const),
    ...aiCastIds.map(who => [who === 'zia' ? 'affection' : `affection:${who}`, `Affection de ${aiCast[who].name} (0 à 100)`] as const), ['ending', 'Fin de la partie précédente'],
    ...historyTermCounters.map(counter => [`played:${counter}`, `Nombre de ${historyTermWords[counter]}`] as const),
    ...memories.filter(memory => memory.kind !== 'steps').map(memory => [`memory:${memory.id}`, `Mémoire « ${memory.label} »`] as const),
  ];
  const make = (subject: string): Term | undefined => {
    if (subject === 'mood') return { ziaMood: 'happy', is: true };
    if (subject.startsWith('mood:')) return { ziaMood: 'happy', is: true, who: subject.slice(5) as AiCastId };
    if (subject === 'affection') return { ziaAffection: 'at-least', value: 50 };
    if (subject.startsWith('affection:')) return { ziaAffection: 'at-least', value: 50, who: subject.slice(10) as AiCastId };
    if (subject === 'ending') return { lastEnding: 'won', is: true };
    if (subject.startsWith('played:')) return { played: subject.slice(7) as (typeof historyTermCounters)[number], compare: 'at-least', value: 1 };
    const memory = memories.find(item => `memory:${item.id}` === subject);
    if (memory?.kind === 'flag') return { memory: memory.id, is: true };
    if (memory) return { memory: memory.id, compare: 'at-least', value: 1 };
    return undefined;
  };
  const subjectOf = (term: Term) => 'ziaMood' in term ? (term.who && term.who !== 'zia' ? `mood:${term.who}` : 'mood') : 'ziaAffection' in term ? (term.who && term.who !== 'zia' ? `affection:${term.who}` : 'affection') : 'lastEnding' in term ? 'ending'
    : 'played' in term ? `played:${term.played}` : 'memory' in term && !('step' in term) ? `memory:${term.memory}` : undefined;
  const compares: Pair[] = comparisons.map(mode => [mode, comparisonWords[mode]] as const);
  const list = h('ol', { className: 'dlg-terms' });
  condition.terms.forEach((term, index) => {
    const put = (next: Term) => set({ ...condition, terms: condition.terms.map((item, at) => at === index ? next : item) });
    const row = h('li', {});
    const subject = subjectOf(term);
    if (!subject) row.append(h('span', { className: 'term-hint', textContent: `${conditionText(room, { mode: 'all', terms: [term] })} (réglé dans Orchestrer)` }));
    else {
      row.append(choice(subjects, subject, value => { const next = make(value); if (next) put(next); }, 'Ce qui est lu', `${key}-${index}-subject`));
      if ('ziaMood' in term) {
        row.append(choice([['yes', 'est'], ['no', 'n’est pas']], term.is ? 'yes' : 'no', value => put({ ...term, is: value === 'yes' }), 'Est ou non', `${key}-${index}-is`),
          choice(ziaMoods.map(mood => [mood, ZIA_MOODS[mood].label] as const), term.ziaMood, value => put({ ...term, ziaMood: value as typeof term.ziaMood }), 'Humeur', `${key}-${index}-mood`));
      } else if ('lastEnding' in term) {
        row.append(choice([['yes', 'est'], ['no', 'n’est pas']], term.is ? 'yes' : 'no', value => put({ ...term, is: value === 'yes' }), 'Est ou non', `${key}-${index}-is`),
          choice(historyEndings.map(ending => [ending, historyEndingWords[ending]] as const), term.lastEnding, value => put({ ...term, lastEnding: value as typeof term.lastEnding }), 'Fin', `${key}-${index}-ending`));
      } else if ('ziaAffection' in term) {
        row.append(choice(compares, term.ziaAffection, value => put({ ...term, ziaAffection: value as typeof term.ziaAffection }), 'Comparaison', `${key}-${index}-compare`),
          input(term.value, value => { const n = Math.round(Number(value)); if (n >= 0 && n <= 100) put({ ...term, value: n }); }, 'number', 'Valeur', `${key}-${index}-value`));
      } else if ('compare' in term && 'value' in term) {
        row.append(choice(compares, term.compare, value => put({ ...term, compare: value as typeof term.compare }), 'Comparaison', `${key}-${index}-compare`),
          input(term.value, value => { const n = Number(value); if (Number.isFinite(n)) put({ ...term, value: Math.max(0, n) } as Term); }, 'number', 'Valeur', `${key}-${index}-value`));
      } else if ('is' in term && typeof term.is === 'boolean') {
        row.append(choice([['yes', 'est à oui'], ['no', 'est à non']], term.is ? 'yes' : 'no', value => put({ ...term, is: value === 'yes' } as Term), 'État', `${key}-${index}-is`));
      }
    }
    if (condition.terms.length > 1) row.append(button('✕', () => set({ ...condition, terms: condition.terms.filter((_, at) => at !== index) }), 'Retirer cette condition'));
    list.append(row);
  });
  box.append(list);
  if (condition.terms.length < REACTION_LIMITS.terms) box.append(button('+ et aussi…', () => set({ ...condition, terms: [...condition.terms, { ziaAffection: 'at-least', value: 50 }] }), 'Une autre condition', { dlgIfAdd: '' }));
  return box;
}
