/**
 * ORCH-ÉCLAIR (docs/174): what the pointer or the keyboard rests on in a list or a graph, to light its
 * objects in the 3D view; nothing once they leave it.
 */
export function onNodeHover(root: HTMLElement, light: (target?: Element) => void) {
  root.addEventListener('pointerover', event => {
    // A finger has no hover: it opens the line, nothing else. A button held down drags the plane, a node or a wire.
    if (event.pointerType !== 'touch' && !event.buttons && event.target instanceof Element) light(event.target);
  });
  root.addEventListener('pointerleave', () => light());
  root.addEventListener('focusin', event => { if (event.target instanceof Element && event.target.matches(':focus-visible')) light(event.target); });
  root.addEventListener('focusout', () => { if (!root.matches(':hover')) light(); });
}
