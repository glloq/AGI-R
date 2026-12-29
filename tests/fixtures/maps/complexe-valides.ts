// Complexe and what greg has validated in it (lots COMPLEXE-3 to 6, docs/178): the lift, the film of the
// drone, the arcade cabinets, the wear on the ground, the sealed store; the cameras, the conveyors, the
// projectors, the quadruped and the drone, the unboxing station (straitjacket);
// the platforms of ZIA's storey and the three other AIs (Rouge, Gris, Roux), taken out by greg;
// the flat score board, the crate and its plate, the components table, the oily floor, the music, the waving arm, the human stairs, the vacuum
// cleaner, the slime, the laser and its target, the particles. They left the map he tests on;
// this level keeps them together, on the current map, so that their tests go on playing them.
import { complexeOf } from '../../../src/content/maps/complexe';
import { GESTURE_TEST } from '../../../src/content/maps/complexe/parties/99-geste-bras';
import { CLERK_TEST } from '../../../src/content/maps/complexe/parties/99-clerk';
import { ORANGE_ARM } from '../../../src/content/maps/complexe/parties/99-bras-orange';
import { DOG_TEST } from '../../../src/content/maps/complexe/parties/99-chien';
import { CARTONS } from '../../../src/content/maps/complexe/parties/99-mains-porter';
import { DRAGGED } from '../../../src/content/maps/complexe/parties/99-mains-trainer';
import { DRILL_LINE } from '../../../src/content/maps/complexe/parties/63-table-machine';
import { DRAGGED_SWITCH, DRAGGED_TABLE } from '../../../src/content/maps/complexe/parties/99-porter-table';
import { PROGRAMME } from '../../../src/content/maps/complexe/parties/99-programme';
import { CARRIER_TEST } from '../../../src/content/maps/complexe/parties/99-robot-porteur';
import { DETOUR_TEST } from '../../../src/content/maps/complexe/parties/99-robot-detour';
import { JACK_TEST } from '../../../src/content/maps/complexe/parties/99-plateforme-verins';
import type { Room } from '../../../src/content/room';
import { complexeValidesPlan } from './complexe-valides-plan';
import arcade from './complexe-valides/60-mini-jeux';
import cameras from './complexe-valides/11-cameras';
import unboxing from './complexe-valides/80-sortie-de-boite';
import line from './complexe-valides/95-convoyeurs-traces';
import conveyors from './complexe-valides/95-convoyeurs';
import projectors from './complexe-valides/99-projecteurs';
import robots from './complexe-valides/99-chien-drone';
import platforms from './complexe-valides/41-plateformes-etage';
import cast from './complexe-valides/94-distribution';
import castLines from './complexe-valides/97-repliques-ia';
import greeting from './complexe-valides/99-ecran-salue';
import castLogic from './complexe-valides/99-orchestrer-ia';
import castWords from './complexe-valides/99-zia-toutes';
import castDialogues from './complexe-valides/99-zux-dialogues';
import flatBoard from './complexe-valides/45-tableau-plat';
import cratePlate from './complexe-valides/20-caisse-plaque';
import logicTable from './complexe-valides/61-table-composants';
import boost from './complexe-valides/70-boost';
import music from './complexe-valides/86-musique';
import wavingArm from './complexe-valides/93-bras-anime';
import crateBack from './complexe-valides/99-caisse-rangee';
import humanStairs from './complexe-valides/99-escalier-humain';
import vacuum from './complexe-valides/99-robots-mobiles';
import slime from './complexe-valides/99-slime';
import laser from './complexe-valides/99-tir-laser';
import particles from './complexe-valides/99-zz-particules';
import wear from './complexe-valides/76-usure';
import film from './complexe-valides/99-camera-mobile';
import store from './complexe-valides/99-reserve';

/**
 * Without the cartons to pile nor the suitcases to drag: this map holds twice what the played one does, under the limit of 250 objects.
 * The table to drag (PORTER-1) stays out too: it stands on the run-up of the boost. The puzzle tables (TABLES-1) as well:
 * they stand in the red room, where the crate, the arm and the components table are here; and the drill one of them starts
 * (TABLES-2), on the platforms' storey; the platform on jacks (VERINS-1) too: it lies where the drawn conveyor ends. The robot dog
 * (CHIEN-1) too: it trots where a conveyor is here; and the orange arm with its pedal (JOINTS-1). CLERK's counter
 * (CLERK-1) as well: it stands where the human stairs and the unboxing station are here.
 * The sign of the programme (VALEURS-1) too, for the limit alone; the vacuum cleaner that goes round (ROBOTS-2), the older one has its place.
 * The tall hall (PIECES-23), its garland (docs/209) and its curved belt (docs/223) too, and its carrier robot (ROBOTS-3): the lift's shaft is there.
 */
const withoutPropsToJudge = (room: Room): Room => ({ ...room,
  ...(room.reactions ? { reactions: room.reactions.filter(({ id, when: [first] }) => first?.on !== 'companion' && first?.on !== 'memory-step' && !id.startsWith('porteur-') && id !== 'bras-orange-lance') } : {}),
  ...(room.memories ? { memories: room.memories.filter(({ id }) => id !== DOG_TEST.modes) } : {}),
  ...(room.animations ? { animations: { ...room.animations, clips: room.animations.clips.filter(clip => clip.id !== ORANGE_ARM.clip && clip.id !== DETOUR_TEST.shake && clip.id !== DOG_TEST.turn && clip.id !== DOG_TEST.sulks) } } : {}),
  conveyorLines: room.conveyorLines?.filter(line => line.id !== 'convoyeur-1'),
  links: room.links.filter(link => !(DRILL_LINE as readonly string[]).includes(link.to) && link.from !== DRAGGED_SWITCH),
  entities: room.entities.filter(entity => !([DOG_TEST.dog, ORANGE_ARM.arm, ORANGE_ARM.pedal, ...CARTONS, ...DRILL_LINE, DRAGGED, DRAGGED_TABLE, ...Object.values(JACK_TEST), PROGRAMME.sign, DETOUR_TEST.vacuum, ...Object.values(CARRIER_TEST), 'panneau-hall'] as readonly string[]).includes(entity.id) && entity.parent !== DRAGGED_TABLE && !entity.id.startsWith('table-puzzle-') && !entity.id.startsWith('guirlande-') && !entity.id.startsWith('convoyeur-1-')) });

/** CLERK, its form, what R-01 does when it stamps and their wires out of the map. */
export const withoutClerk = (room: Room): Room => ({ ...room,
  ...(room.animations ? { animations: { ...room.animations, clips: room.animations.clips.filter(clip => clip.id !== CLERK_TEST.clip) } } : {}),
  ...(room.reactions ? { reactions: room.reactions.filter(reaction => reaction.id !== CLERK_TEST.reaction && reaction.id !== GESTURE_TEST.reaction) } : {}),
  links: room.links.filter(link => link.from !== CLERK_TEST.clerk && link.to !== CLERK_TEST.clerk), entities: room.entities.filter(entity => entity.id !== CLERK_TEST.clerk && entity.id !== CLERK_TEST.form) });

export const complexeValidesRoom = (): Room => withoutClerk(withoutPropsToJudge(complexeOf(complexeValidesPlan(), 'complexe-valides', [cameras, arcade, wear, unboxing, line, conveyors, robots, projectors, film, store,
  platforms, cast, castLines, greeting, castLogic, castWords, castDialogues,
  flatBoard, cratePlate, logicTable, boost, music, wavingArm, crateBack, humanStairs, vacuum, slime, laser, particles])));
