import * as z from 'zod/mini';
import { animationCues } from './cues';

/**
 * Gestures of R-01 (docs/36 § 12): short poses of the robot's own joints made by the author — the
 * hull (height, pitch, lean, sideways shift), the two tracks, the neck, the head, the arms with their
 * hands and the legs (docs/202) — played by a
 * robot track of an animation or by a reaction. Presentation only, like the robot's moods: a
 * gesture never moves the robot in the world, never changes the replay, the save or a puzzle.
 *
 * Plain data: keys at times, each giving some of the channels below (a channel a key leaves out is
 * at rest there), and optionally a sound heard as the key is reached (presentation as well). Every channel is bounded so that no gesture can push the head into the hull or a
 * ceiling, or tip the robot further than its suspension does on a step.
 */
export const GESTURE_LIMITS = { gestures: 16, keys: 16, duration: 10 } as const;

export interface GestureChannel {
  readonly id: GestureChannelId;
  readonly label: string;
  readonly unit: 'cm' | '°' | '%';
  readonly min: number;
  readonly max: number;
  readonly step: number;
  readonly group: 'head' | 'hull' | 'tracks' | 'leftArm' | 'rightArm' | 'legs';
}

/** Channels of a key, in the author's units (centimetres and degrees). */
export const gestureChannels = [
  { id: 'yaw', label: 'Tête : tourner (gauche +)', unit: '°', min: -90, max: 90, step: 5, group: 'head' },
  { id: 'headPitch', label: 'Tête : lever (haut +)', unit: '°', min: -35, max: 35, step: 5, group: 'head' },
  { id: 'headRoll', label: 'Tête : pencher (droite +)', unit: '°', min: -25, max: 25, step: 5, group: 'head' },
  { id: 'neck', label: 'Cou : rentrer', unit: 'cm', min: -8, max: 0, step: 0.5, group: 'head' },
  /** Schema v51: the lids over the visor's two lenses (0 % open, 100 % shut). */
  { id: 'eyes', label: 'Yeux : fermer', unit: '%', min: 0, max: 100, step: 10, group: 'head' },
  { id: 'lift', label: 'Coque : hauteur', unit: 'cm', min: -3, max: 3, step: 0.5, group: 'hull' },
  { id: 'pitch', label: 'Coque : cabrer (avant +)', unit: '°', min: -8, max: 8, step: 1, group: 'hull' },
  { id: 'roll', label: 'Coque : pencher (droite +)', unit: '°', min: -8, max: 8, step: 1, group: 'hull' },
  { id: 'shift', label: 'Coque : glisser (droite +)', unit: 'cm', min: -3, max: 3, step: 0.5, group: 'hull' },
  { id: 'leftLift', label: 'Chenille gauche : lever', unit: 'cm', min: 0, max: 3, step: 0.5, group: 'tracks' },
  { id: 'leftPitch', label: 'Chenille gauche : cabrer', unit: '°', min: -6, max: 12, step: 1, group: 'tracks' },
  { id: 'rightLift', label: 'Chenille droite : lever', unit: 'cm', min: 0, max: 3, step: 0.5, group: 'tracks' },
  { id: 'rightPitch', label: 'Chenille droite : cabrer', unit: '°', min: -6, max: 12, step: 1, group: 'tracks' },
  /** docs/202: from the arms held out, in the tall tank and standing; the compact tank keeps them folded. */
  { id: 'leftRaise', label: 'Bras gauche : lever (haut +)', unit: '°', min: -45, max: 180, step: 5, group: 'leftArm' },
  { id: 'leftOpen', label: 'Bras gauche : écarter', unit: '°', min: 0, max: 90, step: 5, group: 'leftArm' },
  { id: 'leftElbow', label: 'Bras gauche : plier le coude (déplier −)', unit: '°', min: -30, max: 120, step: 5, group: 'leftArm' },
  { id: 'leftReach', label: 'Bras gauche : allonger', unit: 'cm', min: 0, max: 10, step: 0.5, group: 'leftArm' },
  { id: 'leftWrist', label: 'Main gauche : tourner', unit: '°', min: -180, max: 180, step: 5, group: 'leftArm' },
  { id: 'leftHand', label: 'Main gauche : ouvrir', unit: '%', min: 0, max: 100, step: 10, group: 'leftArm' },
  { id: 'rightRaise', label: 'Bras droit : lever (haut +)', unit: '°', min: -45, max: 180, step: 5, group: 'rightArm' },
  { id: 'rightOpen', label: 'Bras droit : écarter', unit: '°', min: 0, max: 90, step: 5, group: 'rightArm' },
  { id: 'rightElbow', label: 'Bras droit : plier le coude (déplier −)', unit: '°', min: -30, max: 120, step: 5, group: 'rightArm' },
  { id: 'rightReach', label: 'Bras droit : allonger', unit: 'cm', min: 0, max: 10, step: 0.5, group: 'rightArm' },
  { id: 'rightWrist', label: 'Main droite : tourner', unit: '°', min: -180, max: 180, step: 5, group: 'rightArm' },
  { id: 'rightHand', label: 'Main droite : ouvrir', unit: '%', min: 0, max: 100, step: 10, group: 'rightArm' },
  /** The knees bend in the tall tank and standing; a foot leaves the ground standing only. */
  { id: 'knees', label: 'Genoux : plier', unit: '%', min: 0, max: 100, step: 5, group: 'legs' },
  { id: 'leftFoot', label: 'Pied gauche : lever', unit: 'cm', min: 0, max: 10, step: 0.5, group: 'legs' },
  { id: 'leftStep', label: 'Pied gauche : avancer', unit: 'cm', min: -8, max: 10, step: 0.5, group: 'legs' },
  { id: 'rightFoot', label: 'Pied droit : lever', unit: 'cm', min: 0, max: 10, step: 0.5, group: 'legs' },
  { id: 'rightStep', label: 'Pied droit : avancer', unit: 'cm', min: -8, max: 10, step: 0.5, group: 'legs' },
] as const satisfies readonly (Omit<GestureChannel, 'id'> & { id: string })[];

