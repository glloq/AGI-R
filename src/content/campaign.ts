import annex from './connection.json';
import annexOverlay from './annex-overlay.json';
import landingOverlay from './connection-overlay.json';
import manifest from './connection-campaign.json';
import reference from './reference.json';
import core from './campaign/core.json';
import optics from './campaign/optics-bay.json';
import relay from './campaign/relay-hall.json';
import vault from './campaign/vault.json';
import { levelsRoom } from './campaign/levels-room';
import { closeRoom } from './close-room';

type Overlay = { entities: unknown[]; links: unknown[] };
const merge = <T extends Overlay>(room: T, overlay: Overlay) => ({
  ...room, entities: [...room.entities, ...overlay.entities], links: [...room.links, ...overlay.links],
});

/**
 * Prototype campaign of the Player: workshop, annex, then five rooms that combine mechanisms
 * already qualified in the Sandbox (the « Puits des niveaux » adds stairs, a mezzanine and a fall). Pure data, assembled once; the engine knows no room id.
 * Every room is closed (ceiling, walls up to it, lintels over the doors): see close-room.ts.
 */
export const campaignRooms: unknown[] = [
  merge(reference, landingOverlay), merge(annex, annexOverlay), relay, optics, vault, levelsRoom(), core,
].map(closeRoom);
export const campaignManifest: unknown = manifest;
