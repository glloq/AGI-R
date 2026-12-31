import type { Terminals } from './terminals';
import type { PushBlocks } from './push-blocks';
import type { AnimationEngine } from './animation/engine';
import type { Reactions } from './reactions';
import type * as PhotoKit from './photo-kit';
import type * as MachineKit from './machine-kit';
import type * as AiKit from './ai-kit';
import type * as TalkKit from './talk-kit';
import type { TalkVoice } from '../content/talk/base';
import type * as Typos from '../content/talk/typos';
import type { Detours } from './detours';
import type { Couriers } from './couriers';
import type { Slimes } from './slimes';
import type { Companions } from './companions';
import type { OwnMoves } from './own-moves';
import type { JackDecks } from './jacks';
import type { PartFlow } from './part-flow';
import type { Gripper } from './gripper';
import { PART_MECHANISM } from '../content/parts';
import type * as LaserKit from './laser';
import { OPTICAL_TYPES } from './optics/has-optics';
import { Systems, type LevelText } from '../core/systems';

/**
 * Families of mechanisms loaded on demand (ADR 0101 DP4, lot OP-1, docs/61, docs/153): the systems
 * of a level that are logic; those that draw are in `rendering/visuals.ts`. The world asks the
 * registry for the code of a family instead of importing it: a game whose visit does not use a
 * family never downloads it. The Studio and the Lab load every family when they start; the game
 * loads those of its visit before the first room (`apps/system-loading.ts`).
 * A world that needs a family not loaded refuses to start (DP12): it never runs without a mechanism.
 *
 * Adding one: its code in this interface, its row in the table, and `families-all.ts` for the tests.
 */
interface AiTalk { readonly talk: TalkVoice }
export interface MechanismFamilies {
  /** Programmable terminals (docs/47): their engine, about 10 kB gz. */
  readonly terminals: typeof Terminals;
  /** Pushed blocks and weight plates (ADR 0086, 0132, 0151): their dynamics and pivots, about 6 kB gz. */
  readonly blocks: typeof PushBlocks;
  /** Clips, cameras and the moves of R-01 played by reactions (docs/46): their engine, about 8 kB gz (lot OP-6). */
  readonly animation: typeof AnimationEngine;
  /** The runner of the reactions and memories (docs/45), about 5 kB gz (lot OPTIM-7). */
  readonly reactions: typeof Reactions;
  /** Photo and optics (lots OPTIM-2d and OPTIM-5, docs/119): beams, mirrors, R-01's projector, photo projections, about 7 kB gz. */
  readonly photo: typeof PhotoKit;
  /** Slimes that go after R-01 (docs/147). */
  readonly slimes: typeof Slimes;
  readonly detours: typeof Detours;
  /** Mobile robots that follow R-01 or carry a crate (docs/229), about 3 kB gz. */
  readonly couriers: typeof Couriers;
  /** Quadrupeds that mind R-01 (docs/201), under 1 kB gz. */
  readonly companions: typeof Companions;
  /** The versions an author made of the movements of its characters (docs/238), under 1 kB gz. */
  readonly moves: typeof OwnMoves;
  /** Platforms on jacks (docs/195), about 1.5 kB gz. */
  readonly jacks: typeof JackDecks;
  /** Pieces of the production lines (docs/161). */
  readonly parts: typeof PartFlow;
  /** Lifts, conveyor belts, surveillance cameras, printers and counters (lot OPTIM-5): small, so together. */
  readonly machines: typeof MachineKit;
  /** What the AIs say (docs/72, 98; lots OPTIM-4 and OPTIM-5): messages, dialogues, keywords, ready-made lines. */
  readonly ai: typeof AiKit;
  /** The player's own words on the phone (docs/192): the families of words, keywords and typed questions, about 3 kB gz. */
  readonly talk: typeof TalkKit;
  /** What each AI answers from her base of conversation (docs/192), about 3 kB gz each. */
  readonly talk_typos: typeof Typos;
  readonly talk_zia: AiTalk;
  readonly talk_noir: AiTalk;
  readonly talk_bleu: AiTalk;
  readonly talk_gris: AiTalk;
  readonly talk_roux: AiTalk;
  /** Laser shots (docs/165): R-01's own, and those of the objects that fire. */
  readonly laser: typeof LaserKit;
  /** R-01's hands (lot MAINS-1): what it holds, with which hand, and where the things it put down are. */
  readonly hands: typeof Gripper;
}
export type FamilyId = keyof MechanismFamilies;

