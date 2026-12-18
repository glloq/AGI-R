/**
 * Pillars and walls in the « Pièces » tool (lot PIECES-10, greg 2026-12-18): what the plan's window
 * still set alone. A pillar's shape and side chosen before it is laid; a pillar chosen in the view
 * set and removed; a wall chosen in the view placed to the centimetre or removed (its two rooms
 * become one). Same data and operations as the plan's cards.
 */
import type { FloorPlan } from '../content/room';
import type { WallRun } from '../content/floor-plan';
import { PILLAR_LOOKS, type PillarShape } from '../content/floor-plan-data';
import { el } from './dom';

export interface PartsHost {
  /** Changes the storey's plan (one step of undo); false when refused. */
  edit(make: (storeyOnly: FloorPlan) => { plan: FloorPlan } | { reason: string }, done?: string): boolean;
  /** Removes the chosen pillar or wall (the tool's own way: Suppr does the same). */
  removePillar(): void;
  removeWall(): void;
  /** Places the chosen wall on another line (the tool moves it and its rooms follow). */
  placeWall(line: number): void;
}

const shapeOptions = () => (Object.keys(PILLAR_LOOKS) as PillarShape[]).map(id => new Option(PILLAR_LOOKS[id].label, id));
const metres = (value: number) => String(Math.round(value * 100) / 100).replace('.', ',');

export function mountRoomParts(host: PartsHost) {
  /** The pillar laid by the next click: its shape and side. */
  const next = { shape: 'square' as PillarShape, size: 0.3 };
  const newBox = el('div', { className: 'room-chosen room-pillar-new' });
  newBox.dataset.roomPillarNewBox = '';
  const newShape = el('select', { ariaLabel: 'Forme du pilier à poser' });
  newShape.dataset.roomPillarNewShape = '';
  newShape.append(...shapeOptions());
  newShape.onchange = () => { next.shape = newShape.value as PillarShape; };
  const newSize = el('input', { type: 'number', min: '0.1', max: '2', step: '0.05', value: '0.3', ariaLabel: 'Côté du pilier à poser (m)' });
  newSize.dataset.roomPillarNewSize = '';
  newSize.onchange = () => {
    const value = Number(newSize.value.replace(',', '.'));
    if (Number.isFinite(value)) next.size = Math.min(2, Math.max(0.1, value));
    newSize.value = String(next.size);
  };
  newBox.append(el('label', {}, 'Forme ', newShape), el('label', {}, 'Côté (m) ', newSize));

  const pillarBox = el('section', { className: 'room-chosen' });
  pillarBox.dataset.roomPillarBox = '';
  const wallBox = el('section', { className: 'room-chosen' });
  wallBox.dataset.roomWallBox = '';
  let shownPillar = '';
  let shownWall = '';

  function showPillar(plan: FloorPlan | undefined, id: string | undefined) {
    const post = id ? plan?.pillars.find(item => item.id === id) : undefined;
    pillarBox.hidden = !post;
    const key = post ? JSON.stringify(post) : '';
    if (key === shownPillar) return;
    shownPillar = key;
    pillarBox.replaceChildren();
    if (!post) return;
    const shape = el('select', { ariaLabel: 'Forme du pilier' });
    shape.dataset.roomPillarShape = '';
    shape.append(...shapeOptions());
    shape.value = post.shape ?? 'square';
    shape.onchange = () => host.edit(sp => ({ plan: { ...sp, pillars: sp.pillars.map(item => {
      if (item.id !== post.id) return item;
      const changed = { ...item, shape: shape.value as PillarShape };
      if (changed.shape === 'square') delete (changed as { shape?: PillarShape }).shape;
      return changed;
    }) } }), 'Forme du pilier changée.');
    const size = el('input', { type: 'number', min: '0.1', max: '2', step: '0.05', value: String(post.size), ariaLabel: 'Côté du pilier (m)' });
    size.dataset.roomPillarSize = '';
    size.onchange = () => {
      const value = Math.min(2, Math.max(0.1, Number(size.value.replace(',', '.'))));
      if (Number.isFinite(value)) host.edit(sp => ({ plan: { ...sp, pillars: sp.pillars.map(item => item.id === post.id ? { ...item, size: value } : item) } }), `Côté du pilier : ${metres(value)} m.`);
    };
    const remove = el('button', { type: 'button', title: 'Supprimer le pilier (Suppr)' }, 'Supprimer le pilier');
    remove.dataset.roomPillarRemove = '';
    remove.onclick = () => host.removePillar();
    pillarBox.append(el('h4', {}, 'Pilier choisi'), el('p', { className: 'room-size' }, `x ${metres(post.x)} m, z ${metres(post.z)} m ; glissez-le dans la vue pour le déplacer.`),
      el('label', {}, 'Forme ', shape), el('label', {}, 'Côté (m) ', size), el('div', { className: 'room-free' }, remove));
  }

  function showWall(run: WallRun | undefined, between: readonly string[]) {
    wallBox.hidden = !run;
    const key = run ? `${run.axis} ${run.line} ${run.from} ${run.to} ${between.join('|')}` : '';
    if (key === shownWall) return;
    shownWall = key;
    wallBox.replaceChildren();
    if (!run) return;
    const line = el('input', { type: 'number', step: '0.05', value: String(Math.round(run.line * 1000) / 1000), ariaLabel: 'Position du mur (m)' });
    line.dataset.roomWallLine = '';
    line.onchange = () => {
      const value = Number(line.value.replace(',', '.'));
      if (Number.isFinite(value)) host.placeWall(value);
    };
    const remove = el('button', { type: 'button', title: between.length === 2 ? 'Supprimer le mur : ses deux pièces n’en font plus qu’une (Suppr)' : 'Un mur extérieur reste : glissez-le pour changer la pièce' }, 'Supprimer le mur');
    remove.dataset.roomWallRemove = '';
    remove.disabled = between.length !== 2;
    remove.onclick = () => host.removeWall();
    wallBox.append(el('h4', {}, 'Mur choisi'),
      el('p', { className: 'room-size' }, `${metres(run.to - run.from)} m${between.length === 2 ? `, entre « ${between[0]} » et « ${between[1]} »` : between.length ? `, mur extérieur de « ${between[0]} »` : ''} ; glissez-le dans la vue pour le déplacer.`),
      el('label', {}, `${run.axis === 'x' ? 'Ligne z' : 'Ligne x'} (m) `, line), el('div', { className: 'room-free' }, remove));
  }

  return { newBox, pillarBox, wallBox, next, showPillar, showWall, setNewVisible(value: boolean) { newBox.hidden = !value; } };
}
