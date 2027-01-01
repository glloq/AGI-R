/**
 * Pillars and walls in the « Pièces » tool (lot PIECES-10, greg 2026-12-18): what the plan's window
 * still set alone. A pillar's shape and side chosen before it is laid; a pillar chosen in the view
 * set and removed; a wall chosen in the view placed to the centimetre or removed (its two rooms
 * become one). Same data and operations as the plan's cards.
 */
import type { FloorPlan } from '../content/room';
import type { WallRun } from '../content/floor-plan';
import { OPENING_DEFAULTS, openingKindsFor, PILLAR_LOOKS, type OpeningKind, type PillarShape } from '../content/floor-plan-data';
import { el } from './dom';

export interface PartsHost {
  /** Changes the storey's plan (one step of undo); false when refused. */
  edit(make: (storeyOnly: FloorPlan) => { plan: FloorPlan } | { reason: string }, done?: string): boolean;
  /** Removes the chosen pillar or wall (the tool's own way: Suppr does the same). */
  removePillar(): void;
  removeWall(): void;
  /** Places the chosen wall on another line (the tool moves it and its rooms follow). */
  placeWall(line: number): void;
  /** The chosen opening (PIECES-21): another kind, another width, removed, or all its settings in the inspector. */
  openingKind(kind: OpeningKind): void;
  openingWidth(width: number): void;
  removeOpening(): void;
  openingSettings?(): void;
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
  const openingBox = el('section', { className: 'room-chosen' });
  openingBox.dataset.roomOpeningBox = '';
  let shownOpening = '';
  let scrolledTo: string | undefined;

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
    const remove = el('button', { type: 'button', title: between.length === 2 ? 'Supprimer le mur : ses deux pièces n’en font plus qu’une (Suppr)' : between.length > 2 ? 'Ce mur longe plusieurs pièces : il reste. Glissez-le pour les changer ensemble' : 'Un mur extérieur reste : glissez-le pour changer la pièce' }, 'Supprimer le mur');
    remove.dataset.roomWallRemove = '';
    remove.disabled = between.length !== 2;
    remove.onclick = () => host.removeWall();
    wallBox.append(el('h4', {}, 'Mur choisi'),
      el('p', { className: 'room-size' }, `${metres(run.to - run.from)} m${between.length === 2 ? `, entre « ${between[0]} » et « ${between[1]} »` : between.length > 2 ? `, le long de ${between.length} pièces (${between.map(name => `« ${name} »`).join(', ')}), qui bougent ensemble` : between.length ? `, mur extérieur de « ${between[0]} »` : ''} ; glissez-le dans la vue pour le déplacer.`),
      el('label', {}, `${run.axis === 'x' ? 'Ligne z' : 'Ligne x'} (m) `, line), el('div', { className: 'room-free' }, remove));
  }

  /** `nowhere`: no room behind; `settings`: a part of it can be shown in the inspector. */
  function showOpening(door: FloorPlan['doors'][number] | undefined, nowhere: boolean, settings: boolean) {
    openingBox.hidden = !door;
    const key = door ? JSON.stringify([door, nowhere, settings]) : '';
    if (key === shownOpening) return;
    shownOpening = key;
    openingBox.replaceChildren();
    if (!door) {
      scrolledTo = undefined;
      return;
    }
    const kind = el('select', { ariaLabel: 'Type de l’ouverture' });
    kind.dataset.roomOpeningKind = '';
    kind.append(...openingKindsFor(nowhere, door.kind).map(id => new Option(OPENING_DEFAULTS[id].label, id)));
    kind.value = door.kind;
    kind.onchange = () => host.openingKind(kind.value as OpeningKind);
    const width = el('input', { type: 'number', min: '0.4', max: '8', step: '0.05', value: String(door.width), ariaLabel: 'Largeur de l’ouverture (m)' });
    width.dataset.roomOpeningWidth = '';
    width.onchange = () => {
      const value = Number(width.value.replace(',', '.'));
      if (Number.isFinite(value)) host.openingWidth(Math.min(8, Math.max(0.4, value)));
    };
    const all = el('button', { type: 'button', title: 'Modèle, hauteur, encadrement, ouverture à l’approche : dans l’inspecteur' }, 'Tous ses réglages');
    all.dataset.roomOpeningSettings = '';
    all.hidden = !settings || !host.openingSettings;
    all.onclick = () => host.openingSettings?.();
    const remove = el('button', { type: 'button', title: 'Supprimer l’ouverture : le mur redevient plein (Suppr)' }, 'Supprimer l’ouverture');
    remove.dataset.roomOpeningRemove = '';
    remove.onclick = () => host.removeOpening();
    openingBox.append(el('h4', {}, 'Ouverture choisie'), el('label', {}, 'Type ', kind), el('label', {}, 'Largeur (m) ', width), el('div', { className: 'room-free' }, all, remove));
    // The card may be under the fold of the panel: brought in sight when another opening is chosen.
    if (scrolledTo !== door.id) openingBox.scrollIntoView({ block: 'nearest' });
    scrolledTo = door.id;
  }

  return { newBox, pillarBox, wallBox, openingBox, next, showPillar, showWall, showOpening, setNewVisible(value: boolean) { newBox.hidden = !value; } };
}
