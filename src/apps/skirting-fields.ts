import type { FloorPlan, Room } from '../content/room';
import { SKIRTING_HEIGHT, SKIRTING_STYLES, skirtingLook, type SkirtingStyle } from '../content/floor-plan-data';
import { el } from './dom';
import { surfacePresetPicker, type PlanFinish } from './surface-preset-picker';

type PlanRoom = FloorPlan['rooms'][number];
const HEIGHTS = [0.05, 0.08, 0.12, 0.15, 0.2, 0.25, 0.3] as const;
const cm = (value: number) => `${String(Math.round(value * 1000) / 10).replace('.', ',')} cm`;

/** What a folded « Plinthes » says of the room: « aucune », or their style and height. */
export function skirtingText(room: PlanRoom) {
  return room.skirting ? `${SKIRTING_STYLES[room.skirting].short}, ${cm(skirtingLook(room)!.height)}` : 'aucune';
}

/**
 * The skirting boards of a room (lot PLINTHES-1, greg 2026-12-26: « je ne trouve pas où paramétrer
 * les plinthes »): none or a style, then their height, colour and material. The same fields in the
 * « Pièces » tool, in the inspector (a wall, a floor or the boards themselves) and in the plan.
 */
export function skirtingFields(room: PlanRoom, change: (make: (room: PlanRoom) => PlanRoom, done: string) => void, options: { room?: () => Room | undefined } = {}) {
  const root = el('div', { className: 'skirting-fields' });
  root.dataset.skirtingFields = room.id;
  const set = (patch: Partial<Pick<PlanRoom, 'skirting' | 'skirtingHeight' | 'skirtingFinish'>>, done: string) => change(item => {
    const next = { ...item, ...patch };
    // Only what differs from the style is kept.
    for (const key of ['skirting', 'skirtingHeight', 'skirtingFinish'] as const) if (next[key] === undefined) delete next[key];
    return next;
  }, done);
  const style = el('select', { ariaLabel: 'Plinthes de la pièce', title: 'Plinthes au pied des murs : elles s’arrêtent aux ouvertures et autour des conduits' });
  style.dataset.skirting = '';
  style.append(new Option('Sans plinthes', ''), ...Object.entries(SKIRTING_STYLES).map(([value, spec]) => new Option(`Plinthes ${spec.label.toLowerCase()}`, value)));
  style.value = room.skirting ?? '';
  // Another style comes with its own height and material.
  style.onchange = () => set({ skirting: (style.value || undefined) as SkirtingStyle | undefined, skirtingHeight: undefined, skirtingFinish: undefined }, 'Plinthes de la pièce changées.');
  root.append(el('label', {}, 'Style ', style));
  const look = skirtingLook(room);
  if (!look) return root;

  const height = el('select', { ariaLabel: 'Hauteur des plinthes', title: `De ${cm(SKIRTING_HEIGHT.min)} à ${cm(SKIRTING_HEIGHT.max)} ; plus haut : l’outil « Murets »` });
  height.dataset.skirtingHeight = '';
  const offered = [...new Set([...HEIGHTS, look.height])].sort((a, b) => a - b);
  height.append(...offered.map(value => new Option(cm(value), String(value), false, value === look.height)));
  height.onchange = () => {
    const value = Number(height.value);
    set({ skirtingHeight: value === SKIRTING_STYLES[room.skirting!].height ? undefined : value }, 'Hauteur des plinthes changée.');
  };
  const finish: PlanFinish = look.finish;
  const color = el('input', { type: 'color', value: finish.tint ?? '#ffffff', ariaLabel: 'Couleur des plinthes', title: 'Teinte de la matière ; blanc : la matière telle quelle' });
  color.dataset.skirtingColor = '';
  color.dataset.surfaceColor = '';
  color.dataset.key = `skirting.${room.id}`;
  color.onchange = () => {
    const { tint: _tint, ...bare } = finish;
    void _tint;
    set({ skirtingFinish: color.value.toLowerCase() === '#ffffff' ? bare : { ...bare, tint: color.value } }, 'Couleur des plinthes changée.');
  };
  const picker = surfacePresetPicker('walls', finish, next => {
    // The style's colour belongs to its material: another one first shows as it is.
    if (!room.skirtingFinish && next.material !== finish.material) {
      const { tint: _tint, ...bare } = next;
      void _tint;
      set({ skirtingFinish: bare }, 'Matière des plinthes changée.');
    } else set({ skirtingFinish: next }, 'Matière des plinthes changée.');
  }, { ...options, about: { title: 'Plinthes', hint: 'Toutes les plinthes de la pièce prennent ce revêtement.' } });
  root.append(el('label', {}, 'Hauteur ', height), el('label', {}, 'Couleur ', color), el('b', { className: 'surface-preset-title' }, 'Matière'), picker);
  if (room.skirtingHeight !== undefined || room.skirtingFinish) {
    const reset = el('button', { type: 'button', className: 'link-button', title: 'Hauteur, couleur et matière du style choisi' }, 'Revenir au style');
    reset.dataset.skirtingReset = '';
    reset.onclick = () => set({ skirtingHeight: undefined, skirtingFinish: undefined }, 'Plinthes remises comme leur style.');
    root.append(reset);
  }
  return root;
}
