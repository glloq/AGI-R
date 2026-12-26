import type { CampaignManifest } from './campaign-manifest';
import { n1Room } from './maps/une-piece';

/**
 * The game the site publishes at its root (public/game, written by `npm run game:package`): the
 * level N1 alone for now (greg, 2026-12-14). The former campaign « Complexe R-01 » (src/content/campaign.ts)
 * stays the Lab's Player and the engine's test campaign; its package is tests/fixtures/campagne-r01/.
 */
export const publishedRooms = (): unknown[] => [n1Room()];

export const publishedManifest: CampaignManifest = {
  id: 'agi-r-n1',
  title: 'AGI-R',
  entry: 'niveau-n1',
  migratesFrom: [],
  routes: [],
};
