import type { Entity, FloorPlan } from '../content/room';
import { inRoom } from '../content/room-rects';
import { isZiaScreenModel } from '../content/zia-screens';
import { ZIA_REACH } from './zia-screen';

type Vec3 = readonly [number, number, number];

/** Where ZIA can reach the robot (lot Z-3, docs/72): a speaker (she speaks) or a screen of hers (she shows). */
export interface ZiaSupport {
  readonly id: string;
  readonly label: string;
  readonly kind: 'speaker' | 'screen';
  readonly position: Vec3;
}

/** The supports of ZIA in a room: its speakers and the screens where she shows. */
export function ziaSupports(entities: readonly Pick<Entity, 'id' | 'label' | 'position' | 'mechanism' | 'model' | 'zia' | 'soundPurpose'>[]): ZiaSupport[] {
  return entities.flatMap((entity): ZiaSupport[] => entity.mechanism?.type === 'speaker' && entity.soundPurpose !== 'ambience' ? [{ id: entity.id, label: entity.label, kind: 'speaker' as const, position: entity.position }]
    : entity.zia && isZiaScreenModel(entity.model) ? [{ id: entity.id, label: entity.label, kind: 'screen' as const, position: entity.position }] : []);
}

/** Heights a support may stand at, from the robot's feet: from just below it to under a high ceiling (another storey never reaches it). */
const BELOW = 1;
const ABOVE = 3.2;

/**
 * The support of ZIA nearest the robot within `ZIA_REACH` (greg, answer 114: 2 to 3 m) and in
 * the same room of the plan (no plan: distance only). Undefined: ZIA cannot reach it here.
 */
export function ziaReach(supports: readonly ZiaSupport[], robot: Vec3, plan?: Pick<FloorPlan, 'rooms'>): ZiaSupport | undefined {
  const here = plan?.rooms.find(room => inRoom(room, robot[0], robot[2]));
  let best: ZiaSupport | undefined;
  let nearest = ZIA_REACH;
  for (const support of supports) {
    const [x, y, z] = support.position;
    if (y < robot[1] - BELOW || y > robot[1] + ABOVE) continue;
    const distance = Math.hypot(x - robot[0], z - robot[2]);
    if (distance > nearest) continue;
    if (plan && here && !inRoom(here, x, z)) continue;
    best = support;
    nearest = distance;
  }
  return best;
}
