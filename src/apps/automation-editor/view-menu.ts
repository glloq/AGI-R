/**
 * PM-6 (docs/62 § 3): a right click on an object of the 3D view, in « Automatiser », opens a short
 * menu of what can be programmed with it — a reaction started by it, a reaction that commands it,
 * and what already commands it (the filter of « Logique du niveau »). A right drag still turns the
 * camera: the menu opens only for a click that did not move.
 */
import { detects, isInteractive, objectActions, objectTriggers } from '../../content/reaction-words';
import { type Room } from '../../content/room';
import { pickEntity } from '../../runtime/editor-pick';
import { icon } from '../icons';

type Vec3 = [number, number, number];

export interface ViewMenuHost {
  /** The atelier is open, in edit (not while the level is tested). */
  active(): boolean;
  room(): Room | undefined;
  ray(x: number, y: number): { origin: ArrayLike<number>; direction: ArrayLike<number> };
  /** What the 3D editor lets the pointer reach (not hidden, locked or cut away): the same pick. */
  pickable(id: string): boolean;
  select(id: string): void;
  /** « Nouvelle réaction quand… » (`when`) or « Le commander… » (`do`). */
  create(mode: 'when' | 'do'): void;
  /** « Ce qui le commande » : « Logique du niveau », filtered on the object. */
  logic(): void;
}

const MOVE = 6;

export function mountViewMenu(root: HTMLElement, host: ViewMenuHost, signal: AbortSignal) {
  const menu = document.createElement('div');
  menu.className = 'view-menu';
  menu.dataset.viewMenu = '';
  menu.setAttribute('role', 'menu');
  menu.hidden = true;
  root.append(menu);
  signal.addEventListener('abort', () => menu.remove());

  const close = () => { menu.hidden = true; menu.replaceChildren(); };
  const item = (glyph: Parameters<typeof icon>[0], text: string, key: string, run: () => void) => {
    const node = document.createElement('button');
    node.type = 'button';
    node.setAttribute('role', 'menuitem');
    node.dataset.viewMenuItem = key;
    node.innerHTML = `${icon(glyph)}<span></span>`;
    node.querySelector('span')!.textContent = text;
    node.onclick = () => { close(); run(); };
    return node;
  };

  const isView = (target: EventTarget | null) => target instanceof HTMLCanvasElement && target.matches('canvas[data-robot-model]');
  // The right button: where it went down, and whether it is still down (on Linux the context menu
  // comes with the press, on Windows with the release): the menu opens on a release that did not move.
  let down: { x: number; y: number; pressed: boolean; asked: boolean } | undefined;
  root.addEventListener('pointerdown', event => {
    if (event.button === 2 && isView(event.target)) down = { x: event.clientX, y: event.clientY, pressed: true, asked: false };
    else if (!menu.hidden && !menu.contains(event.target as Node)) close();
  }, { signal, capture: true });
  addEventListener('pointerup', event => {
    if (event.button !== 2 || !down) return;
    const was = down;
    down = undefined;
    if (was.asked && Math.hypot(event.clientX - was.x, event.clientY - was.y) < MOVE) open(event.clientX, event.clientY);
  }, { signal, capture: true });
  root.addEventListener('contextmenu', event => {
    if (!isView(event.target) || !host.active()) return;
    event.preventDefault();
    if (down?.pressed && event.buttons & 2) { down.asked = true; return; }
    const moved = down && Math.hypot(event.clientX - down.x, event.clientY - down.y) >= MOVE;
    down = undefined;
    if (!moved) open(event.clientX, event.clientY);
  }, { signal });
  function open(x: number, y: number) {
    const room = host.room();
    if (!room || !host.active()) return;
    const { origin, direction } = host.ray(x, y);
    const picked = pickEntity({ entities: room.entities.filter(item => host.pickable(item.id)) }, Array.from(origin) as Vec3, Array.from(direction) as Vec3);
    if (!picked) return close();
    host.select(picked.id);
    const title = document.createElement('p');
    title.className = 'view-menu-title';
    title.textContent = picked.label;
    menu.replaceChildren(title);
    const starts = isInteractive(picked) || detects(picked) ? objectTriggers(picked)[0] : undefined;
    if (starts) menu.append(item('bolt', `Nouvelle réaction quand il ${starts.label}…`, 'when', () => host.create('when')));
    if (objectActions(room, picked).length) menu.append(item('play', 'Le commander…', 'do', () => host.create('do')));
    menu.append(item('filter', 'Ce qui le commande, ce qu’il déclenche', 'logic', () => host.logic()));
    menu.hidden = false;
    // Inside the window, near the pointer.
    const box = menu.getBoundingClientRect();
    menu.style.left = `${Math.max(4, Math.min(x, innerWidth - box.width - 4))}px`;
    menu.style.top = `${Math.max(4, Math.min(y, innerHeight - box.height - 4))}px`;
    menu.querySelector<HTMLElement>('[role="menuitem"]')?.focus();
  }
  menu.addEventListener('keydown', event => {
    const items = [...menu.querySelectorAll<HTMLElement>('[role="menuitem"]')];
    const at = items.indexOf(document.activeElement as HTMLElement);
    if (event.key === 'Escape') close();
    else if (event.key === 'ArrowDown' || event.key === 'ArrowUp') items[(at + (event.key === 'ArrowDown' ? 1 : items.length - 1)) % items.length]?.focus();
    else return;
    event.preventDefault();
    event.stopPropagation();
  }, { signal });
  addEventListener('blur', close, { signal });
  return { close };
}
