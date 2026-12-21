import { planRoomGroups } from '../../content/room-groups';
import type { Room } from '../../content/room';
import type { LevelLogic, LogicLine } from '../../content/level-logic';
import { el } from './reaction-dom';

/**
 * A piece filters references, never the reach of a memory or message. ORCH-G7 (docs/131): the piece
 * is no longer a list of the bar (the summary opens a piece as its sheet); a band of the graph still
 * shows its piece alone.
 */
export function mountScope(root: HTMLElement, draw: () => void) {
  let part = '';
  const signal = el('select', { 'aria-label': 'Signal du niveau' });
  root.append(signal);
  signal.onchange = draw;
  const objectives = new Map<string, string>();
  const owners = new Map<string, string>();
  const names = new Map<string, string>();
  function places(line: LogicLine) {
    const ids = new Set<string>();
    for (const id of line.objects.keys()) {
      const owner = owners.get(id);
      if (owner) ids.add(owner);
    }
    return ids;
  }
  function options(select: HTMLSelectElement, title: string, entries: HTMLOptionElement[]) {
    const previous = select.value;
    select.replaceChildren(new Option(title, ''), ...entries);
    if (entries.some(item => item.value === previous)) select.value = previous;
    select.hidden = !entries.length;
  }
  return {
    fill(room: Room, logic: LevelLogic) {
      owners.clear();
      names.clear();
      const groups = planRoomGroups(room)?.groups ?? [];
      const backstage = new Set(room.entities.filter(item => item.backstage).map(item => item.id));
      for (const group of groups) {
        names.set(group.id, group.label);
        for (const id of group.members) if (!backstage.has(id)) owners.set(id, group.id);
      }
      if (!names.has(part)) part = '';
      objectives.clear();
      for (const step of room.objectives?.steps ?? []) objectives.set('objective:' + step.id, step.signal);
      const signals = logic.sections.filter(section => section.system === 'memory' || section.system === 'message' || section.system === 'objective');
      options(signal, 'Tous les signaux', signals.flatMap(section => section.lines.map(line =>
        new Option(line.system === 'objective' ? 'Objectif · ' + line.label + ' · ' + line.detail
          : (line.system === 'memory' ? 'Mémoire · ' : 'Message · ') + line.label, line.system + ':' + line.key))));
    },
    active: () => !!(part || signal.value),
    /** The piece shown alone ('' : every piece), for the bands of the graph (ORCH-3). */
    piece: () => part,
    setPiece(id: string) { part = names.has(id) ? id : ''; },
    clear() { part = signal.value = ''; },
    includes(line: LogicLine) {
      if (part && !places(line).has(part)) return false;
      if (!signal.value) return true;
      const goal = objectives.get(signal.value);
      if (goal) return line.system === 'objective' ? 'objective:' + line.key === signal.value
        : line.objects.has(goal) || line.memories.has(goal);
      const refs = signal.value.startsWith('memory:') ? line.memories : line.messages;
      return refs.has(signal.value.slice(signal.value.indexOf(':') + 1));
    },
    /** ORCH-G1 (docs/131): the pieces of the plan a line stands in, for the summary's counts. */
    places,
    pieces: () => [...names].map(([id, label]) => ({ id, label })),
    label(line: LogicLine) {
      if (line.system === 'message' || line.system === 'memory') return ' · Niveau';
      return names.size ? Array.from(places(line), id => ' · ' + names.get(id)).join('') : '';
    },
  };
}
