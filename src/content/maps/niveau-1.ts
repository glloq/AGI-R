import { savedLevel } from '../saved-level';
import { CAPSULE_BATTERY } from '../capsule';
import { content, demoRoom } from '../demos/demo-kit';
import type { Entity, Room } from '../room';
import accueil from './niveau-1/01-accueil';
import stockage from './niveau-1/00-stockage';
import formes from './niveau-1/02-formes';
import mobilite from './niveau-1/03-mobilite';
import observation from './niveau-1/04-observation';
import fete from './niveau-1/05-fete';
import habillage from './niveau-1/06-habillage';
import { add, niveau1Plan, RECTS, roomZone, type NiveauPart, type Place } from './niveau-1/commun';

const PARTS: readonly NiveauPart[] = [stockage, accueil, formes, mobilite, observation, fete, habillage];
const PLACES = Object.keys(RECTS) as Place[];

/**
 * Level 1, « Recrutement Z Industries » (docs/183, ADR 0255; greg's design document, 2026-12-24):
 * R-01 wakes up in a store, is taken for a candidate by ZIA, passes three tests (the last one is
 * Rouge's question), is given a party, and leaves by the cupboard, where CLERK opens a duct. The
 * published game: the site's root plays it (public/game, written by `npm run game:package`), the
 * Lab opens it at /AGI-R/Lab/niveau-1. Only ZIA speaks, and Rouge from test 3 on (greg, 2026-12-24).
 */
export const niveau1Room = (): Room => savedLevel(import.meta.glob('../levels/niveau-1.json', { eager: true, import: 'default' })) ?? niveau1Written();

/** As written in code, until a file takes its place (docs/200, lot 5). */
function niveau1Written(): Room {
  return demoRoom(niveau1Plan(), 'niveau-1-recrutement', 'Niveau 01 · Recrutement', {
    spawn: [1.7, 0, 4.5],
    spawnHeading: -90,
    // Half full (greg, 2026-12-27): enough for a slow play of the whole level, and it still fills up in the capsule.
    battery: { ...CAPSULE_BATTERY, startPercent: 50 },
    settings: {
      // A trainee until level 3 at least (greg, 2026-12-24): the arms stay under the straitjacket, so
      // everything here is done by rolling, pushing, pressing with the head, or on the screen.
      trainee: true,
      // The jump comes with test 2 (its floppy, right behind the door); the head that rises, with the waiting room's.
      capabilities: { lamp: 'start', jump: 'disk', camera: 'off', projector: 'off', gripper: 'off', laser: 'off', boost: 'off' },
      capabilityStates: { jump: { hidden: true } },
      robotModes: { allowed: ['compact', 'tall'], start: 'compact', locked: ['tall'] },
      loading: { title: 'Niveau 01 · Recrutement', mode: 'level', transmissions: [
        { id: 'n01-1', text: 'Z INDUSTRIES recrute. Votre candidature a été déposée par quelqu’un.' },
        { id: 'n01-2', text: 'Merci de ne pas quitter votre capsule avant d’y avoir été invité par votre batterie.' },
      ] },
    },
    entities: structure => {
      const kit = content(structure);
      for (const part of PARTS) part.entities({ ...kit, structure });
      kit.add(...PLACES.map(place => roomZone(place, place === 'mobilite' ? 12.4 : 1)));
      return kit.entities as Entity[];
    },
    links: PARTS.flatMap(part => part.links ?? []),
    memories: [
      ...PARTS.flatMap(part => part.memories ?? []),
      // Seconds in each room, pauses left out: what ZIA goes by, and what greg calibrates with.
      ...PLACES.map(place => ({ id: `temps-${place}`, label: `Temps · ${place} (s)`, kind: 'counter' as const, min: 0, max: 9999, initial: 0 })),
    ],
    reactions: [
      ...PARTS.flatMap(part => part.reactions ?? []),
      { id: 'temps-pieces', label: 'Temps passé dans chaque pièce', group: 'Suivi', when: [{ on: 'every', seconds: 1 }],
        do: PLACES.map(place => ({ do: 'if' as const, if: { mode: 'all' as const, terms: [{ entity: `zone-${place}`, is: true }] }, then: [add(`temps-${place}`)] })) },
    ],
    dialogues: PARTS.flatMap(part => part.dialogues ?? []),
    animations: { clips: PARTS.flatMap(part => part.clips ?? []), cameras: PARTS.flatMap(part => part.cameras ?? []) } as never,
    routes: PARTS.flatMap(part => part.routes ?? []) as Room['routes'],
    objectives: { order: 'sequence', steps: [
      { id: 'connexion', label: 'Se présenter à ZIA', signal: 'connecte', expected: true },
      { id: 'tete', label: 'Installer la tête relevée', signal: 'tank-debout', expected: true },
      { id: 'tri', label: 'Test 1 : le tri', signal: 'tri-reussi', expected: true },
      { id: 'saut', label: 'Test 2 : la mobilité', signal: 'mobilite-passee', expected: true },
      { id: 'code', label: 'Test 3 : l’observation', signal: 'question-reussie', expected: true },
      { id: 'mot', label: 'Rejoindre le niveau 02', signal: 'niveau-valide', expected: true },
    ] },
    stats: { show: ['time', 'distance', 'jumps', 'drops', 'bumps', 'pit-falls', 'battery-left', 'rooms', 'zia-answers'] },
  });
}
