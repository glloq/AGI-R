// Complexe and what greg has validated in it (lot COMPLEXE-3, docs/178): the lift, the film of the
// drone, the arcade cabinets, the wear on the ground, the sealed store. They left the map he tests on;
// this level keeps them together, on the current map, so that their tests go on playing them.
import { complexeOf } from '../../../src/content/maps/complexe';
import type { Room } from '../../../src/content/room';
import { complexeValidesPlan } from './complexe-valides-plan';
import arcade from './complexe-valides/60-mini-jeux';
import wear from './complexe-valides/76-usure';
import film from './complexe-valides/99-camera-mobile';
import store from './complexe-valides/99-reserve';

export const complexeValidesRoom = (): Room => complexeOf(complexeValidesPlan(), 'complexe-valides', [arcade, wear, film, store]);
