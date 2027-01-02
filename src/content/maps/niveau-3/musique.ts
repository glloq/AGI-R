import { piece } from '../../demos/demo-kit';
import type { Music } from '../../music';
import type { Entity, Room } from '../../room';
import { QUART_DE_NUIT } from '../complexe/quart-de-nuit';
import { MUSIC_GAIN } from '../niveau-1/commun';

/** The objectives achieved at which each track comes in: the power (1), CLERK's duct (2), the ventilation (3), the servers (4). */
const ENTERS: Readonly<Record<string, number>> = { Clavinet: 1, Percussions: 2, Basse: 3, 'Cuivre feutré': 4 };
/**
 * « Quart de nuit » (greg, 2027-01-01): silence in the dark, then one more
 * part at each step, with the lights of the racks.
 */
export const NIGHT: Music = { ...QUART_DE_NUIT, tracks: QUART_DE_NUIT.tracks.map(({ name, instrument, gain, notes }) => ({ name, instrument, gain, from: ENTERS[name!]!, notes })) };

/** A speaker where R-01 works, all fed by the power: the nearest is heard, and they play together. Place, and reach (m). */
const SPEAKERS = [
  ['hangar', 'du hangar', [0, 3.5, -7.85], 28, 0], ['transfo', 'du transformateur', [3.85, 2.7, -10.2], 16, 3],
  ['guichet', 'du guichet', [-6.8, 2.4, -12.3], 12, 0], ['aeration', 'de l’aération', [-15.85, 3.3, -2.6], 18, 1], ['serveurs', 'des serveurs', [-15.85, 3.1, 4.6], 18, 1],
] as const;
export const nightSpeakers = (structure: Room): Entity[] => SPEAKERS.map(([id, where, position, soundReach, turns]) => piece(structure, 'speaker', `musique-${id}`, `Haut-parleur ${where}`, [position[0], position[2]],
  { position: [...position], soundReach, soundGain: MUSIC_GAIN, mechanism: { type: 'speaker', message: '♪ (quart de nuit) ♪', tones: '', seconds: 4, music: NIGHT } }, turns));
export const nightLinks = SPEAKERS.map(([id]) => ({ from: 'secteur', to: `musique-${id}`, input: 'in' as const }));
