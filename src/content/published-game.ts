import type { CampaignManifest } from './campaign-manifest';
import { niveau1Room } from './maps/niveau-1';
import { niveau2Room } from './maps/niveau-2';
import { niveau3Room } from './maps/niveau-3';

/**
 * The game the site publishes at its root (public/game, written by `npm run game:package`): the
 * level 01 « Recrutement » alone for now (greg, 2026-12-25; the empty room N1 before it, kept in
 * tests/fixtures/jeu-n1/). The former campaign « Complexe R-01 » (src/content/campaign.ts)
 * stays the Lab's Player and the engine's test campaign; its package is tests/fixtures/campagne-r01/.
 */
export const publishedRooms = (): unknown[] => [niveau1Room()];

export const publishedManifest: CampaignManifest = {
  id: 'agi-r-niveau-1',
  title: 'AGI-R',
  entry: 'niveau-1-recrutement',
  migratesFrom: [],
  routes: [],
};

/** The level 02 « Qualification », played alone at niveau-2/ (`src/loading/game-addresses.ts`), its package in public/niveau-2/game. */
export const niveau2Rooms = (): unknown[] => [niveau2Room()];

export const niveau2Manifest: CampaignManifest = {
  id: 'agi-r-niveau-2',
  title: 'AGI-R',
  entry: 'niveau-2-qualification',
  migratesFrom: [],
  routes: [],
};

/** The level 03 « Relève de nuit », played alone at niveau-3/, its package in public/niveau-3/game. */
export const niveau3Rooms = (): unknown[] => [niveau3Room()];

export const niveau3Manifest: CampaignManifest = {
  id: 'agi-r-niveau-3',
  title: 'AGI-R',
  entry: 'niveau-3-releve-de-nuit',
  migratesFrom: [],
  routes: [],
};
