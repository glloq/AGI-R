// Complexe and what greg has validated in it (lots COMPLEXE-3 and 4, docs/178): the lift, the film of the
// drone, the arcade cabinets, the wear on the ground, the sealed store; the cameras, the conveyors, the
// projectors, the quadruped and the drone, the unboxing station (straitjacket). They left the map he tests on;
// this level keeps them together, on the current map, so that their tests go on playing them.
import { complexeOf } from '../../../src/content/maps/complexe';
import type { Room } from '../../../src/content/room';
import { complexeValidesPlan } from './complexe-valides-plan';
import arcade from './complexe-valides/60-mini-jeux';
import cameras from './complexe-valides/11-cameras';
import unboxing from './complexe-valides/80-sortie-de-boite';
import line from './complexe-valides/95-convoyeurs-traces';
import conveyors from './complexe-valides/95-convoyeurs';
import projectors from './complexe-valides/99-projecteurs';
import robots from './complexe-valides/99-chien-drone';
import wear from './complexe-valides/76-usure';
import film from './complexe-valides/99-camera-mobile';
import store from './complexe-valides/99-reserve';

export const complexeValidesRoom = (): Room => complexeOf(complexeValidesPlan(), 'complexe-valides', [cameras, arcade, wear, unboxing, line, conveyors, robots, projectors, film, store]);
