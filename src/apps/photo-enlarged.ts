/**
 * The last photo, enlarged over the game (docs/198), loaded at the first click on its thumbnail.
 * Two fingers, the wheel or − and + zoom the photo, a drag moves it, inside its frame: neither the
 * page nor the view of the robot moves with it (greg, 2026-12-26).
 */

/** What the frame shows: scale (1 = the whole photo) and place of the photo's corner, in shares of the frame. */
export interface PhotoFraming { readonly scale: number; readonly x: number; readonly y: number }
export const WHOLE: PhotoFraming = { scale: 1, x: 0, y: 0 };
const LARGEST = 6;

/** The photo always covers its frame. */
const covering = (scale: number, x: number, y: number): PhotoFraming => ({ scale, x: Math.min(0, Math.max(1 - scale, x)), y: Math.min(0, Math.max(1 - scale, y)) });
/** Zooms by `ratio`, the point (x, y) of the frame staying where it is. */
export function zoomPhoto(from: PhotoFraming, ratio: number, x = 0.5, y = 0.5): PhotoFraming {
  const scale = Math.min(LARGEST, Math.max(1, from.scale * ratio));
  return covering(scale, x - (x - from.x) * scale / from.scale, y - (y - from.y) * scale / from.scale);
}
export const movePhoto = (from: PhotoFraming, dx: number, dy: number) => covering(from.scale, from.x + dx, from.y + dy);

export function openPhoto(host: HTMLElement, url: string, close: () => void) {
  const box = document.createElement('div');
  box.className = 'photo-enlarged';
  box.dataset.photoEnlarged = '';
  box.setAttribute('role', 'group');
  box.setAttribute('aria-label', 'Dernière photo du robot, agrandie');
  const frame = document.createElement('div');
  frame.className = 'photo-enlarged-frame';
  const image = document.createElement('img');
  image.alt = 'Dernière photo du robot, agrandie';
  image.draggable = false;
  image.src = url;
  frame.append(image);
  const tools = document.createElement('div');
  tools.className = 'photo-enlarged-frame-tools';
  let framing = WHOLE;
  const show = (next: PhotoFraming) => {
    framing = next;
    image.style.transform = `translate(${next.x * 100}%, ${next.y * 100}%) scale(${next.scale})`;
    box.dataset.photoZoom = next.scale.toFixed(2);
  };
  for (const [text, label, run] of [
    ['−', 'Réduire la photo', () => show(zoomPhoto(framing, 1 / 1.5))],
    ['+', 'Agrandir la photo', () => show(zoomPhoto(framing, 1.5))],
    ['Fermer', 'Ranger la photo', close],
  ] as const) {
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = text;
    button.title = label;
    button.setAttribute('aria-label', label);
    // The keys go on driving R-01 after a click.
    button.onclick = () => { button.blur(); run(); };
    tools.append(button);
  }
  box.append(frame, tools);

  const at = (x: number, y: number): [number, number] => {
    const box = frame.getBoundingClientRect();
    return [(x - box.left) / box.width, (y - box.top) / box.height];
  };
  const fingers = new Map<number, [number, number]>();
  /** Middle of the fingers on the photo, and how far apart the first two are. */
  const hand = () => {
    const [a, b = a] = [...fingers.values()] as [[number, number], [number, number]?];
    return { x: (a[0] + b[0]) / 2, y: (a[1] + b[1]) / 2, apart: Math.hypot(a[0] - b[0], a[1] - b[1]) };
  };
  frame.addEventListener('pointerdown', event => {
    if (event.button !== 0) return;
    if (fingers.size < 2) fingers.set(event.pointerId, [event.clientX, event.clientY]);
    frame.setPointerCapture(event.pointerId);
  });
  frame.addEventListener('pointermove', event => {
    if (!fingers.has(event.pointerId)) return;
    const before = hand();
    fingers.set(event.pointerId, [event.clientX, event.clientY]);
    const now = hand(), [x0, y0] = at(before.x, before.y), [x, y] = at(now.x, now.y);
    const moved = movePhoto(framing, x - x0, y - y0);
    show(before.apart > 0 && now.apart > 0 ? zoomPhoto(moved, now.apart / before.apart, x, y) : moved);
  });
  const lift = (event: PointerEvent) => { fingers.delete(event.pointerId); };
  frame.addEventListener('pointerup', lift);
  frame.addEventListener('pointercancel', lift);
  frame.addEventListener('dblclick', event => show(framing.scale > 1 ? WHOLE : zoomPhoto(framing, 2.5, ...at(event.clientX, event.clientY))));
  box.addEventListener('wheel', event => {
    event.preventDefault();
    event.stopPropagation();
    show(zoomPhoto(framing, Math.exp(-event.deltaY * (event.deltaMode === 1 ? 0.05 : 0.002)), ...at(event.clientX, event.clientY)));
  }, { passive: false });
  // Safari zooms the page by gestures of its own.
  for (const name of ['touchmove', 'gesturestart']) box.addEventListener(name, event => event.preventDefault(), { passive: false });

  // One finger beside the photo, on a control of the game: the page stays still there too.
  host.classList.add('photo-open');
  show(WHOLE);
  host.append(box);
  return {
    /** Another photo has been taken: shown whole. */
    show(next: string) { if (image.src !== next) { image.src = next; show(WHOLE); } },
    remove() { host.classList.remove('photo-open'); box.remove(); },
  };
}
