/**
 * « Projection » of the inspector (lot PROJ-1, docs/135): the look of the projector, the size, tilt
 * and format of what it throws, its beam, what lights it, and in one line where the picture lies.
 */
import type { Entity, Room } from '../content/room';
import { kitAssets } from '../content/kit-catalog';
import { kitColors } from '../content/asset-kit';
import { defaultProjection, formatRatio, isProjector, pictureFormats, PROJECTORS, projectorIds, type PictureFormat, type ProjectorId } from '../content/projectors';
import { projectedPicture } from '../runtime/projected-picture';

interface Tools {
  readonly room: () => Pick<Room, 'entities'> | undefined;
  /** Changes the projector; false when the Lab refuses it (it says why). */
  readonly change: (next: (entity: Entity) => Entity) => void;
  readonly aim?: (() => void) | undefined;
  readonly range: (label: string, min: number, max: number, step: number, value: number, words: (value: number) => string, save: (value: number) => void) => HTMLElement;
  readonly field: (label: string, control: HTMLElement) => HTMLElement;
  readonly checkbox: (label: string, on: boolean, save: (on: boolean) => void) => HTMLElement;
}

const metres = (value: number) => `${value.toFixed(value < 1 ? 2 : 1).replace('.', ',')} m`;

/** Another look for the same projector: what it shows stays; its box, colour and lens are the new one's. */
export function withProjectorModel(entity: Entity, model: ProjectorId): Entity {
  const [w, h, d] = kitAssets[model].size;
  const old = entity.model as ProjectorId;
  const same = PROJECTORS[old].group === PROJECTORS[model].group;
  const [x, y, z] = entity.position;
  // Posed: it keeps standing on its support; hung: it keeps its top.
  const height = entity.size[1];
  const top = PROJECTORS[old].group === 'Au plafond';
  const { colliders: _colliders, ...rest } = entity;
  void _colliders;
  return {
    ...rest, model, size: (entity.yaw ?? 0) % 2 ? [d, h, w] : [w, h, d], position: [x, top ? y + (height - h) / 2 : y - (height - h) / 2, z],
    color: entity.color === kitColors[old] ? kitColors[model] ?? entity.color : entity.color,
    label: entity.label === kitAssets[old].label ? kitAssets[model].label : entity.label,
    ...(entity.projection ? { projection: { ...entity.projection, ...(same ? {} : { pitch: PROJECTORS[model].pitch }) } } : {}),
  } as Entity;
}

/** Where the picture lies, in words. */
export function projectionWords(entities: readonly Entity[], entity: Entity): string {
  const found = projectedPicture(entities, entity);
  if (!found) return 'Rien ne reçoit l’image : tournez le projecteur vers un mur, le sol ou une toile.';
  const surface = entities.find(item => item.id === found.surface);
  return `Image de ${metres(found.width)} × ${metres(found.height)} sur « ${surface?.label ?? found.surface} », à ${metres(found.distance)}.`;
}

export function projectorSection(entity: Entity, tools: Tools): HTMLElement {
  const section = document.createElement('section');
  section.dataset.projectorSection = '';
  if (!isProjector(entity.model)) return section;
  const settings = entity.projection ?? defaultProjection(entity.model);
  const title = document.createElement('h3');
  title.textContent = 'Projection';
  const words = document.createElement('p');
  words.className = 'hint';
  words.dataset.projectionWhere = '';
  const refresh = () => {
    const entities = tools.room()?.entities ?? [];
    const fresh = entities.find(item => item.id === entity.id);
    if (fresh) words.textContent = projectionWords(entities, fresh);
  };
  refresh();
  const set = (patch: Partial<NonNullable<Entity['projection']>>) => {
    tools.change(item => {
      const next = { ...defaultProjection(item.model as ProjectorId), ...item.projection, ...patch };
      return { ...item, projection: Object.fromEntries(Object.entries(next).filter(([, value]) => value !== undefined)) } as Entity;
    });
    refresh();
  };
  const choice = (key: string, options: readonly (readonly [string, string])[], value: string, save: (value: string) => void) => {
    const select = document.createElement('select');
    select.setAttribute(`data-projector-${key}`, '');
    for (const [id, label] of options) select.add(new Option(label, id));
    select.value = value;
    select.onchange = () => save(select.value);
    return select;
  };
  section.append(title,
    tools.field('Aspect de l’appareil', choice('model', projectorIds.map(id => [id, PROJECTORS[id].label]), entity.model, value => {
      tools.change(item => withProjectorModel(item, value as ProjectorId));
      refresh();
    })),
    tools.range('Largeur de l’image', 0.3, 8, 0.1, settings.width, metres, width => set({ width })),
    tools.range('Inclinaison (vers le bas : +)', -90, 90, 1, settings.pitch, value => `${Math.round(value)}°`, pitch => set({ pitch })));
  if (tools.aim) {
    const aim = document.createElement('button');
    aim.type = 'button';
    aim.dataset.projectorAim = '';
    aim.textContent = 'Viser un point dans la vue';
    aim.title = 'Cliquer ensuite l’endroit où l’image doit tomber';
    aim.onclick = tools.aim;
    section.append(aim);
  }
  section.append(
    tools.field('Format', choice('format', pictureFormats.map(id => [id, `${id}${formatRatio(id) < 1 ? ' (portrait)' : formatRatio(id) === 1 ? ' (carré)' : ''}`]), settings.format ?? '16:9', value => set({ format: value === '16:9' ? undefined : value as PictureFormat }))),
    tools.checkbox('Faisceau visible dans l’air', settings.beam !== false, on => set({ beam: on ? undefined : false })),
    tools.field('Allumage', choice('power', [['always', 'Toujours allumé'], ['signal', 'Sur commande (Orchestrer)']], entity.mechanism?.type === 'lamp' ? 'signal' : 'always', value => {
      tools.change(item => {
        const { mechanism: _mechanism, ...rest } = item;
        void _mechanism;
        return (value === 'signal' ? { ...rest, mechanism: { type: 'lamp' } } : rest) as Entity;
      });
      const kept = tools.room()?.entities.find(item => item.id === entity.id)?.mechanism?.type === 'lamp' ? 'signal' : 'always';
      const select = section.querySelector<HTMLSelectElement>('[data-projector-power]');
      if (select) select.value = kept;
    })),
    words);
  return section;
}
