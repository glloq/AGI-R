import { registerFamily } from './families';
import { Terminals } from './terminals';
import { PushBlocks } from './push-blocks';
import { AnimationEngine } from './animation/engine';
import { Reactions } from './reactions';
import { PartFlow } from './part-flow';
import { Slimes } from './slimes';
import { Gripper } from './gripper';
import * as LaserKit from './laser';
import * as PhotoKit from './photo-kit';
import * as MachineKit from './machine-kit';
import * as AiKit from './ai-kit';

/**
 * Every family of mechanisms, registered when this module is imported (lot OP-1): for the unit
 * tests and the benches, which build worlds synchronously. The Studio uses `families.loadAll`.
 */
registerFamily('terminals', Terminals);
registerFamily('blocks', PushBlocks);
registerFamily('animation', AnimationEngine);
registerFamily('reactions', Reactions);
registerFamily('photo', PhotoKit);
registerFamily('slimes', Slimes);
registerFamily('parts', PartFlow);
registerFamily('machines', MachineKit);
registerFamily('ai', AiKit);
registerFamily('laser', LaserKit);
registerFamily('hands', Gripper);
