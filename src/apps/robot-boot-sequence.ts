import './robot-boot.css';
import { BATTERY_FULL_TEXTS, BATTERY_STEPS, BOOT_HEADER, COMIC_LINES, LINK_TEXTS, MEMORY_TEXTS } from '../content/robot-boot-texts';
import { DEFAULT_LINK_PERCENT, type RobotBootSettings } from '../content/robot-boot-settings';
import type { CapabilityId, CapabilityStatus } from '../content/level-settings';
import type { RobotModeId } from '../content/robot-modes';

/**
 * The boot sequence of R-01 (lots RB-1, RB-2, greg 2026-12-13), loaded on demand by
 * `robot-eyes-boot`: an old Z Industries robot that wakes up like an old PC, half serious.
 *
 *   0.00 s  black (the eyelids, already shown)
 *   0.10 s  `Z OIS V.09.05  BUILD 01.07.09-R` top left, word by word
 *   0.15 s  a dot of light at the centre, charging
 *   0.55 s  the lines typed under it (link, memory, comic line, capabilities), the battery top right
 *   1.00 s  the corners of the camera light up green and wide, blink once, stay
 *   1.35 s  the dot stretches into a line across the screen (an old cathode-ray TV)
 *   1.55 s  the line splits up and down: the black opens on the picture
 *   1.90 s  the HUD icons come one after the other, the robot's capabilities last
 *   2.50 s  the corners shrink back and turn white
 *   3.50 s  the texts go; 3.80 s the robot is free
 *
 * Presentation only: CSS over the picture, no frame drawn for it. With fewer animations
 * (Réglages), the eyes open at once and the HUD comes in one go.
 */

/** What the boot reports about the level, read when it starts. */
export interface BootReport {
  readonly settings?: RobotBootSettings;
  /** Charge at the start (0-100), when the level has a battery. */
  readonly battery?: number;
  readonly capabilities: readonly { readonly id: CapabilityId; readonly status: CapabilityStatus }[];
  readonly modes: readonly RobotModeId[];
}

export interface BootSequence {
  readonly host: HTMLElement;
  /** The eyelids' layer (`robot-eyes-boot`), where the dot and the lines go. */
  readonly layer: HTMLElement;
  readonly reduced: boolean;
  readonly report: BootReport;
  /** Called once the robot may move. */
  readonly done: () => void;
}

/** HUD elements in the order they come (before the capabilities, one by one). */
const ORDER = ['.robot-aim', '.player-gear', '.player-zia-network', '.player-battery', '.robot-head', '.robot-view-controls', '.photo-slots', '.key-hints-left', '.key-hints-right', '.robot-modes', '.robot-arms'];
/** Shown at the very end, with the free robot: messages and the status line. */
const LATE = ['.announcement', '.zia-notify', '.zia-bubbles', '[data-status]', '.action-spots', '.touch-controls', '.touch-view-group', '.throw-charge'];

const T = { header: 100, word: 80, dot: 150, lines: 550, battery: 700, frame: 1000, stretch: 1350, open: 1550, icons: 1900, iconsEnd: 3350, frameBack: 2500, textOff: 3500, end: 3800 };
/** How long the boot plays (ms), until `done`: the game's view is there at that instant. */
export const bootLength = (reduced: boolean) => (reduced ? REDUCED_END : T.end);
/** The black opens from the middle in this time (`.eyes-boot-lid`, robot-boot.css). */
const LIDS = 300;
/** When the game's picture is there (ms): the green line split, the black gone. */
export const bootReveal = (reduced: boolean) => (reduced ? REDUCED_OPEN : T.open) + LIDS;
/** The short boot with reduced animations: the eyes open at 300 ms, done at 700 ms. */
const REDUCED_END = 700;
const REDUCED_OPEN = 300;
/** Width of a label and its dots, in characters. */
const COLUMN = 24;

/** The robot's equipment as the boot lists it (greg's names), from what the level gives. */
const EQUIPMENT: readonly (readonly [string, CapabilityId | RobotModeId | 'always'])[] = [
  ['TRACK DRIVE', 'always'], ['NECK EXTENSION', 'tall'], ['HEAD ROTATION', 'always'], ['OPTICAL ZOOM', 'zoom'], ['HEADLIGHTS', 'lamp'],
  ['GRIPPERS', 'gripper'], ['DISK DRIVE', 'photoMemory'], ['PHOTO CAPTURE', 'camera'], ['IMAGE PROJECTION', 'projector'], ['JUMP', 'jump'], ['HUMANOID MODE', 'humanoid'],
];
const STATUS_TEXT: Readonly<Record<CapabilityStatus, string>> = { ready: 'ENABLED', locked: 'NOT INSTALLED', suspended: 'SUSPENDED', faulty: 'FAULTY', off: '' };
const MODES: readonly string[] = ['compact', 'tall', 'humanoid'];

