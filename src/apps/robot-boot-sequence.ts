import './robot-boot.css';

/**
 * The boot sequence of R-01 (lot RB-1, greg 2026-12-13), loaded on demand by `robot-eyes-boot`:
 * an old robot that wakes up like an old PC, half serious.
 *
 *   0.00 s  black (the eyelids, already shown)
 *   0.15 s  a dot of light at the centre, charging; it flashes at 1.3 s, goes out at 1.45 s
 *   0.30 s  start-up lines typed on the black (label, then its answer)
 *   1.00 s  the corners of the camera light up in green, blink once, stay
 *   1.50 s  the eyelids open on the picture
 *   1.80 s  the HUD icons come one after the other, the robot's capabilities last
 *   3.55 s  the corners go back to white; 3.80 s the robot is free
 *
 * Presentation only: CSS over the picture, no frame drawn for it. With fewer animations
 * (Réglages), the eyes open at once and the HUD comes in one go.
 */

/** Start-up lines: a label, its answer. `{link}` is the quality of ZIA's network here. */
const LINES: readonly (readonly [string, string])[] = [
  ['ZINDUSTRIES BIOS v0.77 · R-01', ''],
  ['USER BOOT', 'OK'],
  ['MEMORY TEST 640 Ko', 'largement assez'],
  ['LINK QUALITY', '{link}'],
];
/** One or two of these, drawn at each start, between the lines above and the last one. */
const JOKES: readonly (readonly [string, string])[] = [
  ['CHENILLES', 'dérouillées'],
  ['CAFÉ', 'introuvable'],
  ['HUMOUR', 'module 12 %'],
  ['GARANTIE', 'expirée (1987)'],
  ['PEUR DU NOIR', 'désactivée'],
  ['MISE À JOUR', 'reportée'],
  ['DISQUETTE A:', 'présente, je crois'],
  ['ODEUR DE POUSSIÈRE', 'normale'],
];
const LAST: readonly [string, string] = ['OPTICS', 'allumage'];

/** HUD elements in the order they come (before the capabilities, one by one). */
const ORDER = ['.robot-aim', '.player-gear', '.player-zia-network', '.player-battery', '.robot-head', '.robot-view-controls', '.photo-slots', '.key-hints-left', '.key-hints-right', '.robot-modes'];
/** Shown at the very end, with the free robot: messages and the status line. */
const LATE = ['.announcement', '.zia-notify', '.zia-bubbles', '[data-status]', '.interact-button', '.jump-charge'];

const T = { dot: 150, text: 300, frame: 1000, flash: 1300, dotOff: 1450, open: 1500, icons: 1800, iconsEnd: 3450, frameBack: 3550, end: 3800 };

export interface BootSequence {
  readonly host: HTMLElement;
  /** The eyelids' layer (`robot-eyes-boot`), where the dot and the lines go. */
  readonly layer: HTMLElement;
  readonly reduced: boolean;
  /** Called once the robot may move. */
  readonly done: () => void;
}

function linkQuality(host: HTMLElement) {
  const level = host.querySelector<HTMLElement>('[data-zia-network]')?.dataset.level;
  return level === undefined || level === '-1' ? 'aucun réseau (ZIA ?)' : level === '0' ? 'NOK, coupé' : 'OK';
}

/** Two jokes at most, different, picked at random. */
function jokes(random: () => number) {
  const first = Math.floor(random() * JOKES.length);
  const second = (first + 1 + Math.floor(random() * (JOKES.length - 1))) % JOKES.length;
  return random() < 0.5 ? [JOKES[first]!] : [JOKES[first]!, JOKES[second]!];
}

/** The start-up lines of this boot, `{link}` filled. */
export function bootLines(link: string, random: () => number = Math.random) {
  return [...LINES, ...jokes(random), LAST].map(([label, answer]) => [label, answer.replace('{link}', link)] as const);
}

/** Plays the sequence; returns a function that stops it (the caller then removes the layer). */
export function playBootSequence({ host, layer, reduced, done }: BootSequence): () => void {
  const timers: ReturnType<typeof setTimeout>[] = [];
  const at = (ms: number, run: () => void) => timers.push(setTimeout(run, ms));
  const frame = host.querySelector<HTMLElement>('.photo-frame');
  const show = (element: Element | null | undefined) => element?.setAttribute('data-boot-shown', '');
  const showAll = (selectors: readonly string[]) => { for (const selector of selectors) for (const element of host.querySelectorAll(selector)) show(element); };
  layer.dataset.phase = 'black';
  if (reduced) {
    at(300, () => { layer.dataset.phase = 'open'; show(frame); showAll([...ORDER, '.capability-hud', '.capability-hud > *', ...LATE]); });
    at(700, done);
    return () => timers.forEach(clearTimeout);
  }
  const dot = Object.assign(document.createElement('i'), { className: 'boot-dot' });
  const text = Object.assign(document.createElement('pre'), { className: 'boot-lines' });
  layer.append(dot, text);
  at(T.dot, () => { dot.dataset.on = 'charge'; });
  const lines = bootLines(linkQuality(host));
  const step = (T.flash - 80 - T.text) / lines.length;
  lines.forEach(([label, answer], index) => {
    const row = Object.assign(document.createElement('span'), { textContent: answer ? `${label} ` : label });
    const reply = Object.assign(document.createElement('b'), { textContent: answer ? `${'.'.repeat(Math.max(2, 24 - label.length))} ${answer}` : '' });
    at(T.text + index * step, () => text.append(row));
    if (answer) at(T.text + index * step + step * 0.55, () => { row.append(reply); });
  });
  at(T.frame, () => { if (frame) { frame.dataset.bootFrame = 'blink'; show(frame); } });
  at(T.flash, () => { dot.dataset.on = 'flash'; });
  at(T.dotOff, () => { dot.dataset.on = 'off'; text.dataset.off = ''; });
  at(T.open, () => { layer.dataset.phase = 'open'; });
  // The icons: the fixed ones first, then each capability the level shows, the robot's last.
  at(T.icons, () => {
    const items = [...ORDER.flatMap(selector => [...host.querySelectorAll(selector)]),
      ...host.querySelectorAll('.capability-hud > :not([hidden])')];
    const gap = (T.iconsEnd - T.icons) / Math.max(1, items.length);
    const bar = host.querySelector('.capability-hud');
    items.forEach((item, index) => at(index * gap, () => {
      if (item.parentElement === bar) show(bar);
      item.setAttribute('data-boot-in', '');
      show(item);
    }));
  });
  at(T.frameBack, () => { if (frame) frame.dataset.bootFrame = 'back'; });
  at(T.end, () => {
    done();
  });
  return () => {
    timers.forEach(clearTimeout);
    if (frame) delete frame.dataset.bootFrame;
    for (const element of host.querySelectorAll('[data-boot-in]')) element.removeAttribute('data-boot-in');
  };
}
