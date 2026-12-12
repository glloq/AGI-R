/** Sound identifiers and limits stored in level data. */
export const CUES = ['click', 'door-open', 'door-close', 'unlock', 'success', 'error', 'thud', 'insert', 'lift', 'detect', 'shutter', 'lamp', 'hop', 'chime'] as const;
export type Cue = typeof CUES[number];
export const ACTION_SOUNDS = {
  'grip-ok': 'click',
  'grip-error': 'error',
  jump: 'hop',
  photo: 'shutter',
  push: 'thud',
  pickup: 'insert',
  'console-error': 'error',
  'console-disk': 'insert',
  'console-ok': 'click',
  'control-error': 'error',
  'answer-error': 'error',
  /** ZIA (greg, answer 155): a new message of hers, her network found again. */
  'zia-message': 'chime',
  'zia-network': 'detect',
} as const satisfies Record<string, Cue>;

export type ActionSound = keyof typeof ACTION_SOUNDS;

export type VariantId = `son-${string}`;
export type SoundKey = Cue | VariantId;
export type CueAssignment = SoundKey | 'silent';

export const MIN_SOUND_REACH = 0.5;
export const MAX_SOUND_REACH = 50;
