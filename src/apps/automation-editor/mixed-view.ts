import { mountScope } from './logic-scope';
import type { Room } from '../../content/room';
import { mountSheets } from './author-sheets';
import { filterLogic, type LevelLogic, type LogicLine, type LogicSystem } from '../../content/level-logic';
import { button, el } from './reaction-dom';

const origin: Record<LogicSystem, string> = {
  reaction: 'Quand · Réactions', rule: 'Tant que · Câblage', animation: 'Animer',
  terminal: 'ZIA', memory: 'Mémoires', message: 'Signaux', objective: 'Objectifs',
};

/** A projection of the native lines. The key is scoped to its family, never a new rule ID. */
export function mountMixed(root: HTMLElement, open: (line: LogicLine) => void, commit: (room: Room) => boolean) {
  const search = el('input', { type: 'search', placeholder: 'Objet, action, signal…', 'aria-label': 'Chercher dans la synthèse' });
  const result = el('div', { class: 'mixed-lines' });
  const count = el('output');
  const filters = el('div', { class: 'mixed-filters' }, search);
  root.append(filters, result);
  const sheets = mountSheets(root, commit, draw);
  let current: LevelLogic | undefined;
  let family: LogicSystem | undefined;
  for (const [title, system] of [['Tout', undefined], ['Réactions', 'reaction'], ['Circuits', 'rule']] as const) {
    const filter = button(title, { 'aria-pressed': String(!system) }, () => {
      family = system;
      for (const item of filters.querySelectorAll('button')) item.setAttribute('aria-pressed', String(item === filter));
      draw();
    });
    filters.append(filter);
  }
  const scope = mountScope(filters, draw);
  filters.append(count);
  function draw() {
    if (!current) return;
    const sections = filterLogic(current, { words: search.value });
    const lines = sections.filter(section => !family || section.system === family).flatMap(section => section.lines).filter(sheets.includes).filter(scope.includes);
    count.textContent = lines.length + ' / ' + current.total;
    result.replaceChildren(...lines.map(line => buttonFor(line)));
    if (!lines.length) result.append(el('p', { text: current.total ? 'Aucun résultat pour ce filtre.' : 'Aucune logique. Ouvrez Réactions ou Câblage avancé pour commencer.' }));
  }
  function buttonFor(line: LogicLine) {
    const card = button('', { 'data-mixed-line': line.system + ':' + line.key }, () => open(line));
    card.append(el('small', { text: origin[line.system] + scope.label(line) + (line.off ? ' · désactivée' : '') }),
      el('strong', { text: line.group ? line.group + ' · ' + line.label : line.label }),
      el('span', { text: line.detail }));
    return card;
  }
  search.oninput = draw;
  return {
    search,
    fill(room: Room, logic: LevelLogic) {
      if (current === logic) return;
      current = logic;
      scope.fill(room, logic);
      sheets.fill(room, logic);
    },
  };
}
