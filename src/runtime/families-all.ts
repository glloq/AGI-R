import { registerFamily } from './families';
import { Terminals } from './terminals';
import { PushBlocks } from './push-blocks';
import { AnimationEngine } from './animation/engine';
import { Reactions } from './reactions';
import { PartFlow } from './part-flow';
import { Companions } from './companions';
import { OwnMoves } from './own-moves';
import { JackDecks } from './jacks';
import { Detours } from './detours';
import { Couriers } from './couriers';
import { Slimes } from './slimes';
import { Gripper } from './gripper';
import * as LaserKit from './laser';
import * as PhotoKit from './photo-kit';
import * as MachineKit from './machine-kit';
import * as AiKit from './ai-kit';
import * as TalkKit from './talk-kit';
import * as TalkTypos from '../content/talk/typos';
import * as TalkZia from '../content/talk/zia';
import * as TalkNoir from '../content/talk/noir';
import * as TalkBleu from '../content/talk/bleu';
import * as TalkGris from '../content/talk/gris';
import * as TalkRoux from '../content/talk/roux';

/**
 * Every family of mechanisms, registered when this module is imported (lot OP-1): for the unit
 * tests and the benches, which build worlds synchronously. The Studio uses `families.loadAll`.
 */
registerFamily('terminals', Terminals);
registerFamily('blocks', PushBlocks);
registerFamily('animation', AnimationEngine);
registerFamily('reactions', Reactions);
registerFamily('photo', PhotoKit);
registerFamily('detours', Detours);
registerFamily('couriers', Couriers);
registerFamily('slimes', Slimes);
registerFamily('companions', Companions);
registerFamily('moves', OwnMoves);
registerFamily('jacks', JackDecks);
registerFamily('parts', PartFlow);
registerFamily('machines', MachineKit);
registerFamily('ai', AiKit);
registerFamily('talk', TalkKit);
registerFamily('talk_typos', TalkTypos);
registerFamily('talk_zia', TalkZia);
registerFamily('talk_noir', TalkNoir);
registerFamily('talk_bleu', TalkBleu);
registerFamily('talk_gris', TalkGris);
registerFamily('talk_roux', TalkRoux);
registerFamily('laser', LaserKit);
registerFamily('hands', Gripper);
