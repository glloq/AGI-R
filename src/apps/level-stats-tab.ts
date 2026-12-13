import { DEFAULT_SHOWN_STATS, PLAY_STATS, recordedStats, shownStats, statIds, type StatId, type StatsSettings } from '../content/play-stats';
import type { Room } from '../content/room';
import { button, el, hint } from './dom';

/**
 * « Statistiques » of the level settings (Z-12): which counters of a play the level records
 * (for ZIA, the logic and the player's history) and which ones the end-of-level table shows.
 * Absent settings = every counter recorded and the default selection shown; the tab writes
 * only what differs from that, so a level that keeps the defaults carries no `stats` field.
 */
export function statsTab(room: Room, commit: (stats: StatsSettings | undefined) => unknown): Node[] {
  const record = new Set(recordedStats(room.stats));
  const show = new Set(shownStats(room.stats));
  const save = () => {
    const recordList = statIds.filter(id => record.has(id));
    const showList = statIds.filter(id => show.has(id) && record.has(id));
    const next: StatsSettings = {};
    if (recordList.length !== statIds.length) next.record = recordList;
    const defaults = DEFAULT_SHOWN_STATS.filter(id => record.has(id));
    if (showList.length !== defaults.length || showList.some(id => !defaults.includes(id))) next.show = showList;
    commit(next.record || next.show ? next : undefined);
  };
  const box = (checked: boolean, disabled: boolean, onchange: (on: boolean) => void, data: string, id: StatId) => {
    const input = el('input', { type: 'checkbox', checked, disabled });
    input.dataset[data] = id;
    input.onchange = () => onchange(input.checked);
    return input;
  };
  const groups = new Map<string, StatId[]>();
  for (const id of statIds) {
    const group = PLAY_STATS[id].group;
    groups.set(group, [...(groups.get(group) ?? []), id]);
  }
  const body = el('tbody');
  // The dialog does not rebuild a tab after a change: the table is drawn again here.
  const render = () => body.replaceChildren(...rows());
  const rows = () => [...groups].flatMap(([group, ids]) => [
    el('tr', { className: 'level-stats-group' }, el('th', { colSpan: 3, scope: 'colgroup' }, group)),
    ...ids.map(id => el('tr', {},
      el('th', { scope: 'row' }, PLAY_STATS[id].label),
      el('td', {}, box(record.has(id), false, on => { if (on) record.add(id); else record.delete(id); save(); render(); }, 'statRecord', id)),
      el('td', {}, box(show.has(id) && record.has(id), !record.has(id), on => { if (on) show.add(id); else show.delete(id); save(); }, 'statShow', id)))),
  ]);
  render();
  const table = el('table', { className: 'level-stats' },
    el('thead', {}, el('tr', {}, el('th', { scope: 'col' }, 'Compteur'), el('th', { scope: 'col' }, 'Enregistré'), el('th', { scope: 'col' }, 'Affiché en fin de niveau'))),
    body);
  return [
    hint('Ce que le jeu compte pendant une partie. Un compteur enregistré sert à ZIA et à la logique (condition « Statistique de la partie »), et il est gardé dans l’historique du joueur. Un compteur affiché apparaît dans le tableau de fin de niveau, avec le record et le total de toutes les parties.'),
    table,
    button('Revenir aux choix par défaut', () => {
      record.clear(); show.clear();
      for (const id of statIds) record.add(id);
      for (const id of DEFAULT_SHOWN_STATS) show.add(id);
      commit(undefined);
      render();
    }),
  ];
}
