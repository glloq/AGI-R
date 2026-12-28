import type { FloorPlan, Room } from '../content/room';
import { newWallBase, WALL_BASE, WALL_SIDES, type WallBase, type WallSide } from '../content/wall-bases';
import { el } from './dom';
import { surfacePresetPicker } from './surface-preset-picker';

type PlanRoom = FloorPlan['rooms'][number];
const HEIGHTS = [0.3, 0.5, 0.8, 0.92, 1.05, 1.2, 1.5, 2, 3] as const;
const metres = (value: number) => `${String(Math.round(value * 100) / 100).replace('.', ',')} m`;
const MAX_BASES = 8;

const sidesText = ({ sides, span }: WallBase) => `${sides ? sides.map(side => WALL_SIDES.find(item => item.id === side)!.label.toLowerCase()).join(', ') : 'tous les murs'}${span ? ', en partie' : ''}`;

/** What a folded « Bas de mur » says of the room: « aucun », its height, or how many there are. */
export function wallBaseText(room: PlanRoom) {
  const bases = room.wallBases ?? [];
  return !bases.length ? 'aucun' : bases.length === 1 ? `${metres(bases[0]!.height)}, ${sidesText(bases[0]!)}` : `${bases.length} habillages`;
}

/**
 * The coverings of the foot of a room's walls (question 3191): panelling, paint or padding, wall by wall. Each has
 * its height, walls, material, colour and line; the plan cuts it at the doors. The same fields in
 * the « Pièces » tool and in the inspector, beside the skirting boards.
 */
