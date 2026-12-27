import { isVariant, resolveCue, type CueAssignment } from '../audio/cues';
import { isAmbiencePoint } from '../content/pieces';
import type { Entity, Room } from '../content/room';
import { CUES } from '../content/sound-cues';
import { loopKindOf, playsLoop } from '../content/sound-loops';
import { withSlot } from './sound-editor/sound-slots';
import { cuesOf, isSoundSource, originName, SOUND_NAMES, usageOf } from './sound-editor/source-kind';
import { SOUND_LOOP_LABELS } from './sound-editor/tune-presets';

/**
 * « Son » in the inspector of « Construire » (LIENS-26): what the chosen object plays and when.
 * Each sound is chosen among those of the engine and of the level, as in the atelier Sons (same
 * data, `withSlot`); listening, volume and reach stay there, one click away.
 */

const nameOf = (room: Room, sound: CueAssignment) => sound === 'silent' ? 'Aucun son'
  : isVariant(sound) ? room.settings?.soundLibrary?.[sound]?.label ?? sound : SOUND_NAMES[sound];

const PHASES = { start: 'À la mise en marche', run: 'En marche', stop: 'À l’arrêt' } as const;

/** The continuous sounds of an object, in words: its background noise, the phases of a machine. */
export function steadySounds(room: Room, entity: Entity): { readonly when: string; readonly sound: string }[] {
  const phases = (['start', 'run', 'stop'] as const).flatMap(phase => {
    const sound = entity.soundEvents?.[phase];
    return sound ? [{ when: PHASES[phase], sound: nameOf(room, sound) }] : [];
  });
  const hum = playsLoop(entity) && !entity.soundEvents?.run;
  return [...hum ? [{ when: 'En continu', sound: SOUND_LOOP_LABELS[loopKindOf(entity)] }] : [], ...phases];
}

/** The objects with a « Son » fold: the sources of the atelier Sons, but an ambience point, all sound already. */
export const showsSounds = (entity: Entity) => isSoundSource(entity) && !isAmbiencePoint(entity);

/** The fold in short, read while it is closed. */
export function soundsSummary(entity: Entity) {
  const cues = cuesOf(entity);
  const set = cues.filter(cue => entity.soundCues?.[cue] !== undefined);
  if (cues.length && !playsLoop(entity) && cues.every(cue => entity.soundCues?.[cue] === 'silent')) return 'muet';
  return set.length ? 'choisi' : 'd’origine';
}

export function mountObjectSounds(box: HTMLDetailsElement, host: {
  room(): Room | undefined;
  commit(room: Room, message: string): void;
  /** Opens the atelier Sons on the selection. */
  open?(): void;
}) {
  const body = box.querySelector<HTMLElement>('[data-sounds-body]')!;
  const summary = box.querySelector<HTMLElement>('[data-sounds-summary]')!;

  return function show(entity: Entity | undefined) {
    const room = host.room();
    box.hidden = !room || !entity || !showsSounds(entity);
    if (box.hidden || !room || !entity) {
      body.replaceChildren();
      summary.textContent = '';
      return;
    }
    summary.textContent = `· ${soundsSummary(entity)}`;
    const own = Object.entries(room.settings?.soundLibrary ?? {}).map(([id, variant]) => [id, variant!.label] as const);
    const rows: HTMLElement[] = cuesOf(entity).map(cue => {
      const choose = document.createElement('select');
      choose.dataset.soundCue = cue;
      const group = (label: string, options: readonly HTMLOptionElement[]) => {
        const element = document.createElement('optgroup');
        element.label = label;
        element.append(...options);
        return element;
      };
      choose.append(new Option(`D’origine · ${originName(entity, cue)}`, cue), new Option('Aucun son', 'silent'));
      if (own.length) choose.append(group('Sons du niveau', own.map(([id, label]) => new Option(label, id))));
      choose.append(group('Sons du moteur', CUES.filter(item => item !== cue).map(item => new Option(SOUND_NAMES[item], item))));
      choose.value = entity.soundCues?.[cue] === 'silent' ? 'silent' : resolveCue(cue, entity.soundCues?.[cue]) ?? cue;
      choose.onchange = () => {
        const wanted = choose.value as CueAssignment;
        const now = host.room();
        if (now) host.commit(withSlot(now, { at: 'cue', id: entity.id, cue }, wanted), `${usageOf(entity, cue)} : ${wanted === cue ? 'son d’origine' : nameOf(now, wanted)}`);
      };
      const label = document.createElement('label');
      label.append(usageOf(entity, cue), choose);
      return label;
    });
    for (const { when, sound } of steadySounds(room, entity)) {
      const line = document.createElement('p');
      line.className = 'object-ambiance-cost';
      line.textContent = `${when} : ${sound}`;
      rows.push(line);
    }
    if (host.open) {
      const open = document.createElement('button');
      open.type = 'button';
      open.dataset.openSounds = '';
      open.textContent = 'Écouter et régler dans Sons ›';
      open.onclick = () => host.open!();
      rows.push(open);
    }
    body.replaceChildren(...rows);
  };
}
