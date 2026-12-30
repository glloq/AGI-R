import { mobileRobot } from './mobile-robots';
import { puppetOf } from './puppets';
import type { Entity } from './room';

/*
 * What a character looks at and does when nothing happens to it (docs/238 § 4): `entity.life`, and what
 * one of its modes has of its own. Each kind of character has what its body can show.
 */
export type Life = NonNullable<Entity['life']>;

export interface LifeAbilities {
  /** Its look: whom it follows, how fast, how far aside. */
  readonly watch: boolean; readonly turn: boolean; readonly reach?: number;
  readonly breath: boolean; readonly blink: boolean;
  /** It blinks and makes remarks without being asked. */
  readonly already?: string;
}
/** What its body can do of it. */
export function lifeAbilities(entity: Entity): LifeAbilities {
  if (entity.slime) return { watch: true, turn: true, reach: 45, breath: true, blink: true };
  const puppet = puppetOf(entity)?.id;
  if (puppet === 'companion') return { watch: true, turn: true, reach: 80, breath: true, blink: false };
  if (puppet === 'clerk') return { watch: true, turn: false, breath: false, blink: false, already: 'Il travaille sans qu’on le lui demande, et jette un œil à qui passe.' };
  if (puppet === 'z-pet') return { watch: true, turn: false, reach: 40, breath: false, blink: false, already: 'Il cligne des yeux, bavarde et s’endort sans qu’on le lui demande.' };
  return { watch: false, turn: false, breath: false, blink: false };
}
export const lives = (entity: Entity) => entity.slime !== undefined || puppetOf(entity) !== undefined || mobileRobot(entity);
