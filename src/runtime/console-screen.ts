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

/**
 * What a terminal program (docs/47 § 10) shows on its console: its expression, its mouth moving
 * while its text is typed out, or a picture. Undefined: the console's own screen.
 */
export interface ProgramFace {
  readonly face?: string | undefined;
  readonly speaking: boolean;
  readonly image?: string | null | undefined;
}

/** Mouth shapes alternated while the program speaks, those the room declared (none: no lip-sync). */
const MOUTH: readonly FaceId[] = ['talk-a', 'talk-closed', 'talk-o', 'talk-closed'];
const MOUTH_SECONDS = 0.12;

export function consoleScreen(config: AiConsole, state: Readonly<ConsoleState>, disk: { id: string; content: Disk } | undefined, time: number, program?: ProgramFace): ScreenView {
  if (!state.power) return { mode: 'off' };
  if (time - state.poweredAt < BOOT_SECONDS) return { mode: 'boot' };
  if (disk && time - state.diskAt < READ_SECONDS) return { mode: 'disk', face: allowed(config, 'loading'), title: disk.content.label, text: 'Lecture…' };
  if (program) {
    if (program.image) return { mode: 'image', image: program.image, colour: false };
    const mouths = MOUTH.filter(face => config.faces.includes(face));
    if (program.speaking && mouths.length > 1) return { mode: 'face', face: mouths[Math.floor(time / MOUTH_SECONDS) % mouths.length]! };
    if (program.face) return { mode: 'face', face: allowed(config, program.face as FaceId) };
  }
  if (disk) {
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
