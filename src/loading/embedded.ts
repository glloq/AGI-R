/**
 * The game shown inside a page (docs/184, ADR 0256): the frame of the line to paste. A key the game does
 * not use would scroll the page around it, and the view would slide away while playing.
 */
export const embedded = () => typeof window !== 'undefined' && window.parent !== window;

const SCROLLING = new Set([' ', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'PageUp', 'PageDown', 'Home', 'End']);
/** Where those keys have their own use: a field, a button, a window that scrolls. */
const OWN_USE = 'input, textarea, select, button, a, summary, dialog, [role="dialog"], [contenteditable]';

export function keepPageStill() {
  // Set on the way down, so that it comes after every listener of the game: some look at `defaultPrevented`.
  window.addEventListener('keydown', event => {
    if (!SCROLLING.has(event.key) || event.ctrlKey || event.metaKey || event.altKey) return;
    if (event.target instanceof Element && event.target.closest(OWN_USE)) return;
    window.addEventListener('keydown', last => last.preventDefault(), { once: true });
  }, { capture: true });
}

if (embedded()) keepPageStill();
