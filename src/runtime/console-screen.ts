import type { FaceId } from '../content/console-faces';
import type { Entity, Mechanism } from '../content/room';
import type { ConsoleState } from './consoles';

type AiConsole = Extract<Mechanism, { type: 'ai-console' }>;
type Disk = NonNullable<Extract<Mechanism, { type: 'item' }>['disk']>;

export const BOOT_SECONDS = 1.4;
export const READ_SECONDS = 1;
const BLINK_PERIOD = 4;
const BLINK_SECONDS = 0.15;

/** What the console screen shows: a pure function of world state and time, never of the view. */
export interface ScreenView {
  readonly mode: 'off' | 'boot' | 'face' | 'disk' | 'image';
  readonly face?: FaceId;
  /** Image mode: the picture of the floppy, in its original colours or phosphor green. */
  readonly image?: string;
  readonly colour?: boolean;
  readonly title?: string;
  readonly text?: string;
}

/** A face the room did not declare is never drawn: the console falls back to its idle face. */
function allowed(config: AiConsole, face: FaceId | undefined, fallback: FaceId = config.idle) {
  return face && config.faces.includes(face) ? face : fallback;
}

export function consoleScreen(config: AiConsole, state: Readonly<ConsoleState>, disk: { id: string; content: Disk } | undefined, time: number): ScreenView {
  if (!state.power) return { mode: 'off' };
  if (time - state.poweredAt < BOOT_SECONDS) return { mode: 'boot' };
  if (disk) {
    if (time - state.diskAt < READ_SECONDS) return { mode: 'disk', face: allowed(config, 'loading'), title: disk.content.label, text: 'Lecture…' };
    const accepted = config.accepts.includes(disk.id);
    // A readable floppy with a picture shows it (a corrupt one never does).
    if (disk.content.image && disk.content.kind !== 'corrupt') {
      return { mode: 'image', image: disk.content.image, colour: disk.content.colour ?? false, title: disk.content.label };
    }
    const reaction = disk.content.face ?? (disk.content.kind === 'corrupt' ? 'error' : accepted ? 'complete' : 'confused');
    const text = disk.content.kind === 'corrupt' ? 'Données corrompues.' : disk.content.text ?? (accepted ? 'Accès accordé.' : 'Contenu lu.');
    return { mode: 'disk', face: allowed(config, reaction), title: disk.content.label, text };
  }
  // Idle: blink briefly every few seconds when the room loads the blink face.
  const blinking = config.faces.includes('blink') && (time - state.poweredAt) % BLINK_PERIOD < BLINK_SECONDS;
  const greeting = config.greeting && time - state.poweredAt < BOOT_SECONDS + 3 ? config.greeting : undefined;
  return { mode: 'face', face: blinking ? 'blink' : config.idle, text: greeting };
}

/** Stable key of a screen view: the canvas is redrawn only when it changes. */
export function screenKey(view: ScreenView) {
  return `${view.mode}|${view.face ?? ''}|${view.title ?? ''}|${view.text ?? ''}|${view.image ?? ''}|${view.colour ? 1 : 0}`;
}

/** The floppy currently in a console, with its content. */
export function insertedDisk(entities: readonly Entity[], state: Readonly<ConsoleState>) {
  if (!state.disk) return undefined;
  const mechanism = entities.find(entity => entity.id === state.disk)?.mechanism;
  return mechanism?.type === 'item' && mechanism.disk ? { id: state.disk, content: mechanism.disk } : undefined;
}
