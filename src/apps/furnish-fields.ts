import type { Room } from '../content/room';
import { entityUses, withoutEntities } from '../content/entity-uses';
import { drawnGroups, furnishRoom, untouched } from '../content/furnish-room';
import { FURNISH_THEMES, type FurnishThemeId } from '../content/furnish-themes';
import { el } from './dom';
import { keepMarks, keptMarks } from './furnish-marks';

/**
 * « Meubler » in the card of the chosen room (docs/241): one click on a theme fills the room, the
 * next one takes back what the last left untouched and draws another room. What the author moved,
 * changed or wired stays. The level keeps nothing of this: ordinary objects, one step of undo.
 */
export interface FurnishHost {
  level(): Room | undefined;
  /** Records the level (one step of undo); false when refused. */
  commit(room: Room): boolean;
  say(text: string, kind?: 'info'): void;
}

const plural = (count: number, word: string) => `${count} ${word}${count > 1 ? 's' : ''}`;

export function mountFurnish(host: FurnishHost) {
  /** What the draws left, by room, from one visit to the next: undoing brings an earlier one back, still known here. */
  const mine = (room: Room, id: string) => untouched(room, keptMarks(id), ids => entityUses(room, ids).length > 0);
  /** Asked at every change shown by the tool: worked out once per state of the level. */
  let seen: { room: Room; id: string; any: boolean } | undefined;
  const any = (room: Room, id: string) => (seen?.room === room && seen.id === id ? seen : seen = { room, id, any: mine(room, id).size > 0 }).any;
  /** Shows or hides what acts on the last draw (it may be undone, or changed by hand). */
  let refresh = () => {};
  const seed = () => crypto.getRandomValues(new Uint32Array(1))[0]!;

  function fields(id: string): HTMLElement {
    const box = el('div', { className: 'room-furnish' });
    const again = el('button', { type: 'button', title: 'Une autre disposition : ce que vous avez déplacé, changé ou relié à la logique reste en place' }, 'Autre tirage');
    const clear = el('button', { type: 'button', title: 'Retire les meubles du tirage que vous n’avez pas touchés' }, 'Retirer ces meubles');
    again.dataset.roomFurnishAgain = '';
    clear.dataset.roomFurnishClear = '';
    let last: FurnishThemeId = 'office';
    const show = () => {
      const room = host.level();
      again.hidden = clear.hidden = !room || !any(room, id);
    };
    const furnish = (theme: FurnishThemeId) => {
      const room = host.level();
      if (!room) return;
      const old = mine(room, id);
      const made = furnishRoom(old.size ? withoutEntities(room, old) : room, id, FURNISH_THEMES[theme], seed());
      if ('reason' in made) return host.say(made.reason);
      last = theme;
      if (!host.commit(made.room)) return;
      keepMarks(id, drawnGroups(host.level() ?? made.room, made.added));
      seen = undefined;
      host.say(`Pièce meublée : ${plural(made.pieces, 'meuble')}, ${plural(made.added.length, 'objet')} en tout (Ctrl+Z pour revenir).`, 'info');
      show();
    };
    const themes = el('div', { className: 'room-furnish-themes', role: 'group', ariaLabel: 'Thème du mobilier' });
    for (const theme of Object.keys(FURNISH_THEMES) as FurnishThemeId[]) {
      const button = el('button', { type: 'button', title: `Meubler la pièce : ${FURNISH_THEMES[theme].help}` }, FURNISH_THEMES[theme].label);
      button.dataset.roomFurnish = theme;
      button.onclick = () => furnish(theme);
      themes.append(button);
    }
    again.onclick = () => furnish(last);
    clear.onclick = () => {
      const room = host.level();
      const old = room && mine(room, id);
      if (!room || !old?.size) return;
      if (host.commit(withoutEntities(room, old))) host.say('Meubles retirés (Ctrl+Z pour revenir).', 'info');
      show();
    };
    box.append(themes, el('div', { className: 'room-furnish-actions' }, again, clear),
      el('p', { className: 'hint' }, 'De vrais objets, à déplacer ou supprimer un par un. Portes et passages restent libres.'));
    refresh = show;
    show();
    return box;
  }
  return { fields, refresh: () => refresh() };
}
