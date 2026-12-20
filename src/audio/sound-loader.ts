import type { SoundPlayer } from './sound-player';

/**
 * The sound player on demand (lot OPTIM-2, docs/119): the synthesis of cues, loops, motors and
 * speech (about 12 kB gz) is not needed for the first image of a room. The game asks for it as it
 * starts, in parallel with the level; a session made before it arrives plays nothing until then
 * (`SILENT_SOUNDS`), then hands over to the real player. Nothing changes once it is there.
 */
let loaded: typeof SoundPlayer | undefined;
let pending: Promise<typeof SoundPlayer> | undefined;

/** Starts (once) the download of the sound player; resolves with its class. */
export function loadSoundPlayer(): Promise<typeof SoundPlayer> {
  return pending ??= import('./sound-player').then(module => (loaded = module.SoundPlayer));
}

/** The sound player's class if it has already arrived. */
export const loadedSoundPlayer = () => loaded;

/** What a session asks of its sound player. */
export type SessionSounds = Pick<SoundPlayer,
  'play' | 'tune' | 'speech' | 'roll' | 'motors' | 'servos' | 'loops' | 'robotMechanic' | 'prepareRobotMechanics' | 'prepare' | 'dispose'
  | 'servoPitches' | 'motorGains' | 'loopGains' | 'robotMechanicsReady' | 'rollingKind' | 'rollingSound' | 'played' | 'lastCue' | 'lastVolume' | 'spoken'>;

/** A sound player that plays nothing: the few frames before the real one arrives. */
export function silentSounds(): SessionSounds {
  return {
    play: () => false,
    tune: () => false,
    speech: () => false,
    roll: () => {},
    motors: () => {},
    servos: () => {},
    loops: () => {},
    robotMechanic: () => false,
    prepareRobotMechanics: () => {},
    prepare: () => Promise.resolve(0),
    dispose: () => {},
    servoPitches: [0, 0],
    motorGains: [0, 0],
    loopGains: {},
    robotMechanicsReady: false,
    rollingKind: undefined,
    rollingSound: undefined,
    played: 0,
    lastCue: undefined,
    lastVolume: 1,
    spoken: 0,
  };
}
