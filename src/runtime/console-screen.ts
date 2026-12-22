import type { FaceId } from '../content/console-faces';
import { isGesture, type GestureId } from '../content/gesture-ids';
import type { Entity, Mechanism } from '../content/room';
import type { ClipId } from '../content/screen-clips';
import type { ConsoleState } from './consoles';

type AiConsole = Extract<Mechanism, { type: 'ai-console' }>;
type Disk = NonNullable<Extract<Mechanism, { type: 'item' }>['disk']>;

export const BOOT_SECONDS = 1.4;
export const READ_SECONDS = 1;
const BLINK_PERIOD = 4;
const BLINK_SECONDS = 0.15;

/** What the console screen shows: a pure function of world state and time, never of the view. */
export interface ScreenView {
  readonly mode: 'off' | 'boot' | 'face' | 'disk' | 'image' | 'scores' | 'clip';
  readonly face?: FaceId;
  /** Image mode: the picture of the floppy, in its original colours or phosphor green. */
  readonly image?: string;
  readonly colour?: boolean;
  readonly title?: string;
  readonly text?: string;
  /** v82 (TF-2): a gesture of the program, played from `at` (world seconds) by the face motion. */
  readonly gesture?: { readonly id: GestureId; readonly at: number };
  /** v82 (TF-2): gestures the face may play by itself at rest, not before `after`. */
  readonly spontaneous?: { readonly gestures: readonly GestureId[]; readonly every: number; readonly after: number };
  /** Z-2 (docs/72): where the eyes look, x and y from -1 to 1 (ZIA following the robot). */
  readonly gaze?: readonly [number, number];
  /** Lot Z-13: the rows of a score board, [label, value]. */
  readonly rows?: readonly (readonly [string, string])[];
  /** Lot PROJ-1: an animation (`screen-clips.ts`) and the number of its picture. */
  readonly clip?: ClipId;
  readonly frame?: number;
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
  /** When the face was asked (a gesture plays from then). */
  readonly faceAt?: number | undefined;
  readonly speaking: boolean;
  readonly image?: string | null | undefined;
  readonly spontaneous?: { readonly gestures: readonly GestureId[]; readonly every: number } | undefined;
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
    // A gesture is played by the face motion (its steps load with it): the view only names it.
    const gesture = isGesture(program.face) ? { gesture: { id: program.face, at: program.faceAt ?? 0 } } : {};
    const spontaneous = program.spontaneous ? { spontaneous: { ...program.spontaneous, after: program.faceAt ?? 0 } } : {};
    if (program.speaking && mouths.length > 1) return { mode: 'face', face: mouths[Math.floor(time / MOUTH_SECONDS) % mouths.length]!, ...gesture };
    if (program.face && !isGesture(program.face)) return { mode: 'face', face: allowed(config, program.face as FaceId), ...spontaneous };
    if (isGesture(program.face)) return { mode: 'face', face: config.idle, ...gesture, ...spontaneous };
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
  const spontaneous = program?.spontaneous ? { spontaneous: { ...program.spontaneous, after: program.faceAt ?? 0 } } : {};
  return { mode: 'face', face: blinking ? 'blink' : config.idle, text: greeting, ...spontaneous };
}

/** Stable key of a screen view: the canvas is redrawn only when it changes. */
export function screenKey(view: ScreenView) {
  return `${view.mode}|${view.face ?? ''}|${view.title ?? ''}|${view.text ?? ''}|${view.image ?? ''}|${view.colour ? 1 : 0}|${view.gesture ? `${view.gesture.id}@${view.gesture.at}` : ''}|${view.gaze ? view.gaze.join(',') : ''}|${view.rows ? view.rows.map(row => row.join('=')).join(';') : ''}|${view.clip ? `${view.clip}#${view.frame ?? 0}` : ''}`;
}

/** The floppy currently in a console, with its content. */
export function insertedDisk(entities: readonly Entity[], state: Readonly<ConsoleState>) {
  if (!state.disk) return undefined;
  const mechanism = entities.find(entity => entity.id === state.disk)?.mechanism;
  return mechanism?.type === 'item' && mechanism.disk ? { id: state.disk, content: mechanism.disk } : undefined;
}
