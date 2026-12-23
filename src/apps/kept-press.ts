/** What a press may be meant for: a button, a fold, a box to tick. */
const PRESSED = 'button, summary, label, input[type="checkbox"], input[type="radio"]';

/** The same control, drawn again: what it is, what it says and the hooks it carries. */
const same = (a: Element, b: Element) =>
  a.tagName === b.tagName && a.textContent === b.textContent && JSON.stringify((a as HTMLElement).dataset) === JSON.stringify((b as HTMLElement).dataset);

/**
 * LIENS-36 (docs/140): a field left by clicking a button is written first, which draws the panel
 * again: the button pressed is gone before the release, and the browser drops the click. The same
 * button, back under the pointer, gets it. Nothing else is touched: only a press during which a
 * field changed, and whose control left the page.
 */
export function keepPresses(root: Document) {
  let pressed: Element | undefined;
  let changed = false;
  const down = (event: PointerEvent) => {
    changed = false;
    pressed = event.button === 0 && event.target instanceof Element ? event.target.closest(PRESSED) ?? undefined : undefined;
  };
  const change = () => { changed = true; };
  const up = (event: PointerEvent) => {
    const control = pressed;
    pressed = undefined;
    if (!control || !changed || control.isConnected) return;
    const twin = root.elementFromPoint(event.clientX, event.clientY)?.closest<HTMLElement>(PRESSED);
    if (twin && same(control, twin)) twin.click();
  };
  root.addEventListener('pointerdown', down, true);
  root.addEventListener('change', change, true);
  root.addEventListener('pointerup', up, true);
  return () => {
    root.removeEventListener('pointerdown', down, true);
    root.removeEventListener('change', change, true);
    root.removeEventListener('pointerup', up, true);
  };
}
