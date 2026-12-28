import { savedLevel } from '../saved-level';
import { CAPSULE_BATTERY } from '../capsule';
import { content, demoRoom } from '../demos/demo-kit';
import type { Entity, Room } from '../room';
import { withSolidBodies } from '../tube-solid';
import { withWallGates } from '../wall-gates';
import type { NiveauPart } from './niveau-1/commun';
import { niveau2Plan, room2Zone, ROOMS, type Room2 } from './niveau-2/commun';
import sas from './niveau-2/20-sas';
import optique from './niveau-2/21-optique';
import memoire from './niveau-2/22-memoire';
import sport from './niveau-2/23-sport';
import bilan from './niveau-2/24-bilan';
import simone, { SIMONE_SOUNDS } from './niveau-2/26-simone';
import habillage from './niveau-2/25-habillage';

const PARTS: readonly NiveauPart[] = [sas, optique, memoire, sport, bilan, habillage, simone];

/**
 * Level 2, « Qualification sensorielle et sportive » (docs/198, ADR 0270; greg's design document,
 * 2026-12-26): a first playable version, its volumes, its doors and its logic. R-01, still a
 * trainee, has its sight, its memory and its speed checked, gets its camera and its boost, and
 * reads its results. Its own map at /AGI-R/Lab/niveau-2: nothing leads to it until greg has played it.
 */
export const niveau2Room = (): Room => savedLevel(import.meta.glob('../levels/niveau-2.json', { eager: true, import: 'default' })) ?? niveau2Written();

/** As written in code, until a file takes its place (docs/200, lot 5). */
function niveau2Written(): Room {
  // The boxes of the solid barriers and low walls, and the gates of their openings, are computed like the Studio does.
  return withWallGates(withSolidBodies(demoRoom(niveau2Plan(), 'niveau-2-qualification', 'Niveau 02 · Qualification', {
    spawn: [1.7, 0, 2.9],
    spawnHeading: -90,
    battery: { ...CAPSULE_BATTERY, startPercent: 50 },
    settings: {
      trainee: true,
      soundLibrary: SIMONE_SOUNDS,
      // The zoom comes from level 1 on; the camera is given in test 05, the boost in test 06.
      capabilities: { lamp: 'start', jump: 'start', zoom: 'start', camera: 'disk', boost: 'disk', projector: 'off', photoMemory: 'off', gripper: 'off', laser: 'off' },
      capabilityStates: { camera: { hidden: true }, boost: { hidden: true } },
      robotModes: { allowed: ['compact', 'tall'], start: 'tall' },
      loading: { title: 'Niveau 02 · Qualification', mode: 'level', transmissions: [
        { id: 'n02-1', text: 'Visite d’aptitude du stagiaire R-01. Présence obligatoire, participation déduite.' },
        { id: 'n02-2', text: 'Z INDUSTRIES mesure vos sens. Merci de ne pas les utiliser avant le signal.' },
      ] },
    },
    entities: structure => {
      const kit = content(structure);
      for (const part of PARTS) part.entities({ ...kit, structure });
      kit.add(...(Object.keys(ROOMS) as Room2[]).map(room2Zone));
      return kit.entities as Entity[];
    },
    links: PARTS.flatMap(part => part.links ?? []),
    memories: PARTS.flatMap(part => part.memories ?? []),
    objectGroups: PARTS.flatMap(part => part.objectGroups ?? []),
    reactions: PARTS.flatMap(part => part.reactions ?? []),
    dialogues: PARTS.flatMap(part => part.dialogues ?? []),
    animations: { cameras: PARTS.flatMap(part => part.cameras ?? []) },
    routes: PARTS.flatMap(part => part.routes ?? []) as Room['routes'],
    objectives: { order: 'sequence', steps: [
      { id: 'accueil', label: 'Se présenter', signal: 'accueilli', expected: true },
      { id: 'test-04', label: 'Test 04 : acuité visuelle', signal: 'test04-pass', expected: true },
      { id: 'test-05', label: 'Test 05 : mémoire', signal: 'test05-pass', expected: true },
      { id: 'test-06', label: 'Test 06 : sport', signal: 'test06-pass', expected: true },
      { id: 'bilan', label: 'Lire ses résultats', signal: 'level02-complete', expected: true },
    ] },
    stats: { show: ['time', 'distance', 'bumps', 'photos', 'battery-left', 'zia-answers'] },
  })));
}