export type GestureChannelId = typeof gestureChannels[number]['id'];
export const gestureChannelIds = gestureChannels.map(channel => channel.id) as [GestureChannelId, ...GestureChannelId[]];

/** The channels of the arms and hands, then of the legs: a gesture that sets none of them never moves them. */
export const ARM_CHANNELS = ['leftRaise', 'leftOpen', 'leftElbow', 'leftReach', 'leftWrist', 'leftHand', 'rightRaise', 'rightOpen', 'rightElbow', 'rightReach', 'rightWrist', 'rightHand'] as const satisfies readonly GestureChannelId[];
export const LEG_CHANNELS = ['knees', 'leftFoot', 'leftStep', 'rightFoot', 'rightStep'] as const satisfies readonly GestureChannelId[];

/** Loudness of a key's sound, in per cent (schema v53). */
export const GESTURE_VOLUME = { min: 10, max: 100, step: 10 } as const;

const id = z.string().check(z.regex(/^[a-z][a-z0-9-]{0,63}$/));
const channelValue = (channel: typeof gestureChannels[number]) => z.optional(z.number().check(z.gte(channel.min), z.lte(channel.max)));
const pose = Object.fromEntries(gestureChannels.map(channel => [channel.id, channelValue(channel)])) as { [K in GestureChannelId]: z.ZodMiniOptional<z.ZodMiniNumber> };

/** One key pose: its time (s) and the channels it sets; how the pose is reached from the key before. */
export const gestureKeySchema = z.strictObject({
  t: z.number().check(z.gte(0), z.lte(GESTURE_LIMITS.duration)),
  ease: z.optional(z.enum(['smooth', 'linear', 'snap'])),
  /** A sound heard when the gesture reaches this key (schema v49): a whirr, a click, a chime. */
  sound: z.optional(z.enum(animationCues)),
  /** Its loudness in per cent (schema v53), 10 to 100 by tens; absent: full. Only with a sound. */
  volume: z.optional(z.int().check(z.gte(GESTURE_VOLUME.min), z.lte(GESTURE_VOLUME.max), z.multipleOf(GESTURE_VOLUME.step))),
  ...pose,
}).check(z.refine(key => key.volume === undefined || key.sound !== undefined, 'Un volume de clé va avec son son.'));

export const gestureSchema = z.strictObject({
  id,
  label: z.string().check(z.minLength(1), z.maxLength(40)),
  /** From the first key to the last, in increasing time; the robot blends in and out of it. */
  keys: z.array(gestureKeySchema).check(
    z.minLength(1), z.maxLength(GESTURE_LIMITS.keys),
    z.refine(keys => keys.every((key, k) => k === 0 || key.t > keys[k - 1]!.t), 'Les clés d’un geste vont dans l’ordre du temps, sans deux clés au même instant.'),
  ),
});

export type GestureKey = z.infer<typeof gestureKeySchema>;
export type RobotGesture = z.infer<typeof gestureSchema>;

/** Seconds a gesture lasts (its last key). */
export const gestureDuration = (gesture: Pick<RobotGesture, 'keys'>) => gesture.keys[gesture.keys.length - 1]?.t ?? 0;