const PHOTO_MECHANISMS = new RegExp(`"type":"(${[...OPTICAL_TYPES, 'photo-projector', 'photo-matrix', 'photo-reader', 'light-sensor'].join('|')})"|"kind":"photo"`);

const listed = (value: unknown) => Array.isArray(value) && value.length > 0;
const part = (value: unknown, key: string) => (value && typeof value === 'object' ? (value as Record<string, unknown>)[key] : undefined);

/** Whether R-01 may use its camera or its projector in this level (a capability the level says nothing of is there). */
export function robotTakesPhotos(level: Readonly<Record<string, unknown>>) {
  const sources = part(level.settings, 'capabilities');
  return part(sources, 'camera') !== 'off' || part(sources, 'projector') !== 'off';
}

/** Whether a level or a campaign gives R-01 its laser, from the start or by a floppy (a document not trusted yet). */
export function givesLaser(capabilities: unknown) {
  const source = capabilities && typeof capabilities === 'object' ? (capabilities as { laser?: unknown }).laser : undefined;
  return source === 'start' || source === 'disk';
}

/** Whether a level lets `who` answer from her base of conversation. */
const talks = (level: Readonly<Record<string, unknown>>, who: string) => part(part(level.ziaKeywords, 'talk'), who) !== undefined;

/** Whether a level needs the animation engine. Reactions: their moves of R-01 are clips of it. A moving platform (v93, lot P-2) or a trap (v97, lot P-3) too. */
export const playsAnimations = ({ level, text }: LevelText) => listed(part(level.animations, 'clips')) || listed(part(level.animations, 'cameras')) || listed(level.reactions) || /"(route|trap|spin|courier)":/.test(text);