export function wallBaseFields(room: PlanRoom, change: (make: (room: PlanRoom) => PlanRoom, done: string) => void, options: { room?: () => Room | undefined } = {}) {
  const root = el('div', { className: 'skirting-fields' });
  root.dataset.wallBaseFields = room.id;
  const bases = room.wallBases ?? [];
  const write = (make: (list: readonly WallBase[]) => WallBase[], done: string) => change(item => {
    const { wallBases, ...rest } = item;
    const next = make(wallBases ?? []);
    return next.length ? { ...rest, wallBases: next } : rest;
  }, done);
  bases.forEach((base, index) => {
    const set = (patch: Partial<WallBase>, done: string) => write(list => list.map((item, at) => {
      if (at !== index) return item;
      const next = { ...item, ...patch };
      for (const key of ['sides', 'span', 'trim'] as const) if (next[key] === undefined) delete next[key];
      return next;
    }), done);
    const box = el('div', { className: 'wall-base' });
    box.dataset.wallBase = String(index);
    if (bases.length > 1) box.append(el('b', { className: 'surface-preset-title' }, `Bas de mur ${index + 1} · ${sidesText(base)}`));

    const height = el('select', { ariaLabel: 'Hauteur du bas de mur', title: `Du sol jusqu’à cette hauteur, ${metres(WALL_BASE.min)} à ${metres(WALL_BASE.max)}` });
    height.dataset.wallBaseHeight = '';
    height.append(...[...new Set([...HEIGHTS, WALL_BASE.height, base.height])].sort((a, b) => a - b).map(value => new Option(metres(value), String(value), false, value === base.height)));
    height.onchange = () => set({ height: Number(height.value) }, 'Hauteur du bas de mur changée.');

    const chips = el('div', { className: 'floor-plan-chips', role: 'group', ariaLabel: 'Murs habillés' });
    for (const { id, label } of WALL_SIDES) {
      const on = !base.sides || base.sides.includes(id);
      const chip = el('button', { type: 'button', title: `${on ? 'Retirer' : 'Habiller'} le mur ${label.toLowerCase()}` }, label);
      chip.dataset.wallBaseSide = id;
      chip.setAttribute('aria-pressed', String(on));
      chip.onclick = () => {
        const all = WALL_SIDES.map(side => side.id);
        const next: WallSide[] = all.filter(side => (side === id ? !on : !base.sides || base.sides.includes(side)));
        if (next.length) set({ sides: next.length === all.length ? undefined : next }, 'Murs habillés changés.');
      };
      chips.append(chip);
    }

    const color = el('input', { type: 'color', value: base.finish.tint ?? '#ffffff', ariaLabel: 'Couleur du bas de mur', title: 'Teinte de la matière ; blanc : la matière telle quelle' });
    color.dataset.wallBaseColor = '';
    color.dataset.surfaceColor = '';
    color.dataset.key = `wall-base.${room.id}.${index}`;
    color.onchange = () => {
      const { tint: _tint, ...bare } = base.finish;
      void _tint;
      set({ finish: color.value.toLowerCase() === '#ffffff' ? bare : { ...bare, tint: color.value } }, 'Couleur du bas de mur changée.');
    };

    const line = el('input', { type: 'checkbox', checked: base.trim !== undefined, title: 'Une ligne le long du haut' });
    line.dataset.wallBaseTrim = '';
    line.onchange = () => set({ trim: line.checked ? '#ffffff' : undefined }, line.checked ? 'Filet ajouté.' : 'Filet retiré.');
    const trim = el('input', { type: 'color', value: base.trim ?? '#ffffff', ariaLabel: 'Couleur du filet', hidden: base.trim === undefined });
    trim.dataset.surfaceColor = '';
    trim.dataset.key = `wall-base-trim.${room.id}.${index}`;
    trim.onchange = () => set({ trim: trim.value }, 'Couleur du filet changée.');

    // Only a part of the wall: two distances from its west or north end.
    const longest = Math.max(room.width, room.depth);
    const part = el('input', { type: 'checkbox', checked: base.span !== undefined, title: 'S’arrêter avant le bout du mur' });
    part.dataset.wallBasePart = '';
    part.onchange = () => set({ span: part.checked ? [0, Math.round(longest * 5) / 10] : undefined }, 'Longueur du bas de mur changée.');
    const bound = (at: 0 | 1, name: string) => {
      const input = el('input', { type: 'number', min: '0', max: '100', step: '0.1', value: String(base.span?.[at] ?? 0), ariaLabel: name, title: 'Depuis le bout ouest ou nord du mur (m)' });
      input.dataset.wallBaseSpan = String(at);
      input.onchange = () => {
        const value = Math.min(100, Math.max(0, input.valueAsNumber || 0));
        const [from, to] = base.span!;
        set({ span: at ? [from, value] : [value, to] }, 'Longueur du bas de mur changée.');
      };
      return input;
    };

    const picker = surfacePresetPicker('walls', base.finish, next => set({ finish: next }, 'Matière du bas de mur changée.'),
      { ...options, about: { title: 'Bas de mur', hint: 'Seulement cet habillage. Il s’arrête tout seul aux portes.' } });
    const remove = el('button', { type: 'button', className: 'link-button' }, bases.length > 1 ? 'Retirer celui-ci' : 'Retirer le bas de mur');
    remove.dataset.wallBaseRemove = '';
    remove.onclick = () => write(list => list.filter((_, at) => at !== index), 'Bas de mur retiré.');
    box.append(el('span', {}, 'Murs '), chips, el('label', {}, 'Hauteur ', height), el('label', {}, 'Couleur ', color), el('label', {}, line, ' Filet en haut ', trim), el('label', {}, part, ' Une partie du mur'));
    if (base.span) box.append(el('span', { className: 'plan-room-pair' }, 'De ', bound(0, 'Début (m)'), ' à ', bound(1, 'Fin (m)'), ' m'));
    box.append(el('b', { className: 'surface-preset-title' }, 'Matière'), picker, remove);
    root.append(box);
  });
  if (bases.length < MAX_BASES) {
    const add = el('button', { type: 'button', title: 'Lambris, peinture ou rembourrage au pied des murs ; coupé aux portes' }, bases.length ? '+ Un autre, par-dessus' : '+ Habiller le bas des murs');
    add.dataset.wallBaseAdd = '';
    add.onclick = () => write(list => [...list, newWallBase()], 'Bas de mur ajouté.');
    root.append(add);
  }
  return root;
}
