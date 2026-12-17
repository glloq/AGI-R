import { objectNames } from './presentation-index';
import { mountScope } from './logic-scope';
import type { Room } from '../../content/room';
import { reactionShortcuts } from '../../content/reaction-words';
import { mountSheets } from './author-sheets';
import { systemIcons, type LogicIndexHost } from './logic-index';
import { filterLogic, objectLogic, type LevelLogic, type LogicLine, type LogicSystem } from '../../content/level-logic';
import { button, el, glyph } from './reaction-dom';
import { linesGraph } from '../../content/logic-graph';
import { drawLogicGraph } from './logic-graph-view';

const origin: Record<LogicSystem, string> = {
  builtin: 'Intégré', reaction: 'Réaction', rule: 'Lien continu', animation: 'Animation',
  terminal: 'ZIA', dialogue: 'Dialogue', memory: 'Mémoire', message: 'Message', objective: 'Objectif',
};

/** A projection of the native lines. The key is scoped to its family, never a new rule ID. */
/**
 * « Graphe » (AUTO-4, docs/97, greg's answer 921): the same filters and sheets as the synthesis,
 * drawn as one graph: each line and each object it names is a node. `select`: an object's node
 * selects the object in the view (and its card shows in the right panel).
 */
export function mountMixed(root: HTMLElement, open: (line: LogicLine) => void, commit: (room: Room) => boolean, create: LogicIndexHost['create'], select?: (id: string) => void) {
  const search = el('input', { type: 'search', placeholder: 'Objet, action, signal…', 'aria-label': 'Chercher dans la synthèse' });
  const result = el('div', { class: 'mixed-lines', 'data-logic-graph': '' });
  let room: Room | undefined;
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
    const byId = new Map(lines.map(line => [line.system + ':' + line.key, line]));
    const builtins = current.sections.find(section => section.system === 'builtin')?.lines ?? [];
    const graph = linesGraph(room ?? { entities: [] }, lines, builtins);
    drawLogicGraph(result, graph, id => {
      const line = byId.get(id);
      if (line && line.system !== 'builtin') return buttonFor(line);
      const node = graph.nodes.find(item => item.id === id)!;
      const box = button('', { 'data-graph-object': node.entity ?? '', ...(line ? { 'data-mixed-line': id } : {}), title: 'Choisir l’objet dans la vue' }, () => node.entity && select?.(node.entity));
      box.append(el('small', { text: 'Objet' + (node.builtin.length ? ' · ' + node.detail : '') }), el('strong', { text: node.label }),
        ...node.builtin.map(text => el('span', { class: 'logic-node-builtin', text })));
      return box;
    }, selected ? 'object:' + selected : undefined);
    if (!lines.length) result.replaceChildren(el('p', { text: !current.total ? 'Aucune logique. Sélectionnez un mécanisme dans la scène ou ouvrez Réactions.'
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
    fill(next: Room, logic: LevelLogic, id?: string) {
      room = next;
      const changed = current !== logic;
      if (!changed && selected === id) return;
      selected = id;
      current = logic;
      const entity = id && next.entities.find(item => item.id === id);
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
        const { starts: trigger, commands } = reactionShortcuts(next, entity);
        when.hidden = !trigger;
        if (trigger) when.textContent = '+ Quand il ' + trigger.label + '…';
        command.hidden = !commands;
      } else related.value = '';
      if (changed) {
        names = objectNames(logic, next);
        scope.fill(next, logic);
        sheets.fill(next, logic);
      } else draw();

    },
  };
}