export const families = new Systems<MechanismFamilies>({
  terminals: {
    label: 'terminaux programmables',
    load: () => import('./terminals').then(module => module.Terminals),
    needs: ({ level }) => listed(level.terminals),
  },
  blocks: {
    label: 'caisses à pousser et plaques de poids',
    load: () => import('./push-blocks').then(module => module.PushBlocks),
    needs: ({ text }) => /"(push-block|weight-plate)"/.test(text),
  },
  animation: {
    label: 'animations et réactions',
    load: () => import('./animation/engine').then(module => module.AnimationEngine),
    needs: playsAnimations,
  },
  reactions: {
    label: 'réactions et mémoires',
    load: () => import('./reactions').then(module => module.Reactions),
    needs: ({ level }) => listed(level.reactions) || listed(level.memories),
  },
  photo: {
    label: 'photo et optique',
    load: () => import('./photo-kit'),
    needs: ({ level, text }) => PHOTO_MECHANISMS.test(text) || robotTakesPhotos(level),
  },
  slimes: {
    label: 'slimes',
    load: () => import('./slimes').then(module => module.Slimes),
    needs: ({ text }) => /"slime":/.test(text),
  },
  detours: {
    label: 'robots qui contournent un obstacle',
    load: () => import('./detours').then(module => module.Detours),
    needs: ({ text }) => /"around":/.test(text),
  },
  couriers: {
    label: 'robots qui suivent R-01 ou portent une caisse',
    load: () => import('./couriers').then(module => module.Couriers),
    needs: ({ text }) => /"courier":\{/.test(text),
  },
  companions: {
    label: 'robots quadrupèdes qui réagissent à R-01',
    load: () => import('./companions').then(module => module.Companions),
    needs: ({ text }) => /"companion":/.test(text),
  },
  moves: {
    label: 'mouvements propres aux personnages',
    load: () => import('./own-moves').then(module => module.OwnMoves),
    needs: ({ text }) => /"(moves|variants)":\{|"plays":\[/.test(text),
  },
  jacks: {
    label: 'plateformes à vérins',
    load: () => import('./jacks').then(module => module.JackDecks),
    needs: ({ text }) => /"jacks":/.test(text),
  },
  laser: {
    label: 'tir laser',
    load: () => import('./laser'),
    // R-01's laser, or the cannons of a slime (SLIME-4).
    needs: ({ level, text }) => givesLaser(part(level.settings, 'capabilities')) || /"laser":"(stun|deadly)"/.test(text),
  },
  parts: {
    label: 'chaîne de production',
    load: () => import('./part-flow').then(module => module.PartFlow),
    needs: ({ text }) => PART_MECHANISM.test(text),
  },
  machines: {
    label: 'ascenseurs, tapis roulants, caméras, imprimantes, guichets et Z-PET',
    load: () => import('./machine-kit'),
    needs: ({ text }) => /"type":"(elevator|conveyor|security-camera|printer|clerk|z-pet)"/.test(text),
  },
  ai: {
    label: 'messages et dialogues des IA',
    load: () => import('./ai-kit'),
    // An AI that writes or answers (a reaction, a dialogue, a terminal's node), or its settings.
    needs: ({ level, text }) => listed(level.dialogues) || /"(do|type)":"(zia|zia-network|dialogue)"|"zia(Keywords|Replies|Network)":/.test(text),
  },
  talk: {
    label: 'mots écrits par le joueur',
    load: () => import('./talk-kit'),
    needs: ({ text }) => /"ziaKeywords":|"kind":"typed"/.test(text),
  },
  talk_typos: {
    label: 'fautes de frappe du joueur',
    load: () => import('../content/talk/typos'),
    needs: ({ level }) => Object.keys((part(level.ziaKeywords, 'talk') ?? {}) as object).length > 0,
  },
  talk_zia: {
    label: 'conversation de ZIA',
    load: () => import('../content/talk/zia'),
    needs: ({ level }) => talks(level, 'zia'),
  },
  talk_noir: {
    label: 'conversation de Rouge',
    load: () => import('../content/talk/noir'),
    needs: ({ level }) => talks(level, 'noir'),
  },
  talk_bleu: {
    label: 'conversation de Bleu',
    load: () => import('../content/talk/bleu'),
    needs: ({ level }) => talks(level, 'bleu'),
  },
  talk_gris: {
    label: 'conversation de Gris',
    load: () => import('../content/talk/gris'),
    needs: ({ level }) => talks(level, 'gris'),
  },
  talk_roux: {
    label: 'conversation de Roux',
    load: () => import('../content/talk/roux'),
    needs: ({ level }) => talks(level, 'roux'),
  },
  hands: {
    label: 'mains de R-01',
    load: () => import('./gripper').then(module => module.Gripper),
    // A thing to take or to drag, in the room or carried by a belt: without any, there is nothing to hold.
    needs: ({ text }) => /"grippable":true|"how":"drag"/.test(text),
  },
});

/** Registers a family already in hand (tests, a module imported statically). */
export const registerFamily = <K extends FamilyId>(id: K, code: MechanismFamilies[K]) => families.register(id, code);

/** The code of a family, or an error that names it (DP12: never a room without its mechanism). */
export const family = <K extends FamilyId>(id: K) => families.get(id);

export const familyLoaded = (id: FamilyId) => families.loaded(id) !== undefined;

/** The families a room document needs (read before validation: the document is not trusted yet). */
export const familiesOf = (room: unknown) => families.usedBy(room);
