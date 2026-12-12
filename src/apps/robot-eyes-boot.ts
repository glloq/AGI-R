/**
 * Boot of R-01's eyes (lot CX-2, greg 2026-12-12): when a level starts in a capsule open only at
 * the front, the robot view held, the player first sees R-01 wake up: black, a few lines of its
 * start-up, then its eyelids (two black bands) open on the picture with a short flicker.
 * Presentation only: CSS animations over the picture, no frame drawn for it, no input taken
 * (the capsule opens on the first move as before). Removed once done; `data-robot-boot` on the
 * picture says `on` while it plays, `done` after.
 */
const SECONDS = 2.6;
const LINES = ['R-01 · AMORÇAGE', 'Capteurs optiques…… OK', 'Liaison hôte…… OK', 'Vision : ouverture'];

/** Plays the boot over `host` once; returns a function that ends it at once (disposal, skip). */
export function playEyesBoot(host: HTMLElement, canvas: HTMLElement, reduced = false): () => void {
  const layer = document.createElement('div');
  layer.className = 'eyes-boot';
  layer.setAttribute('aria-hidden', 'true');
  if (reduced) layer.dataset.reduced = '';
  layer.style.setProperty('--boot', `${reduced ? 0.6 : SECONDS}s`);
  const text = document.createElement('pre');
  text.textContent = LINES.join('\n');
  layer.append(Object.assign(document.createElement('i'), { className: 'eyes-boot-lid' }), Object.assign(document.createElement('i'), { className: 'eyes-boot-lid' }), text);
  host.append(layer);
  canvas.dataset.robotBoot = 'on';
  let timer: ReturnType<typeof setTimeout> | undefined = setTimeout(() => end(), (reduced ? 0.6 : SECONDS) * 1000 + 100);
  function end() {
    if (timer === undefined) return;
    clearTimeout(timer);
    timer = undefined;
    layer.remove();
    canvas.dataset.robotBoot = 'done';
  }
  return end;
}
