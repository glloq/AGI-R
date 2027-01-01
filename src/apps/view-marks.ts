/** Marks of a tool pinned to points of the 3D view: they follow the camera, whatever moves it (PIECES-27). */
type Vec3 = readonly [number, number, number];

export function mountViewMarks(stage: HTMLElement, project: (point: Vec3) => readonly [number, number]) {
  const overlay = document.createElement('div');
  overlay.className = 'room-marks';
  overlay.hidden = true;
  stage.append(overlay);
  let marks: readonly { readonly node: HTMLElement; readonly at: Vec3 }[] = [];
  let frame: number | undefined;

  function follow() {
    frame = undefined;
    if (overlay.hidden || !overlay.isConnected) return;
    const box = stage.getBoundingClientRect();
    for (const { node, at } of marks) {
      const [x, y] = project(at);
      const inside = Number.isFinite(x) && x > box.left && x < box.right && y > box.top && y < box.bottom;
      node.style.visibility = inside ? '' : 'hidden';
      if (inside) node.style.transform = `translate(${(x - box.left).toFixed(1)}px, ${(y - box.top).toFixed(1)}px) translate(-50%, -50%)`;
    }
    frame = requestAnimationFrame(follow);
  }

  return {
    set(next: typeof marks) {
      marks = next;
      // The same nodes stay in place: a mark keeps the focus and its press.
      if (next.length !== overlay.children.length || next.some(({ node }, index) => overlay.children[index] !== node)) overlay.replaceChildren(...next.map(item => item.node));
      overlay.hidden = !next.length;
      if (next.length) frame ??= requestAnimationFrame(follow);
      else if (frame !== undefined) {
        cancelAnimationFrame(frame);
        frame = undefined;
      }
    },
  };
}
