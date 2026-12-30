import { characterOf } from '../../content/characters';
import type { Entity } from '../../content/room';
import type { World } from '../../runtime/world';
import { CharacterWatch } from '../character-watch';
import { watchView } from '../character-watch-view';
import { button, el } from '../dom';

/** Characters followed at once: a level has few of them, and each is read four times a second. */
const MOST = 40;

/**
 * « Personnages » of the test controls (docs/238 § 7): what a character does while the level is played, what it
 * sees of R-01, and what holds its reactions back. The nearest one to R-01, or the one chosen.
 */
export function mountCharacters(edit: (id: string) => void) {
  const choose = el('select');
  choose.dataset.test = 'character';
  choose.setAttribute('aria-label', 'Personnage suivi');
  const view = watchView();
  const settings = button('Régler ce personnage', () => { if (current) edit(current.id); }, 'Arrête le test et ouvre ce personnage dans « Personnages »');
  settings.dataset.test = 'character-edit';
  let world: World | undefined, characters: readonly Entity[] = [], current: Entity | undefined;
  const watches = new Map<string, CharacterWatch>();
  let readAt = 0;
  /** Asked for before its level is there. */
  let wanted = '';

  const away = (entity: Entity) => {
    const at = world!.slimes?.actor(entity.id)?.at ?? world!.position(entity);
    return Math.hypot(at[0]! - world!.player[0], (at[1]! - world!.player[1]) * 3, at[2]! - world!.player[2]);
  };
  function fill(next: World) {
    world = next;
    characters = next.room.entities.filter(entity => characterOf(entity)).slice(0, MOST);
    watches.clear();
    for (const entity of characters) watches.set(entity.id, new CharacterWatch(next, entity));
    readAt = next.seconds;
    current = undefined;
    choose.replaceChildren(new Option('Le plus proche de R-01', ''), ...characters.map(({ id, label }) => new Option(label, id)));
    choose.value = characters.some(({ id }) => id === wanted) ? wanted : '';
  }
  choose.onchange = () => { wanted = choose.value; };
  return {
    nodes: [choose, view.now, view.sees, view.log, view.waits, settings],
    follow(id: string) { wanted = id; if (world) choose.value = characters.some(entity => entity.id === id) ? id : ''; },
    /** Reads the running level; its name and what it does, for the folded title. `undefined`: no character. */
    read(next: World, open: boolean): string | undefined {
      if (next !== world) fill(next);
      if (!characters.length) return undefined;
      const seconds = next.seconds - readAt;
      readAt = next.seconds;
      if (seconds > 0) for (const watch of watches.values()) watch.step(seconds);
      const seen = characters.filter(entity => next.visible(entity)), chosen = characters.find(({ id }) => id === choose.value);
      const nearest = seen.length ? seen.reduce((best, entity) => (away(entity) < away(best) ? entity : best)) : characters[0]!;
      // Between two as near, it does not go from one to the other.
      if (chosen) current = chosen;
      else if (!current || !seen.includes(current) || away(nearest) < away(current) - 0.5) current = nearest;
      const watch = watches.get(current.id)!;
      if (open) view.draw(watch);
      if (open && !chosen) choose.options[0]!.textContent = `Le plus proche : ${current.label}`;
      return `${current.label} · ${watch.now.move}`;
    },
  };
}
