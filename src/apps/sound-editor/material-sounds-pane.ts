import { el } from '../dom';

const tagged = <T extends HTMLElement>(node: T, data: Record<string, string>) => { Object.assign(node.dataset, data); return node; };
import type { Room } from '../../content/room';
import type { VariantId } from '../../audio/cues';
import type { ActionSound } from '../../content/sound-cues';
import { entityFamily, knockable, objectImpact, SOUND_FAMILIES, SOUND_FAMILY_LABELS, type FamilySounds, type SoundFamily } from '../../content/material-sounds';
import type { Entity } from '../../content/room';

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
  /** Shows an object on the plan (SONS-2): the plan goes to its storey and marks it. */
  locate?(entity: Entity): void;
  /** The rows of sounds of the robot or of the system (note 69): their choice and « Écouter ». */
  actions?(room: Room, keys: readonly ActionSound[]): HTMLElement[];
}

/**
 * Note 69 (greg): the noises of R-01 and of the system's interactions, in « Matières » too (they
 * are also in the robot's settings): what the robot's body makes, then what the machines answer.
 */
export const ROBOT_NOISES: readonly ActionSound[] = ['bump', 'landing', 'jump', 'capsule-open', 'robot-unfold', 'robot-ready', 'grip-ok', 'grip-error', 'push', 'pickup', 'photo'];
export const SYSTEM_NOISES: readonly ActionSound[] = ['console-ok', 'console-error', 'console-disk', 'control-error', 'answer-error', 'zia-message', 'zia-network'];

/** The level with one object's own choc set (undefined: its family's again; « silent »: none). */
export function withObjectImpact(room: Room, id: string, sound: VariantId | 'silent' | undefined): Room {
  return {
    ...room,
    entities: room.entities.map(entity => {
      if (entity.id !== id) return entity;
      const cues = { ...entity.soundCues };
      if (sound) cues.thud = sound;
      else delete cues.thud;
      const { soundCues: _old, ...rest } = entity;
      void _old;
      return (Object.keys(cues).length ? { ...rest, soundCues: cues } : rest) as Entity;
    }),
  };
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
  const robot = el('div', { className: 'material-sounds-rows material-robot-rows' });
  const pane = tagged(el('div', { className: 'sound-tab-pane material-sounds' },
    robot,
    el('p', { className: 'sound-result-count' }, 'Chaque matière a déjà un son de choc et de roulement. Changez une ligne seulement si le niveau veut le sien.'),
    rows), { materialSounds: '' });

  // The lists of objects opened stay open when the pane is drawn again (an edit, an undo).
  const opened = new Set<SoundFamily>();
  const robotOpen = new Set<string>(['robot']);
  function refresh() {
    const room = host.room();
    if (!room) { rows.replaceChildren(); robot.replaceChildren(); return; }
    // What is open now, read from the page: a toggle event comes later than the click, and a
    // redraw in between would otherwise shut a list just opened (SONS-CACHES, CI).
    for (const group of robot.querySelectorAll<HTMLDetailsElement>('details[data-material-robot]')) {
      const id = group.dataset.materialRobot!;
      if (group.open) robotOpen.add(id); else robotOpen.delete(id);
    }
    for (const list of rows.querySelectorAll<HTMLDetailsElement>('details[data-material-objects]')) {
      const family = list.dataset.materialObjects as SoundFamily;
      if (list.open) opened.add(family); else opened.delete(family);
    }
    // Note 69: R-01 and the system first, folded lists (kept open or shut through a redraw).
    robot.replaceChildren(...(host.actions ? ([['robot', 'Bruits de R-01', ROBOT_NOISES], ['system', 'Interactions du système', SYSTEM_NOISES]] as const).map(([id, label, keys]) => {
      const group = tagged(el('details', { className: 'material-row material-robot', open: robotOpen.has(id) },
        el('summary', {}, el('strong', {}, label), el('span', { className: 'sound-source-type' }, `${keys.length} sons`)),
        ...host.actions!(room, keys)), { materialRobot: id }) as HTMLDetailsElement;
      group.ontoggle = () => { if (group.open) robotOpen.add(id); else robotOpen.delete(id); };
      return group;
    }) : []));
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
      // SONS-2 (note 65): the objects R-01 can knock into, each with its own choc if wanted.
      const objects = room.entities.filter(entity => knockable(entity) && entityFamily(entity) === family);
      const objectRows = objects.map(entity => {
        const current = objectImpact(entity);
        const select = tagged(el('select', { ariaLabel: `Choc de ${entity.label}` },
          el('option', { value: '' }, 'Son de la matière'),
          el('option', { value: 'silent', selected: current === 'silent' }, 'Silence'),
          ...library.flatMap(([id, variant]) => variant ? [el('option', { value: id, selected: current === id }, variant.label)] : [])), { objectImpact: entity.id });
        select.onchange = () => {
          const now = host.room();
          if (now) host.commit(withObjectImpact(now, entity.id, (select.value || undefined) as VariantId | 'silent' | undefined));
          refresh();
        };
        const play = tagged(el('button', { type: 'button', title: `Écouter le choc de ${entity.label}` }, '▶'), { objectListen: entity.id });
        play.onclick = () => { if (select.value !== 'silent') host.knock(family, (select.value || own?.impact || undefined) as VariantId | undefined); };
        const name = tagged(el('button', { type: 'button', className: 'material-object-name', title: 'Voir sur le plan' }, entity.label), { objectLocate: entity.id });
        name.onclick = () => host.locate?.(entity);
        return el('div', { className: current ? 'material-object changed' : 'material-object' }, name, select, play);
      });
      const list = objects.length ? tagged(el('details', { className: 'material-objects', open: opened.has(family) },
        el('summary', {}, `Objets heurtables (${objects.length})`), ...objectRows), { materialObjects: family }) : undefined;
      if (list) (list as HTMLDetailsElement).ontoggle = () => { if ((list as HTMLDetailsElement).open) opened.add(family); else opened.delete(family); };
      return tagged(el('div', { className: own ? 'material-row changed' : 'material-row' },
        el('strong', {}, SOUND_FAMILY_LABELS[family]),
        el('span', { className: 'sound-source-type' }, count ? `${count} objet${count > 1 ? 's' : ''}` : 'absent'),
        ...uses, ...(list ? [list] : [])), { materialFamily: family });
    }));
  }
  return { pane, refresh };
}
