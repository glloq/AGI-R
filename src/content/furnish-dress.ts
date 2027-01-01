import { applyRoomTheme, rebuiltByPlan } from './floor-plan';
import { FURNISH_THEMES, type FurnishTheme } from './furnish-themes';
import { seeded } from './furnish-room';
import type { Room } from './room';

/** A name the tools gave, « Pièce 2 », or a theme, « Bureau 2 »: another theme may change it. */
const given = (label: string) => {
  const plain = label.replace(/ \d+$/, '');
  return plain === 'Pièce' || Object.values(FURNISH_THEMES).some(theme => theme.label === plain);
};

/**
 * The room of the plan dressed as a theme of « Meubler » (docs/241): floor, walls and ceiling, one
 * of the theme's looks by `seed`, and its name when the author gave it none (`name`: the new one).
 * As the card « Style » does, nothing else of the room changes. Throws what the plan refuses.
 */
export function dressRoom(room: Room, id: string, theme: FurnishTheme, seed: number): { readonly room: Room; readonly name?: string } {
  const plan = room.floorPlan, target = plan?.rooms.find(item => item.id === id);
  if (!plan || !target) return { room };
  const look = theme.dress[Math.floor(seeded(seed ^ 0x5bd1e995)() * theme.dress.length)]!;
  let name = target.label;
  if (given(name) && name.replace(/ \d+$/, '') !== theme.label) {
    const others = new Set(plan.rooms.flatMap(item => (item.id === id ? [] : [item.label])));
    name = theme.label;
    for (let n = 2; others.has(name); n++) name = `${theme.label} ${n}`;
  }
  const styled = typeof look === 'string' ? applyRoomTheme(plan, id, look) : plan;
  const rooms = styled.rooms.map(item => {
    if (item.id !== id) return item;
    const { theme: before, ...rest } = item;
    return typeof look === 'string' ? { ...rest, ...(before ? { theme: before } : {}), label: name } : { ...rest, ...look, label: name };
  });
  return { room: rebuiltByPlan(room, { ...styled, rooms }), ...(name === target.label ? {} : { name }) };
}
