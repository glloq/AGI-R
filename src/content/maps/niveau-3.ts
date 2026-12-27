import { savedLevel } from '../saved-level';
import { CAPSULE_BATTERY } from '../capsule';
import { content, demoRoom } from '../demos/demo-kit';
import type { Entity, Room } from '../room';
import type { NiveauPart } from './niveau-1/commun';
import { niveau3Plan, room3Zone, ROOMS, type Room3 } from './niveau-3/commun';
import capsules from './niveau-3/30-capsules';
import hangar from './niveau-3/31-hangar';
import disjoncteurs from './niveau-3/32-disjoncteurs';
import serveurs from './niveau-3/33-serveurs';
import lumieres, { clips, openedDuct } from './niveau-3/34-lumieres';
import repos from './niveau-3/35-repos';

const PARTS: readonly NiveauPart[] = [capsules, hangar, disjoncteurs, serveurs, lumieres, repos];

/**
 * Level 3, « Relève de nuit » (docs/204, ADR 0276), from greg's map V13 of 2026-12-27: R-01, still
 * a trainee, puts a dark hangar back to work step by step, then looks at it from a duct two metres
 * up. The answer of the level is written there, in the lights; the end only says where to look.
 */
export const niveau3Room = (): Room => savedLevel(import.meta.glob('../levels/niveau-3.json', { eager: true, import: 'default' })) ?? niveau3Written();

/** As written in code, until a file takes its place (docs/200, lot 5). */
function niveau3Written(): Room {
  return openedDuct(demoRoom(niveau3Plan(), 'niveau-3-releve-de-nuit', 'Niveau 03 · Relève de nuit', {
    spawn: [0, 0, 11.8],
    lighting: {
      ambient: 0.42, ambientColor: '#c1d3e2', sun: false, ground: '#303c51', contact: true, reflections: 0.06,
      fill: { intensity: 0.26, color: '#c5d5ef', azimuth: 15, elevation: 35 },
    },
    battery: { ...CAPSULE_BATTERY, startPercent: 50 },
    settings: {
      trainee: true,
      // The camera and the boost come from level 2; CLERK's training gives the projector and the photo memory.
      capabilities: { lamp: 'start', jump: 'start', zoom: 'start', camera: 'start', boost: 'start', projector: 'disk', photoMemory: 'disk', gripper: 'off', laser: 'off' },
      capabilityStates: { projector: { hidden: true }, photoMemory: { hidden: true } },
      robotModes: { allowed: ['compact', 'tall'], start: 'tall' },
      loading: { title: 'Niveau 03 · Relève de nuit', mode: 'level', transmissions: [
        { id: 'n03-1', text: 'Équipe de nuit incomplète. Un stagiaire compte pour cinq, sauf sur la paie.' },
        { id: 'n03-2', text: 'Z INDUSTRIES rappelle que l’obscurité n’est pas une excuse. C’est une économie.' },
      ] },
    },
    entities: structure => {
      const kit = content(structure);
      for (const part of PARTS) part.entities({ ...kit, structure });
      kit.add(...(Object.keys(ROOMS) as Room3[]).map(room3Zone));
      return kit.entities as Entity[];
    },
    links: PARTS.flatMap(part => part.links ?? []),
    memories: PARTS.flatMap(part => part.memories ?? []),
    reactions: PARTS.flatMap(part => part.reactions ?? []),
    animations: { clips } as never,
    routes: PARTS.flatMap(part => part.routes ?? []) as Room['routes'],
    objectives: { order: 'sequence', steps: [
      { id: 'courant', label: 'Remettre le courant', signal: 'secteur', expected: true },
      { id: 'formation', label: 'Faire valider la formation T par CLERK', signal: 'forme', expected: true },
      { id: 'disjoncteurs', label: 'Réarmer les disjoncteurs avec H03', signal: 'puissance', expected: true },
      { id: 'serveurs', label: 'Relancer les serveurs', signal: 'reseau', expected: true },
      { id: 'sortie', label: 'Se faire ouvrir la sortie par CLERK', signal: 'niveau03-fini', expected: true },
    ] },
    stats: { show: ['time', 'distance', 'bumps', 'photos', 'battery-left', 'zia-answers'] },
  }));
}
