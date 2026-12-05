import manifest from './connection-campaign.json';
import { levelsRoom } from './campaign/levels-room';
import { annexeRoom, atelierRoom, coreRoom, opticsBayRoom, relayHallRoom, vaultRoom } from './campaign/rooms';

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

/**
 * Campaign of the Player: workshop, annex, then five rooms that combine mechanisms already
 * qualified in the Lab (the « Puits des niveaux » adds stairs, a mezzanine and a fall). Each room
 * is built from its 2D plan (closed: walls up to the ceiling, ceiling, lights) and opens its door
 * by reactions (ADR 0080); the engine knows no room id.
 */
export const campaignRooms: unknown[] = [
  atelierRoom(),
  ...[annexeRoom(), relayHallRoom(), opticsBayRoom(), vaultRoom(), levelsRoom(), coreRoom()].map(travellingFloppy),
];
export const campaignManifest: unknown = manifest;
