import { mountPlayer } from './player';
import { authorSources } from './author-sources';
import { campaignManifest, campaignRooms } from '../content/campaign';

/**
 * The Lab's « Player » route (`#/play`): the campaign as the game plays it, plus what the author
 * activated in this browser (kit pack, imported models). The game itself is `src/game.ts`.
 */
export function mount(host: HTMLElement) {
  return mountPlayer(host, { rooms: campaignRooms, manifest: campaignManifest }, authorSources);
}