const pick = <T>(list: readonly T[], random: () => number) => list[Math.min(list.length - 1, Math.floor(random() * list.length))]!;
/** `LABEL ....... ANSWER`. */
export const dotted = (label: string, answer: string) => `${label} ${'.'.repeat(Math.max(3, COLUMN - label.length))} ${answer}`;

/** The battery's text for a charge at the start (greg's steps; at full charge, one drawn). */
export function batteryText(percent: number, random: () => number = Math.random) {
  return BATTERY_STEPS.find(([ceiling]) => percent <= ceiling)?.[1] ?? pick(BATTERY_FULL_TEXTS, random);
}

/** The lines of this boot under the header, and the battery line (top right), as the level sets them. */
export function bootLines(report: BootReport, random: () => number = Math.random) {
  const settings = report.settings ?? {};
  const text = (value: string | false | undefined, list: readonly string[]) => value === false ? undefined : value ?? pick(list, random);
  const lines: string[] = [];
  const link = text(settings.link, LINK_TEXTS);
  if (link) lines.push(`${dotted('LINK QUALITY', `${Math.round(settings.linkPercent ?? DEFAULT_LINK_PERCENT)} %`)}  ${link}`);
  const memory = text(settings.memory, MEMORY_TEXTS);
  if (memory) lines.push(dotted('MEMORY', memory));
  const comic = text(settings.comic, COMIC_LINES);
  if (comic) {
    const [label, answer] = comic.split('|');
    lines.push(answer ? dotted(label!, answer) : label!);
  }
  if (settings.capabilities !== false) {
    const status = new Map<string, CapabilityStatus>(report.capabilities.map(({ id, status }) => [id, status]));
    for (const [label, source] of EQUIPMENT) {
      const answer = source === 'always' ? 'ENABLED'
        : MODES.includes(source) ? report.modes.includes(source as RobotModeId) ? 'ENABLED' : ''
          : STATUS_TEXT[status.get(source) ?? 'off'];
      if (answer) lines.push(dotted(label, answer));
    }
  }
  const battery = report.battery === undefined || settings.battery === false ? undefined
    : `${dotted('BATTERY LEVEL', `${Math.round(report.battery)} %`)}\n${settings.battery ?? batteryText(report.battery, random)}`;
  return { lines, battery };
}

/** Plays the sequence; returns a function that stops it (the caller then removes the layer). */
export function playBootSequence({ host, layer, reduced, report, done }: BootSequence): () => void {
  const timers: ReturnType<typeof setTimeout>[] = [];
  const at = (ms: number, run: () => void) => timers.push(setTimeout(run, ms));
  const frame = host.querySelector<HTMLElement>('.photo-frame');
  const show = (element: Element | null | undefined) => element?.setAttribute('data-boot-shown', '');
  const showAll = (selectors: readonly string[]) => { for (const selector of selectors) for (const element of host.querySelectorAll(selector)) show(element); };
  layer.dataset.phase = 'black';
  if (reduced) {
    at(REDUCED_OPEN, () => { layer.dataset.phase = 'open'; show(frame); showAll([...ORDER, '.capability-hud', '.capability-hud > *', ...LATE]); });
    at(REDUCED_END, done);
    return () => timers.forEach(clearTimeout);
  }
  const dot = Object.assign(document.createElement('i'), { className: 'boot-dot' });
  const text = Object.assign(document.createElement('pre'), { className: 'boot-lines' });
  const header = Object.assign(document.createElement('strong'), { className: 'boot-header' });
  const power = Object.assign(document.createElement('pre'), { className: 'boot-lines boot-battery' });
  text.append(header);
  layer.append(dot, text, power);
  // The header, word by word (a pause at each space).
  BOOT_HEADER.split(/(?<= )/).forEach((word, index) => at(T.header + index * T.word, () => { header.textContent += word; }));
  at(T.dot, () => { dot.dataset.on = 'charge'; });
  const { lines, battery } = bootLines(report);
  const step = Math.min(90, (T.stretch - 50 - T.lines) / Math.max(1, lines.length));
  lines.forEach((line, index) => at(T.lines + index * step, () => text.append(Object.assign(document.createElement('span'), { textContent: line }))));
  if (battery) at(T.battery, () => { power.textContent = battery; });
  at(T.frame, () => { if (frame) { frame.dataset.bootFrame = 'blink'; show(frame); } });
  at(T.stretch, () => { dot.dataset.on = 'line'; });
  at(T.open, () => { layer.dataset.phase = 'open'; dot.dataset.on = 'split'; });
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
  at(T.textOff, () => { text.dataset.off = ''; power.dataset.off = ''; });
  at(T.end, done);
  return () => {
    timers.forEach(clearTimeout);
    if (frame) delete frame.dataset.bootFrame;
    for (const element of host.querySelectorAll('[data-boot-in]')) element.removeAttribute('data-boot-in');
  };
}
