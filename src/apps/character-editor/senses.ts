import type { Entity, Room } from '../../content/room';
import { SLIME_FOLLOW_DEFAULTS } from '../../runtime/slime-steering';
import { frontYaw } from '../../runtime/facing';
import { noticesAt } from '../character-watch';
import { el, hint } from '../dom';
import type { LifeHost } from './life';

/*
 * « Ce qu'il voit et entend » (docs/238 § 8), drawn from above with what stands around it: the reach of its sight, that
 * of its hearing, and the solids that hide R-01. Read from the settings of the game, nothing is written.
 */
/** Characters that go by what they hear (`entity.hears`). */
export const canHear = (entity: Entity) => entity.slime !== undefined || entity.companion !== undefined || entity.mechanism?.type === 'z-pet' || entity.mechanism?.type === 'clerk';
const metres = (value: number) => `${String(Math.round(value * 10) / 10).replace('.', ',')} m`;
const SVG = 'http://www.w3.org/2000/svg';
const shape = (tag: string, attributes: Readonly<Record<string, string | number>>, ...children: Node[]) => {
  const node = document.createElementNS(SVG, tag);
  for (const [name, value] of Object.entries(attributes)) node.setAttribute(name, String(value));
  node.append(...children);
  return node;
};

/** The solids of the level that stand as high as its eyes, within `reach` of it, from its place. */
export function screens(room: Pick<Room, 'entities'>, entity: Entity, reach: number) {
  const [x, y, z] = entity.position, eyes = y + entity.size[1] * 0.3;
  return room.entities.flatMap(({ id, solid, parent, position: [ox, oy, oz], size: [w, h, d] }) => {
    if (id === entity.id || parent === entity.id || !solid || oy - h / 2 > eyes || oy + h / 2 < eyes) return [];
    const left = ox - w / 2 - x, top = oz - d / 2 - z;
    if (left > reach || left + w < -reach || top > reach || top + d < -reach) return [];
    return [{ x: left, z: top, w, d }];
  });
}

export function sensesSection(entity: Entity, room: Room, host: Pick<LifeHost, 'update' | 'figure'>): HTMLElement | undefined {
  const sight = noticesAt(entity);
  if (sight === undefined) return undefined;
  const box = el('section', { className: 'char-senses' }, el('h3', {}, 'Ce qu’il voit et entend'));
  const hears = canHear(entity) ? entity.hears : undefined, reach = Math.max(sight, hears ?? 0) * 1.12 + 0.3;
  box.dataset.characterSenses = `${sight}:${hears ?? 0}`;
  const line = reach / 90, turn = frontYaw(entity), degrees = -turn * 180 / Math.PI;
  const around = [
    ...(room.floorPlan?.rooms ?? []).map(({ x, z, width, depth }) => shape('rect', { class: 'senses-room', x: x - entity.position[0], y: z - entity.position[2], width, height: depth })),
    ...screens(room, entity, reach).map(({ x, z, w, d }) => shape('rect', { class: 'senses-solid', x, y: z, width: w, height: d })),
  ];
  const half = entity.size[0] / 2;
  const seen = entity.mechanism?.type === 'clerk'
    // A counter sees who stands before it, as wide as it is.
    ? shape('rect', { class: 'senses-sight', x: -half - 0.2, y: 0, width: entity.size[0] + 0.4, height: sight, transform: `rotate(${degrees})` })
    : shape('circle', { class: 'senses-sight', r: sight });
  // A wide counter seen from near would hide what it sees.
  const body = Math.min(reach * 0.14, Math.max(half, entity.size[2] / 2));
  const drawing = shape('svg', { viewBox: `${-reach} ${-reach} ${2 * reach} ${2 * reach}`, 'stroke-width': line, role: 'img', 'aria-label': `Vu de dessus : il voit à ${metres(sight)}${hears === undefined ? '' : `, il entend à ${metres(hears)}`}` },
    ...around, ...(hears === undefined ? [] : [shape('circle', { class: 'senses-hearing', r: hears, 'stroke-dasharray': `${line * 4} ${line * 3}` })]), seen,
    shape('circle', { class: 'senses-body', r: body }), ...(entity.slime ? [] : [shape('path', { class: 'senses-front', d: `M ${-body * 0.5} ${body * 0.55} L 0 ${body * 1.5} L ${body * 0.5} ${body * 0.55} Z`, transform: `rotate(${degrees})` })]));
  const key = el('p', { className: 'senses-key' }, el('span', { className: 'key-sight' }, `voit à ${metres(sight)}`), ...(hears === undefined ? [] : [el('span', { className: 'key-hearing' }, `entend à ${metres(hears)}`)]), el('span', { className: 'key-solid' }, 'ce qui cache R-01'));
  box.append(drawing, key);
  // Its sight is set here alone; that of the others is beside what they do with R-01.
  if (entity.slime) box.append(host.figure('Voit à', 'sight', [1, 15, 0.5], entity.slime.sight ?? SLIME_FOLLOW_DEFAULTS.detectionRange, metres, value => host.update(entity.id, item => ({ ...item, slime: { ...item.slime!, sight: value } }))));
  if (canHear(entity)) box.append(host.figure('Entend à', 'hears', [0, 15, 0.5], entity.hears ?? 0, value => (value < 1 ? 'rien' : metres(value)), value => host.update(entity.id, item => {
    const { hears: _old, ...rest } = item;
    void _old;
    return value < 1 ? rest : { ...rest, hears: value };
  })), hint(`R-01 fait du bruit à pleine vitesse (Maj), en tombant et en se cognant. Le bruit passe derrière les murs${entity.slime ? ' : il va voir, sans pouvoir tirer.' : entity.mechanism?.type === 'clerk' ? '. Dérangé dans son travail, il réclame le silence.' : '.'}`));
  if (entity.slime) box.append(hint(`Une fois R-01 vu, il le suit jusqu’à ${metres((entity.slime.sight ?? SLIME_FOLLOW_DEFAULTS.detectionRange) + 2)}.`));
  return box;
}
