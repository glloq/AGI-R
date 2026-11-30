import annex from './connection.json';
import annexOverlay from './annex-overlay.json';
import landingOverlay from './connection-overlay.json';
import manifest from './connection-campaign.json';
import reference from './reference.json';
import core from './campaign/core.json';
import optics from './campaign/optics-bay.json';
import relay from './campaign/relay-hall.json';
import vault from './campaign/vault.json';

type Overlay = { entities: unknown[]; links: unknown[] };
const merge = <T extends Overlay>(room: T, overlay: Overlay) => ({
  ...room, entities: [...room.entities, ...overlay.entities], links: [...room.links, ...overlay.links],
});

/**
 * Prototype campaign of the Player: workshop, annex, then four rooms that combine mechanisms
 * already qualified in the Sandbox. Pure data, assembled once; the engine knows no room id.
 */
export const campaignRooms: unknown[] = [
  merge(reference, landingOverlay), merge(annex, annexOverlay), relay, optics, vault, core,
];
export const campaignManifest: unknown = manifest;
