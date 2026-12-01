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
/**
 * The photo floppy starts in the workshop and travels with the robot: every other room declares
 * it away (`home: false`), so it stays in the robot's hands there, readable and recordable.
 */
const travellingFloppy = <T extends { spawn: unknown; entities: unknown[] }>(room: T) => {
  const [x, , z] = room.spawn as [number, number, number];
  return { ...room, entities: [...room.entities, {
    id: 'photo-floppy', label: 'Disquette photo', position: [x, 0.01, z], size: [0.12, 0.02, 0.12], color: '#d83a3a', solid: false,
    mechanism: { type: 'item', carry: { key: 'photo-floppy', home: false }, disk: { kind: 'photo', label: 'PHOTO' } },
  }] };
};

export const campaignRooms: unknown[] = [
  merge(reference, landingOverlay),
  ...[merge(annex, annexOverlay), relay, optics, vault, levelsRoom(), core].map(room => travellingFloppy(room as typeof room & { spawn: unknown })),
].map(closeRoom);
export const campaignManifest: unknown = manifest;
