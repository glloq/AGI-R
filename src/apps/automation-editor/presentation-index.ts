import { levelLogic, type LevelLogic } from '../../content/level-logic';
import type { Room } from '../../content/room';

/** The editor publishes another document on commit/undo. Share only the current
 * revision between the sidebar and the overview. No retained scene history. */
export function presentationIndex(read = levelLogic) {
  let last: Room | undefined;
  let index: LevelLogic | undefined;
  return (room: Room) => {
    if (room !== last || !index) {
      index = read(room);
      last = room;
    }
    return index;
  };
}

/** Mixed view and sidebar use the same labels. Undo history retains rooms, not these projections. */
const labels = new WeakMap<LevelLogic, ReadonlyMap<string, string>>();
export function objectNames(logic: LevelLogic, room: Room) {
  let names = labels.get(logic);
  if (!names) {
    names = new Map(room.entities.map(item => [item.id, item.label]));
    labels.set(logic, names);
  }
  return names;
}
