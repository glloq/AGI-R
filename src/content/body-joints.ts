import { MOBILE_ROBOTS } from './mobile-robots';

/**
 * How an animation moves the body of a mobile robot, over the way it goes by itself (docs/238 § 10): the
 * quadruped has its own joints. Read by what draws them and by the ateliers.
 */
export const BODY_TRAVELS = { 'corps-monte': [0, 0.5], 'corps-cabre': [-40, 40], 'corps-penche': [-40, 40], 'corps-tourne': [-360, 360] } as const satisfies Record<string, readonly [from: number, to: number]>;
export type BodyJoint = keyof typeof BODY_TRAVELS;
export const isBodyJoint = (id: string): id is BodyJoint => Object.hasOwn(BODY_TRAVELS, id);
export const hasBodyJoints = (model: string | undefined) => model !== undefined && model !== 'quadruped' && Object.hasOwn(MOBILE_ROBOTS, model);
