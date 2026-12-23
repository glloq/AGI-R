import type { Room } from './room';
import type { Step } from './reactions';
import type { LogicGraphNode } from './logic-graph';
import { aiCastIds, type AiCastId } from './ai-cast';
import { cycleClipId } from './motion-cycle';
import { speakerOf } from './dialogues';

/**
 * ORCH-3 (docs/125, greg 2026-12-20): each node of the graph of « Orchestrer » says, by a colour,
 * which atelier writes it, and offers a jump to the other ateliers it touches (an animation in
 * « Animer », a sound in « Sons », a dialogue or a message of an AI in « ZIA »). Pure: read from
 * the room, nothing stored.
 */
export type LogicTab = 'construire' | 'animer' | 'orchestrer' | 'sons' | 'zia';
export interface LogicJump {
  readonly tab: LogicTab;
  /** What the jump opens there, for its tooltip. */
  readonly title: string;
  readonly entity?: string | undefined;
  readonly clip?: string | undefined;
  readonly dialogue?: string | undefined;
}

export const logicTabWords: Readonly<Record<LogicTab, string>> = {
  construire: 'Construire', animer: 'Animer', orchestrer: 'Orchestrer', sons: 'Sons', zia: 'ZIA',
};
/** One colour per atelier, the same in the graph, its legend and the left panel. */
export const logicTabColours: Readonly<Record<LogicTab, string>> = {
  construire: '#7fb0e6', animer: '#c79af5', orchestrer: '#f0b45a', sons: '#6fd08c', zia: '#5fd3e0',
};

type LinkRoom = Pick<Room, 'entities'> & { readonly reactions?: Room['reactions']; readonly dialogues?: Room['dialogues'] };

function walk(steps: readonly Step[], visit: (step: Step) => void) {
  for (const step of steps) {
    visit(step);
    if (step.do === 'repeat') walk(step.steps, visit);
    else if (step.do === 'if') { walk(step.then, visit); if (step.else) walk(step.else, visit); }
  }
}

/** The atelier that writes the node: its colour. */
export function nodeTab(node: Pick<LogicGraphNode, 'system'>): LogicTab {
  if (node.system === 'object') return 'construire';
  if (node.system === 'animation') return 'animer';
  if (node.system === 'terminal' || node.system === 'dialogue') return 'zia';
  return 'orchestrer';
}

/** The other ateliers the node touches, one jump each, in the order of the ateliers' bar. */
export function nodeJumps(room: LinkRoom, node: Pick<LogicGraphNode, 'system' | 'entity' | 'line'>): readonly LogicJump[] {
  const found = new Map<LogicTab, LogicJump>();
  const add = (jump: LogicJump) => { if (!found.has(jump.tab)) found.set(jump.tab, jump); };
  const entity = node.entity ? room.entities.find(item => item.id === node.entity) : undefined;
  if (entity) {
    add({ tab: 'construire', title: `Régler « ${entity.label} » dans Construire`, entity: entity.id });
    const mechanism = entity.mechanism;
    const clip = mechanism && (mechanism.type === 'animation' || mechanism.type === 'animation-state' || mechanism.type === 'animation-value') ? mechanism.clip : undefined;
    if (clip) add({ tab: 'animer', title: 'Ouvrir son animation dans Animer', clip });
    // LOGIQUE-1 (docs/163): what the engine moves by itself has its steps in « Cycles ».
    else if (entity.route || mechanism?.type === 'part-source' || mechanism?.type === 'part-station' || mechanism?.type === 'part-arm') add({ tab: 'animer', title: 'Voir les étapes de son cycle dans Animer', clip: cycleClipId(entity.id) });
    if (Object.keys(entity.soundCues ?? {}).length) add({ tab: 'sons', title: `Ses sons dans Sons`, entity: entity.id });
  }
  const open = node.line?.open;
  if (open?.at === 'animation') add({ tab: 'animer', title: 'Ouvrir l’animation dans Animer', clip: open.clip });
  if (open?.at === 'dialogue') add({ tab: 'zia', title: 'Ouvrir le dialogue dans ZIA', dialogue: open.id });
  if (open?.at === 'terminal') add({ tab: 'zia', title: 'Ouvrir le terminal dans ZIA', entity: open.entity });
  if (open?.at === 'reaction' && node.line?.system === 'reaction') {
    const reaction = room.reactions?.find(item => item.id === open.id);
    if (reaction) walk(reaction.do, step => {
      if (step.do === 'animate' || step.do === 'motion') add({ tab: 'animer', title: 'Le mouvement dans Animer', entity: step.entity });
      else if (step.do === 'play' || step.do === 'wait-clip') add({ tab: 'animer', title: 'L’animation jouée, dans Animer', clip: step.clip });
      else if (step.do === 'set' || step.do === 'pulse' || step.do === 'toggle') {
        // A controller of an animation, commanded: that animation.
        const target = room.entities.find(item => item.id === step.entity)?.mechanism;
        if (target?.type === 'animation') add({ tab: 'animer', title: 'L’animation commandée, dans Animer', clip: target.clip });
      }
      else if (step.do === 'sound') add({ tab: 'sons', title: 'Le son joué, dans Sons' });
      else if (step.do === 'dialogue') add({ tab: 'zia', title: 'Le dialogue lancé, dans ZIA', dialogue: step.dialogue });
      else if (step.do === 'zia' || step.do === 'terminal' || step.do === 'zia-network') add({ tab: 'zia', title: 'Ce que disent les IA, dans ZIA' });
    });
  }
  const order: readonly LogicTab[] = ['construire', 'animer', 'orchestrer', 'zia', 'sons'];
  const own = nodeTab(node);
  return order.filter(tab => tab !== own && found.has(tab)).map(tab => found.get(tab)!);
}

/**
 * ORCH-5 (docs/125): the AIs a node makes speak or listens to, in the cast's order — who writes in
 * a reaction (« Une IA écrit »), whose mood starts it, who speaks in a dialogue. The graph shows
 * them as small marks of their colour, so the five AIs read apart at a glance.
 */
export function nodeVoices(room: LinkRoom, node: Pick<LogicGraphNode, 'system' | 'line'>): readonly AiCastId[] {
  const found = new Set<AiCastId>();
  const open = node.line?.open;
  if (open?.at === 'reaction' && node.line?.system === 'reaction') {
    const reaction = room.reactions?.find(item => item.id === open.id);
    if (reaction) {
      for (const when of reaction.when) if (when.on === 'mood-becomes') found.add(when.who ?? 'zia');
      walk(reaction.do, step => {
        if (step.do === 'zia') found.add(step.who ?? 'zia');
        else if (step.do === 'dialogue') for (const who of dialogueVoices(room, step.dialogue)) found.add(who);
      });
    }
  }
  if (open?.at === 'dialogue') for (const who of dialogueVoices(room, open.id)) found.add(who);
  // ORCH-11: « Humeur de Roux », an instant of the graph.
  const mood = (node as { readonly id?: string }).id?.match(/^event:mood:(.+)$/)?.[1];
  if (mood && (aiCastIds as readonly string[]).includes(mood)) found.add(mood as AiCastId);
  return aiCastIds.filter(id => found.has(id));
}

function dialogueVoices(room: LinkRoom, id: string): AiCastId[] {
  const dialogue = room.dialogues?.find(item => item.id === id);
  if (!dialogue) return [];
  return [...new Set(dialogue.nodes.filter(item => 'channel' in item || ['choice', 'typed', 'wait', 'mood', 'face'].includes(item.kind)).map(item => speakerOf(dialogue, item as { readonly who?: AiCastId })))];
}
