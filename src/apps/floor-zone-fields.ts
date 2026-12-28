import { FLOOR_ZONE, middleZone, type FloorZone } from '../content/floor-zones';
import { roomRects } from '../content/room-rects';
import type { FloorPlan, Room } from '../content/room';
import { el } from './dom';
import { surfacePresetPicker } from './surface-preset-picker';

type PlanRoom = FloorPlan['rooms'][number];

/** What a folded « Zones de sol » says of the room. */
export const floorZoneText = (room: PlanRoom) => (room.floorZones?.length ? `${room.floorZones.length}` : 'aucune');

/**
 * The zones of a room's floor (question 3193): a rug, a track, a lawn. Each has its place, its size, its
 * material, its colour and a border or not. The same fields in the « Pièces » tool and in the inspector;
 * the tool draws them in the view too.
 */
export function floorZoneFields(room: PlanRoom, change: (make: (room: PlanRoom) => PlanRoom, done: string) => void, options: { room?: () => Room | undefined; draw?: () => void } = {}) {
  const root = el('div', { className: 'skirting-fields' }), zones = room.floorZones ?? [];
  root.dataset.floorZoneFields = room.id;
  const write = (make: (list: readonly FloorZone[]) => FloorZone[], done: string) => change(item => {
    const next = { ...item, floorZones: make(item.floorZones ?? []) };
    if (!next.floorZones.length) delete (next as { floorZones?: unknown }).floorZones;
    return next;
  }, done);
  zones.forEach((zone, index) => {
    const set = (patch: Partial<FloorZone>, done: string) => write(list => list.map((item, at) => {
      if (at !== index) return item;
      const next = { ...item, ...patch };
      if (next.border === undefined) delete next.border;
      return next;
    }), done);
    const box = el('div', { className: 'wall-base' });
    box.dataset.floorZone = String(index);
    const figure = (key: 'x' | 'z' | 'width' | 'depth', name: string, title: string) => {
      const input = el('input', { type: 'number', step: '0.05', min: key === 'width' || key === 'depth' ? String(FLOOR_ZONE.least) : '-100', max: '100', value: String(zone[key]), ariaLabel: `${name} de la zone ${index + 1} (m)`, title });
      input.dataset.floorZoneFigure = key;
      input.onchange = () => {
        const value = Math.round(input.valueAsNumber * 1e4) / 1e4;
        if (!Number.isFinite(value) || Math.abs(value) > 100 || ((key === 'width' || key === 'depth') && value < FLOOR_ZONE.least)) { input.value = String(zone[key]); return; }
        set({ [key]: value }, key === 'x' || key === 'z' ? 'Zone de sol déplacée.' : 'Taille de la zone de sol changée.');
      };
      return el('label', {}, `${name} `, input);
    };
    const color = el('input', { type: 'color', value: zone.finish.tint ?? '#ffffff', ariaLabel: 'Couleur de la zone', title: 'Teinte de la matière ; blanc : la matière telle quelle' });
    color.dataset.floorZoneColor = '';
    color.dataset.surfaceColor = '';
    color.dataset.key = `floor-zone.${room.id}.${index}`;
    color.onchange = () => {
      const finish = { ...zone.finish, tint: color.value };
      if (color.value.toLowerCase() === '#ffffff') delete (finish as { tint?: string }).tint;
      set({ finish }, 'Couleur de la zone changée.');
    };
    const bordered = el('input', { type: 'checkbox', checked: zone.border !== undefined, title: 'Une bande de couleur tout autour, dans la zone' });
    bordered.dataset.floorZoneBorder = '';
    bordered.onchange = () => set({ border: bordered.checked ? { width: FLOOR_ZONE.border, color: FLOOR_ZONE.borderColor } : undefined }, bordered.checked ? 'Bordure ajoutée.' : 'Bordure retirée.');
    const edge = el('span', { hidden: !zone.border });
    if (zone.border) {
      const { border } = zone;
      const wide = el('select', { ariaLabel: 'Largeur de la bordure' });
      wide.dataset.floorZoneBorderWidth = '';
      wide.append(...[...new Set([0.04, 0.08, 0.15, 0.3, border.width])].sort((a, b) => a - b).map(value => new Option(`${Math.round(value * 100)} cm`, String(value), false, value === border.width)));
      wide.onchange = () => set({ border: { ...border, width: Number(wide.value) } }, 'Bordure changée.');
      const tint = el('input', { type: 'color', value: border.color, ariaLabel: 'Couleur de la bordure' });
      tint.dataset.surfaceColor = '';
      tint.dataset.key = `floor-zone-border.${room.id}.${index}`;
      tint.onchange = () => set({ border: { ...border, color: tint.value } }, 'Couleur de la bordure changée.');
      edge.append(wide, ' ', tint);
    }
    const picker = surfacePresetPicker('floor', zone.finish, next => set({ finish: next }, 'Matière de la zone changée.'), { ...(options.room ? { room: options.room } : {}), about: { title: 'Zone de sol', hint: 'Seulement cette zone, pas tout le sol de la pièce.' } });
    const remove = el('button', { type: 'button', className: 'link-button' }, 'Retirer cette zone');
    remove.dataset.floorZoneRemove = '';
    remove.onclick = () => write(list => list.filter((_, at) => at !== index), 'Zone de sol retirée.');
    box.append(el('b', { className: 'surface-preset-title' }, `Zone ${index + 1}`),
      el('span', { className: 'plan-room-pair' }, figure('width', 'Largeur', 'D’ouest en est (m)'), figure('depth', 'Longueur', 'Du nord au sud (m)')),
      el('span', { className: 'plan-room-pair' }, figure('x', 'Depuis l’ouest', 'Du coin nord-ouest de la pièce (m)'), figure('z', 'Depuis le nord', 'Du coin nord-ouest de la pièce (m)')),
      el('label', {}, 'Couleur ', color), el('label', {}, bordered, ' Bordure ', edge), picker, remove);
    root.append(box);
  });
  if (zones.length < FLOOR_ZONE.most) {
    const add = el('button', { type: 'button', title: 'Tapis, piste, pelouse : une matière et une couleur sur une partie du sol' }, zones.length ? '+ Une autre zone' : '+ Une zone au milieu');
    add.dataset.floorZoneAdd = '';
    add.onclick = () => write(list => [...list, middleZone(room, roomRects(room))], 'Zone de sol ajoutée.');
    root.append(add);
    if (options.draw) {
      const draw = el('button', { type: 'button', title: 'Glisser un rectangle sur le sol, dans la vue' }, 'Dessiner une zone');
      draw.dataset.floorZoneDraw = '';
      draw.onclick = options.draw;
      root.append(draw);
    }
  }
  return root;
}
