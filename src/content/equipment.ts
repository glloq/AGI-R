/**
 * Equipment of the « Tracés » rail (lots CO-7 and CO-8, docs/67): speakers and cameras already
 * in the engine, listed with how each is tied to the logic of the level (wires or reactions).
 */
import { reactionEntities, type Reaction } from './reactions';

export type EquipmentFamily = 'speaker' | 'camera';

export interface EquipmentModel { readonly value: string; readonly label: string }

export const EQUIPMENT: Readonly<Record<EquipmentFamily, {
  readonly name: string;
  readonly help: string;
  readonly types: readonly string[];
  readonly models: readonly EquipmentModel[];
  /** What the author does next in « Automatiser »: what commands a speaker, what a camera commands. */
  readonly next: 'do' | 'when';
  readonly unlinked: string;
}>> = {
  speaker: {
    name: 'Haut-parleurs',
    help: 'Une annonce, une mélodie ou un indice dit à voix haute quand on le déclenche.',
    types: ['speaker'],
    models: [
      { value: 'speaker', label: 'Haut-parleur mural' },
      { value: 'kit:pa-horn', label: 'Pavillon' },
      { value: 'kit:ceiling-speaker', label: 'Plafonnier' },
      { value: 'kit:intercom', label: 'Interphone' },
    ],
    next: 'do',
    unlinked: 'Seulement quand R-01 appuie sur E',
  },
  camera: {
    name: 'Caméras',
    help: 'Elle balaie son champ et donne un signal quand elle voit R-01.',
    types: ['security-camera'],
    models: [{ value: 'security-camera', label: 'Caméra orientable' }],
    next: 'when',
    unlinked: 'Ne commande rien encore',
  },
};

interface EquipmentRoom {
  readonly entities: readonly { readonly id: string; readonly label?: string; readonly mechanism?: { readonly type: string; readonly message?: string } | undefined }[];
  readonly links?: readonly { readonly from: string; readonly to: string }[] | undefined;
  readonly reactions?: readonly Pick<Reaction, 'when' | 'if' | 'do'>[] | undefined;
}

export interface EquipmentItem {
  readonly id: string;
  readonly label: string;
  /** A speaker's message, cut to a line. */
  readonly detail?: string;
  /** Wires into a speaker or out of a camera, and reactions that name it. */
  readonly wires: number;
  readonly reactions: number;
}

/** The equipment of a family in the room, with its ties to the logic. */
export function equipmentOf(room: EquipmentRoom | undefined, family: EquipmentFamily): EquipmentItem[] {
  if (!room) return [];
  const { types, next } = EQUIPMENT[family];
  const named = (room.reactions ?? []).map(reaction => reactionEntities(reaction));
  return room.entities.filter(entity => entity.mechanism && types.includes(entity.mechanism.type)).map(entity => {
    const message = entity.mechanism?.message?.trim();
    return {
      id: entity.id,
      label: entity.label || entity.id,
      ...(message ? { detail: message.length > 48 ? `${message.slice(0, 47)}…` : message } : {}),
      wires: (room.links ?? []).filter(link => (next === 'do' ? link.to : link.from) === entity.id).length,
      reactions: named.filter(set => set.has(entity.id)).length,
    };
  });
}

/** One line on how an item is tied, or the warning of its family. */
export function equipmentTie(item: EquipmentItem, family: EquipmentFamily): string {
  const parts = [
    item.wires ? `${item.wires} fil${item.wires > 1 ? 's' : ''}` : '',
    item.reactions ? `${item.reactions} réaction${item.reactions > 1 ? 's' : ''}` : '',
  ].filter(Boolean);
  return parts.length ? `Relié : ${parts.join(', ')}` : EQUIPMENT[family].unlinked;
}
