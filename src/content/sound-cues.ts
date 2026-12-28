/** Sound identifiers and limits stored in level data. */
export const CUES = ['click', 'door-open', 'door-close', 'unlock', 'success', 'error', 'thud', 'insert', 'lift', 'detect', 'shutter', 'lamp', 'hop', 'chime', 'laser'] as const;
export type Cue = typeof CUES[number];
export const ACTION_SOUNDS = {
  'grip-ok': 'click',
  'grip-error': 'error',
  jump: 'hop',
  photo: 'shutter',
  /** A laser shot of R-01 (docs/165). */
  laser: 'laser',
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
  /**
   * R-01's own shocks (greg, 2026-12-17: they must show in Sons): by default the knock of what it
   * met, with a cartoon gag of its tin body for a real fall or a fierce shock only
   * (audio/impacts.ts, greg 2026-12-28); a sound of the level replaces the
   * knock, « Aucun son » silences them.
   */
  bump: 'thud',
  landing: 'thud',
  /**
   * R-01's start (lot ROBOT-2, note 47): the start capsule opens, R-01 unfolds into its mode in
   * it, the camera hands the controls over. Shown in Sons like the other sounds of the robot.
   */
  'capsule-open': 'lift',
  'robot-unfold': 'insert',
  'robot-ready': 'chime',
} as const satisfies Record<string, Cue>;

/** SLIME-2: what a slime sounds like, where it is; `soundCues` of the slime replaces each one. */
export const SLIME_SOUNDS = { sees: 'detect', touches: 'thud', home: 'insert', jumps: 'hop', aims: 'unlock', fires: 'laser' } as const satisfies Record<string, Cue>;

/** CLERK-1 (docs/197): the sounds of a counter besides that of its output; `soundCues` of the counter replaces each one. */
export const CLERK_SOUNDS = { arrives: 'click', stamps: 'thud', denied: 'error' } as const satisfies Record<string, Cue>;

/**
 * Z-PET-1 (docs/199): the two sounds of a Z-PET, its voice and its little motors, made for each
 * gesture by `audio/z-pet-voice.ts`. The cues only name them: a sound put in their place in
 * `soundCues` plays instead, « Aucun son » silences them.
 */
export const Z_PET_SOUNDS = { voice: 'chime', motors: 'lift' } as const satisfies Record<string, Cue>;

export type ActionSound = keyof typeof ACTION_SOUNDS;

export type VariantId = `son-${string}`;
export type SoundKey = Cue | VariantId;
export type CueAssignment = SoundKey | 'silent';

/** Layers of one recipe (4 before SO-V5): each is one voice of the 32 when it plays. */
export const MAX_SOUND_LAYERS = 6;
/** Most random swing of a recipe at each play (SO-V5): semitones of pitch, decibels of loudness. */
export const MAX_SOUND_VARY = { pitch: 12, gain: 12 } as const;

export const MIN_SOUND_REACH = 0.5;
export const MAX_SOUND_REACH = 50;
