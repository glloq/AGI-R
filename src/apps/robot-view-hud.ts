import type { CapabilityStatus } from '../content/level-settings';
import { playIcon as icon } from './icons-play';

/** Narrowest and widest lens of the robot camera (vertical field of view, degrees). */
export const LENS = { min: 12, max: 65 } as const;

export type PhotoSlotId = 'last' | 'memory';

export interface RobotViewState {
  readonly firstPerson: boolean;
  /** The photo frame on screen (CSS pixels of the view): the photo column stands on its right. */
  readonly frame: { x: number; y: number; width: number; height: number };
  readonly zoom: number;
  readonly projecting: boolean;
  /** Pictures of the two photo slots (data URLs), when they hold one. */
  readonly last?: string;
  readonly memory?: string;
  /** The slot whose picture the projector shows. */
  readonly selected: PhotoSlotId;
  /** The robot carries a photo floppy that is not write-protected: the last photo can be recorded. */
  readonly canMemorize: boolean;
  /** The active photo floppy, if the robot carries one: its label, rank and protection. */
  readonly disk?: { readonly label: string; readonly index: number; readonly count: number; readonly protected: boolean };
  /** Whether the last photo, or the floppy's photo, can go back to the one before. */
  readonly undo: { readonly last: boolean; readonly memory: boolean };
  /** Corrections of the projected picture (keystone across and up, mirrors). */
  readonly keystone: readonly [number, number];
  readonly flip: readonly [boolean, boolean];
  /** Capabilities of the level (docs/30): each control shows as `controlPresence` says. */
  readonly camera: ControlPresence;
  readonly zoomable: ControlPresence;
  readonly projector: ControlPresence;
  /** Head aim relative to the body (yaw, pitch, roll, radians) and the limits of the robot's mode. */
  readonly aim: readonly [number, number, number];
  readonly limits: { readonly yaw: number; readonly pitch: number; readonly roll: number; readonly down?: number };
}

export interface RobotViewActions {
  shoot(): void;
  zoom(fov: number): void;
  toggleProjector(): void;
  lean(direction: -1 | 0 | 1): void;
  select(slot: PhotoSlotId): void;
  memorize(): void;
  /** Brings back the photo before the last one (camera or floppy). */
  undo(slot: PhotoSlotId): void;
  /** Next carried photo floppy. */
  nextDisk(): void;
  /** Keystone step (axis 0: across, 1: up; ±1), mirror (axis), or back to the plain picture. */
  keystone(axis: 0 | 1, direction: -1 | 1): void;
  flip(axis: 0 | 1): void;
  resetProjection(): void;
}

/**
 * How a control of the robot view shows (greg, 2026-12-09): hidden when the level forbids its
 * capability, or has not given it yet; greyed with a padlock when the player knows it but cannot
 * use it now (module to install, broken down, cut off); usable otherwise. A capability the level
 * leaves at the engine default stays usable, so its control shows (older levels keep their photos).
 */
export type ControlPresence = 'ready' | 'locked' | 'hidden';
export function controlPresence(status: CapabilityStatus, known: boolean, byDefault = false): ControlPresence {
  if (status === 'off' || (!known && !byDefault)) return 'hidden';
  return status === 'ready' ? 'ready' : 'locked';
}

/**
 * The robot view (docs/26, docs/69): the two photo slots stay at the top right in both views: the
 * last photo, and behind it, a little to the right and lower, the photo kept in the red photo
 * memory; a click on one projects it. The controls of the robot view itself (photo column, head
 * dial: `robot-view-controls.ts`) load at the first robot view; `ready` asks for a new pass then.
 */
