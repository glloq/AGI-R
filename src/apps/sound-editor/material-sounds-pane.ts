import { el } from '../dom';

const tagged = <T extends HTMLElement>(node: T, data: Record<string, string>) => { Object.assign(node.dataset, data); return node; };
import type { Room } from '../../content/room';
import type { VariantId } from '../../audio/cues';
import { entityFamily, SOUND_FAMILIES, SOUND_FAMILY_LABELS, type FamilySounds, type SoundFamily } from '../../content/material-sounds';

/**
 * « Matières » (audio v2, A9): one line per material family, its knock and its rolling noise. The
 * engine gives every family both: a line is changed only when the level wants its own sound, and
 * only a changed line is written. How many objects of the level are of each family, so the author
 * sees which lines matter here.
 */
export interface MaterialPaneHost {
  room(): Room | undefined;
  commit(next: Room): boolean;
  /** Plays the knock of a family, the level's sound when it has one. */
  knock(family: SoundFamily, sound: VariantId | undefined): void;
  /** Plays a second of rolling on a family, the level's sound when it has one. */
  roll(family: SoundFamily, sound: VariantId | undefined): void;
}

const USES = [['impact', 'Choc'], ['roll', 'Roulement']] as const;

/** How many solid objects of the level are of each family (walls, floors and crates included). */
export function familyCounts(room: Room): Record<SoundFamily, number> {
  const counts = Object.fromEntries(SOUND_FAMILIES.map(family => [family, 0])) as Record<SoundFamily, number>;
  for (const entity of room.entities) if (entity.solid) counts[entityFamily(entity)]++;
  return counts;
}

/** The level with `family`'s sound for `use` set (undefined: back to the engine's). */
export function withFamilySound(room: Room, family: SoundFamily, use: keyof FamilySounds, sound: VariantId | undefined): Room {
  const all = { ...room.settings?.materialSounds };
  const line: { roll?: VariantId; impact?: VariantId } = { ...all[family] };
  if (sound) line[use] = sound;
  else delete line[use];
  if (Object.keys(line).length) all[family] = line;
  else delete all[family];
  const settings = { ...room.settings, materialSounds: Object.keys(all).length ? all : undefined };
  if (!settings.materialSounds) delete settings.materialSounds;
  return { ...room, settings };
}

export function materialSoundsPane(host: MaterialPaneHost) {
  const rows = el('div', { className: 'material-sounds-rows' });
  const pane = tagged(el('div', { className: 'sound-tab-pane material-sounds' },
    el('p', { className: 'sound-result-count' }, 'Chaque matière a déjà un son de choc et de roulement. Changez une ligne seulement si le niveau veut le sien.'),
    rows), { materialSounds: '' });

  function refresh() {
    const room = host.room();
    if (!room) { rows.replaceChildren(); return; }
    const counts = familyCounts(room);
    const library = Object.entries(room.settings?.soundLibrary ?? {}) as [VariantId, { label: string } | undefined][];
    rows.replaceChildren(...SOUND_FAMILIES.map(family => {
      const own = room.settings?.materialSounds?.[family];
      const uses = USES.map(([use, label]) => {
        const select = tagged(el('select', { ariaLabel: `${label} : ${SOUND_FAMILY_LABELS[family]}` },
          el('option', { value: '' }, 'Son du moteur'),
          ...library.flatMap(([id, variant]) => variant ? [el('option', { value: id, selected: own?.[use] === id }, variant.label)] : [])), { materialSound: `${family}:${use}` });
        select.onchange = () => {
          const current = host.room();
          if (current) host.commit(withFamilySound(current, family, use, (select.value || undefined) as VariantId | undefined));
          refresh();
        };
        const play = tagged(el('button', { type: 'button', title: `Écouter : ${label.toLowerCase()} sur ${SOUND_FAMILY_LABELS[family]}` }, '▶'), { materialListen: `${family}:${use}` });
        play.onclick = () => {
          const sound = (select.value || undefined) as VariantId | undefined;
          if (use === 'impact') host.knock(family, sound);
          else host.roll(family, sound);
        };
        return el('label', { className: 'material-use' }, el('span', {}, label), select, play);
      });
      const count = counts[family];
      return tagged(el('div', { className: own ? 'material-row changed' : 'material-row' },
        el('strong', {}, SOUND_FAMILY_LABELS[family]),
        el('span', { className: 'sound-source-type' }, count ? `${count} objet${count > 1 ? 's' : ''}` : 'absent'),
        ...uses), { materialFamily: family });
    }));
  }
  return { pane, refresh };
}
