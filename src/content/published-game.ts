import type { CampaignManifest } from './campaign-manifest';
import { niveau1Room } from './maps/niveau-1';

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