export function mountRobotViewHud(host: HTMLElement, actions: RobotViewActions, ready: () => void = () => undefined) {
  const el = <K extends keyof HTMLElementTagNameMap>(tag: K, props: Record<string, unknown> = {}, html = '') => {
    const node = Object.assign(document.createElement(tag), props);
    if (html) node.innerHTML = html;
    return node;
  };
  /** A click on the photo enlarges it (no projector in the level); a click or Escape puts it back. */
  let zooms = false;
  let enlarged: { readonly box: HTMLElement; readonly image: HTMLImageElement } | undefined;
  const closeOnEscape = (event: KeyboardEvent) => { if (event.key === 'Escape') { event.preventDefault(); event.stopPropagation(); enlarge(''); } };
  function enlarge(url: string) {
    enlarged?.box.remove();
    enlarged = undefined;
    window.removeEventListener('keydown', closeOnEscape, true);
    if (!url) return;
    const box = el('button', { type: 'button', className: 'photo-enlarged', title: 'Cliquer pour ranger la photo' });
    box.dataset.photoEnlarged = '';
    const image = el('img', { alt: 'Dernière photo du robot, agrandie', src: url });
    box.append(image, el('span', {}, 'Cliquer pour ranger la photo'));
    box.onclick = () => enlarge('');
    host.append(box);
    enlarged = { box, image };
    window.addEventListener('keydown', closeOnEscape, true);
  }
  // Photo slots: the last photo in front, the kept one behind it (right and lower).
  const slots = el('div', { className: 'photo-slots' });
  const slot = (id: PhotoSlotId, label: string) => {
    const button = el('button', { type: 'button', className: `photo-slot photo-slot-${id}`, title: `${label} : cliquer pour la projeter`, ariaLabel: label, hidden: true });
    button.dataset.photoSlot = id;
    const image = el('img', { alt: label });
    if (id === 'last') image.className = 'robot-thumbnail';
    button.append(image);
    button.onclick = () => (zooms && id === 'last' ? enlarge(enlarged ? '' : image.src) : actions.select(id));
    return { button, image };
  };
  const memorySlot = slot('memory', 'Photo gardée en mémoire');
  const lastSlot = slot('last', 'Dernière photo du robot');
  const keep = el('button', { type: 'button', className: 'photo-keep has-icon', title: 'Garder la dernière photo dans la mémoire photo (disquette rouge)', hidden: true }, `${icon('floppy')}<span>Garder</span>`);
  keep.dataset.photoMemorize = '';
  keep.onclick = () => actions.memorize();
  // Small tools under the slots: undo, next floppy (only those that apply are shown).
  const tools = el('div', { className: 'photo-tools' });
  const photoTool = (data: string, text: string, title: string, run: () => void) => {
    const button = el('button', { type: 'button', title, hidden: true }, text);
    button.dataset.photoTool = data;
    button.onclick = run;
    tools.append(button);
    return button;
  };
  const undoLast = photoTool('undo-last', '↶ Photo', 'Revenir à la photo précédente', () => actions.undo('last'));
  const undoDisk = photoTool('undo-memory', '↶ Disquette', 'Remettre sur la disquette la photo d’avant', () => actions.undo('memory'));
  const nextDisk = photoTool('next-disk', 'Disquette ▸', 'Passer à la disquette photo suivante', () => actions.nextDisk());
  slots.append(memorySlot.button, lastSlot.button, keep, tools);
  host.append(slots);

  let controls: { update(next: RobotViewState): void; dispose(): void } | undefined;
  let loading = false;
  let disposed = false;
  let drawn: unknown[] | undefined;
  return {
    update(next: RobotViewState) {
      if (controls) controls.update(next);
      else if (next.firstPerson && !loading) {
        loading = true;
        void import('./robot-view-controls').then(module => {
          if (disposed) return;
          controls = module.mountRobotViewControls(host, actions);
          ready();
        }, () => { loading = false; });
      }
      // Docs/198: a level without a projector has a plain camera, one picture that a click enlarges.
      const plain = next.projector === 'hidden';
      if (enlarged && (!plain || !next.last)) enlarge('');
      const fields = [
        plain,
        next.last, next.memory, next.selected, next.canMemorize, next.disk?.label, next.disk?.index, next.disk?.count, next.disk?.protected,
        next.undo.last, next.undo.memory,
      ];
      if (drawn && fields.every((field, index) => field === drawn![index])) return;
      drawn = fields;
      for (const [entry, url, id] of [[lastSlot, next.last, 'last'], [memorySlot, next.memory, 'memory']] as const) {
        entry.button.hidden = !url;
        if (url && entry.image.src !== url) entry.image.src = url;
        entry.button.setAttribute('aria-pressed', String(next.selected === id));
      }
      // Recording needs a photo and a carried floppy; a protected one shows why it refuses.
      keep.hidden = !(next.disk && next.last);
      keep.disabled = !next.canMemorize;
      const diskName = next.disk ? `« ${next.disk.label} »${next.disk.count > 1 ? ` (${next.disk.index + 1}/${next.disk.count})` : ''}` : '';
      keep.title = next.disk?.protected ? `Disquette ${diskName} protégée en écriture` : `Enregistrer la dernière photo sur la disquette ${diskName} (une photo par disquette)`;
      keep.querySelector('span')!.textContent = next.disk?.protected ? 'Protégée' : 'Garder';
      memorySlot.button.title = `Photo de la disquette ${diskName} : cliquer pour la projeter`;
      undoLast.hidden = plain || !next.undo.last;
      lastSlot.button.title = plain ? 'Dernière photo du robot : cliquer pour l’agrandir' : 'Dernière photo du robot : cliquer pour la projeter';
      zooms = plain;
      if (enlarged && next.last && enlarged.image.src !== next.last) enlarged.image.src = next.last;
      undoDisk.hidden = !next.undo.memory;
      nextDisk.hidden = !next.disk || next.disk.count < 2;
    },
    dispose() {
      disposed = true;
      enlarge('');
      controls?.dispose();
      slots.remove();
    },
  };
}
