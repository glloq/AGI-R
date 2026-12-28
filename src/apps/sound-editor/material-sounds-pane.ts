import { el } from '../dom';
import { icon } from '../icons';
import type { Room } from '../../content/room';
import type { ActionSound } from '../../content/sound-cues';
import { entityFamily, SOUND_FAMILIES, SOUND_FAMILY_LABELS, type SoundFamily } from '../../content/material-sounds';
import { slotId, slotValue, type SoundSlot } from './sound-slots';

/**
 * « Robot » (lot SONS-8, docs/148; « Matières » before): every sound R-01 makes, one line each —
 * its gestures and shocks, what each material answers when it knocks into it or rolls on it, then
 * the answers of the machines. A line says the sound it plays and plays it; chosen, the inspector
 * gives it any sound of the library.
 */
export interface RobotPaneHost {
  room(): Room | undefined;
  label(slot: SoundSlot): string;
  /** What the level put there, in words; undefined for the sound of origin. */
  value(room: Room, slot: SoundSlot): string | undefined;
  selected(): SoundSlot | undefined;
  select(slot: SoundSlot): void;
  listen(slot: SoundSlot): void;
}

/**
 * Note 69 (greg): what the robot's body makes, then what the machines answer.
 */
export const ROBOT_NOISES: readonly ActionSound[] = ['bump', 'landing', 'jump', 'capsule-open', 'robot-unfold', 'robot-ready', 'grip-ok', 'grip-error', 'push', 'pickup', 'photo', 'laser'];
export const SYSTEM_NOISES: readonly ActionSound[] = ['console-ok', 'console-error', 'console-disk', 'control-error', 'answer-error', 'zia-message', 'zia-network'];

/** How many solid objects of the level are of each family (walls, floors and crates included). */
export function familyCounts(room: Room): Record<SoundFamily, number> {
  const counts = Object.fromEntries(SOUND_FAMILIES.map(family => [family, 0])) as Record<SoundFamily, number>;
  for (const entity of room.entities) if (entity.solid) counts[entityFamily(entity)]++;
  return counts;
}

const actions = (keys: readonly ActionSound[]): SoundSlot[] => keys.map(key => ({ at: 'action', key }));
export const ROBOT_GROUPS: readonly { readonly id: string; readonly label: string; readonly help: string; readonly slots: readonly SoundSlot[] }[] = [
  { id: 'robot', label: 'Gestes et chocs de R-01', help: '', slots: actions(ROBOT_NOISES) },
  { id: 'impact', label: 'Chocs selon la matière heurtée', help: 'Entendus tant que « Choc du robot contre un obstacle » garde son son d’origine.', slots: SOUND_FAMILIES.map(family => ({ at: 'family', family, use: 'impact' })) },
  { id: 'roll', label: 'Roulement selon le sol', help: '', slots: SOUND_FAMILIES.map(family => ({ at: 'family', family, use: 'roll' })) },
  { id: 'push', label: 'Objet poussé ou traîné selon le sol', help: '', slots: SOUND_FAMILIES.map(family => ({ at: 'family', family, use: 'push' })) },
  { id: 'system', label: 'Interactions du système', help: '', slots: actions(SYSTEM_NOISES) },
];

export function robotSoundsPane(host: RobotPaneHost) {
  const groups = ROBOT_GROUPS.map(group => {
    const lines = group.slots.map(slot => {
      const id = slotId(slot);
      const value = el('small', {});
      const label = slot.at === 'family' ? SOUND_FAMILY_LABELS[slot.family] : host.label(slot);
      const name = el('button', { type: 'button', className: 'robot-sound-name' }, el('span', {}, label), value);
      name.dataset.robotSlot = id;
      name.onclick = () => host.select(slot);
      const play = el('button', { type: 'button', title: `Écouter : ${host.label(slot)}` });
      play.setAttribute('aria-label', `Écouter : ${host.label(slot)}`);
      play.insertAdjacentHTML('afterbegin', icon('play'));
      play.dataset.slotListen = id;
      play.onclick = () => host.listen(slot);
      return { slot, name, value, play, row: el('div', { className: 'robot-sound' }, play, name) };
    });
    const changed = el('small', {});
    const box = el('details', { className: 'sound-library-section', open: group.id !== 'system' },
      el('summary', {}, el('h3', {}, group.label), changed),
      ...(group.help ? [el('p', { className: 'sound-source-type' }, group.help)] : []), ...lines.map(line => line.row));
    box.dataset.materialRobot = group.id;
    return { box, lines, changed };
  });
  const pane = el('div', { className: 'sound-tab-pane material-sounds' }, ...groups.map(group => group.box));
  pane.dataset.materialSounds = '';

  function refresh() {
    const room = host.room();
    if (!room) return;
    const counts = familyCounts(room);
    const selected = host.selected();
    const pressed = selected && slotId(selected);
    for (const { lines, changed } of groups) {
      let own = 0;
      for (const { slot, name, value, play, row } of lines) {
        const set = slotValue(room, slot);
        if (set) own++;
        row.classList.toggle('changed', !!set);
        const count = slot.at === 'family' && slot.use === 'impact' ? ` · ${counts[slot.family] ? `${counts[slot.family]} objet${counts[slot.family] > 1 ? 's' : ''}` : 'absent du niveau'}` : '';
        value.textContent = `${host.value(room, slot) ?? 'Son d’origine'}${count}`;
        name.setAttribute('aria-pressed', String(name.dataset.robotSlot === pressed));
        play.disabled = set === 'silent';
      }
      changed.textContent = own ? `${own} changé${own > 1 ? 's' : ''} sur ${lines.length}` : String(lines.length);
    }
  }
  return { pane, refresh };
}
