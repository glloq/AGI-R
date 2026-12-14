import type { SoundLicense } from '../../../content/sound-files';

/**
 * Free sound sources whose licence was checked (chantier audio v2, A4), Lab only. Nothing is
 * downloaded from here: the author fetches a file, imports it, and the dialog fills its origin and
 * licence from the source chosen. A source joins this list only with its licence page checked; a
 * file of a site where each sound has its own licence (Freesound) is checked one by one.
 */
export interface FreeSource {
  readonly id: string;
  readonly label: string;
  readonly author: string;
  readonly url: string;
  readonly license: SoundLicense;
  /** The page that states the licence, and the day it was read. */
  readonly proof: string;
  readonly checked: string;
}

export const FREE_SOURCES: readonly FreeSource[] = [
  { id: 'kenney-sci-fi', label: 'Kenney · Sci-fi Sounds', author: 'Kenney (kenney.nl)', url: 'https://www.kenney.nl/assets/sci-fi-sounds',
    license: 'cc0', proof: 'https://www.kenney.nl/assets/sci-fi-sounds (licence : CC0 1.0 Universal)', checked: '2026-12-13' },
  { id: 'kenney-digital', label: 'Kenney · Digital Audio', author: 'Kenney (kenney.nl)', url: 'https://kenney.nl/assets/digital-audio',
    license: 'cc0', proof: 'https://kenney.nl/assets/digital-audio (licence : Creative Commons CC0)', checked: '2026-12-13' },
];

/** Freesound: one licence per sound. Never presumed free: the author states it after reading the sound's page. */
export const FREESOUND_NOTE = 'Freesound : chaque son a sa propre licence (CC0, CC BY…). Lire la page du son, puis choisir sa licence et coller l’adresse de la page comme preuve.';

export const LICENSE_LABELS: Readonly<Record<SoundLicense, string>> = {
  cc0: 'CC0 (domaine public)', 'cc-by-4.0': 'CC BY 4.0 (créditer l’auteur)', 'cc-by-sa-4.0': 'CC BY-SA 4.0 (créditer, même licence)',
  own: 'Création personnelle', unknown: 'Droits non vérifiés',
};
