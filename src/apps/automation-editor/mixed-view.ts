import { objectNames } from './presentation-index';
import { mountScope } from './logic-scope';
import type { Room } from '../../content/room';
import { reactionShortcuts } from '../../content/reaction-words';
import { mountSheets } from './author-sheets';
import { systemIcons, type LogicIndexHost } from './logic-index';
import { filterLogic, objectLogic, type LevelLogic, type LogicLine, type LogicSystem } from '../../content/level-logic';
import { button, el, glyph } from './reaction-dom';

const origin: Record<LogicSystem, string> = {
  builtin: 'Intégré', reaction: 'Réaction', rule: 'Lien continu', animation: 'Animation',
  terminal: 'ZIA', memory: 'Mémoire', message: 'Message', objective: 'Objectif',
};

/** A projection of the native lines. The key is scoped to its family, never a new rule ID. */
export function mountMixed(root: HTMLElement, open: (line: LogicLine) => void, commit: (room: Room) => boolean, create: LogicIndexHost['create']) {
  const search = el('input', { type: 'search', placeholder: 'Objet, action, signal…', 'aria-label': 'Chercher dans la synthèse' });
  const result = el('div', { class: 'mixed-lines' });
  const count = el('output', { 'aria-label': 'Résultats affichés' });
  const families = el('div', { class: 'mixed-families', role: 'group', 'aria-label': 'Type de logique' });
  const filters = el('div', { class: 'mixed-filters' }, families);
  const related = el('select', { 'aria-label': 'Rôle de la sélection' });
  const when = button('+ Quand…', { 'data-mixed-create': 'when' }, () => create('when'));
  const command = button('+ Commander', { 'data-mixed-create': 'do' }, () => create('do'));
  const name = el('strong');
  const context = el('div', { class: 'mixed-context', hidden: '' }, name, related, when, command);
  root.append(filters, context, result);
  const sheets = mountSheets(root, commit, draw);
  sheets.bar.append(search);
  let names: ReadonlyMap<string, string>;
  let current: LevelLogic | undefined;
  let selected: string | undefined;
  let family: LogicSystem | undefined;
  let roles: ReturnType<typeof objectLogic> | undefined;
  const choices = [['Tout', undefined], ['Réactions', 'reaction'], ['Circuits', 'rule']] as const;
  const tabs = choices.map(([title, system]) => button(title, {}, () => { family = system; draw(); }));
  families.append(...tabs);
  const scope = mountScope(filters, draw);
  const reset = button('Effacer', { title: 'Effacer les filtres de la feuille' }, () => {
    search.value = related.value = '';
    family = undefined;
    scope.clear();
    draw();
    search.focus();
  });
  filters.append(count, reset);

  function draw() {
    if (!current) return;
    tabs.forEach((tab, i) => tab.setAttribute('aria-pressed', String(choices[i]![1] === family)));
    const role = related.value;
    const matching = roles && (role === 'commanded' || role === 'starts' || role === 'read') ? new Set(roles[role]) : undefined;
    const sections = filterLogic(current, { names, words: search.value, object: role === 'all' ? selected : undefined });
    const lines = sections.filter(section => !family || section.system === family).flatMap(section => section.lines)
      .filter(line => (!matching || matching.has(line)) && sheets.includes(line) && scope.includes(line));
    reset.hidden = !family && !role && !scope.active() && !search.value;
    count.textContent = lines.length + ' / ' + current.total;
    result.replaceChildren(...lines.map(buttonFor));
    if (!lines.length) result.append(el('p', { text: !current.total ? 'Aucune logique. Sélectionnez un mécanisme dans la scène ou ouvrez Réactions.'
      : reset.hidden ? 'Feuille vide. Utilisez Modifier pour ajouter des réactions ou des liens.' : 'Aucun résultat. Effacez les filtres pour élargir la recherche.' }));
    root.scrollTop = 0;
  }
  function buttonFor(line: LogicLine) {
    const card = button('', { 'data-mixed-line': line.system + ':' + line.key }, () => open(line));
    card.append(el('small', {}, glyph(systemIcons[line.system]), origin[line.system] + scope.label(line),
      line.off ? el('b', { text: 'Désactivée' }) : undefined),
      el('strong', { text: line.group ? line.group + ' · ' + line.label : line.label }),
      el('span', { text: line.detail }));
    if (line.system === 'reaction') {
      const targets: string[] = [];
      for (const [id, usage] of line.objects) {
        const label = names.get(id);
        if (usage.has('commands') && label && !line.detail.includes(label)) targets.push(label);
      }
      if (targets.length) card.append(el('em', { text: 'Agit sur · ' + targets.join(', ') }));
    }
    return card;
  }
  search.oninput = related.onchange = draw;
  return {
    search,
    fill(room: Room, logic: LevelLogic, id?: string) {
      const changed = current !== logic;
      if (!changed && selected === id) return;
      const wasFiltered = !!related.value;
      selected = id;
      current = logic;
      const entity = id && room.entities.find(item => item.id === id);
      context.hidden = !entity;
      roles = entity ? objectLogic(logic, entity.id) : undefined;
      if (entity && roles) {
        const previous = related.value;
        name.textContent = name.title = entity.label;
        related.replaceChildren(new Option('Sans filtre', ''), new Option('Tout ce qui le concerne', 'all'),
          new Option('Le commandent · ' + roles.commanded.length, 'commanded'),
          new Option('Il déclenche · ' + roles.starts.length, 'starts'),
          new Option('Le lisent · ' + roles.read.length, 'read'));
        related.value = previous;
        const { starts: trigger, commands } = reactionShortcuts(room, entity);
        when.hidden = !trigger;
        if (trigger) when.textContent = '+ Quand il ' + trigger.label + '…';
        command.hidden = !commands;
      } else related.value = '';
      if (changed) {
        names = objectNames(logic, room);
        scope.fill(room, logic);
        sheets.fill(room, logic);
      } else if (wasFiltered) draw();
    },
  };
}
