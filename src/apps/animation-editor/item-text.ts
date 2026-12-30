import { cueLabels } from '../../content/animation/words';
import { Z_PET_GESTURES } from '../../content/z-pet-gestures';
import type { AnimationEvent, RobotAction } from '../../content/animation/schema';
import { MOODS } from './robot-actions';

/** Names the timeline needs to say an item: an object of the room, an animation. */
export interface ItemNames {
  entity(id: string): string;
  clip(id: string): string;
}

/**
 * Short name of an action of R-01 or of an event of the timeline (lot ANIMER-2b, docs/127), in
 * the author's words: the timeline wrote the ids of the data (« look », « straitjacket »).
 */
export function itemText(item: { readonly do: string }, names: ItemNames): string {
  const action = item as RobotAction | AnimationEvent;
  switch (action.do) {
    case 'goto': return 'Aller';
    case 'turn': return `Cap ${action.heading}°`;
    case 'look': return 'Tête';
    case 'head': return action.direction === 'up' ? 'Tête ↑' : 'Tête ↓';
    case 'jump': return 'Saut';
    case 'lamp': return action.on ? 'Lampe allumée' : 'Lampe éteinte';
    case 'interact': return `Actionne « ${names.entity(action.entity)} »`;
    case 'grip': return 'Pince';
    case 'react': return MOODS[action.mood];
    case 'gesture': return 'Geste';
    case 'straitjacket': return action.on ? 'Camisole remise' : 'Camisole ôtée';
    case 'jacket-tug': return action.hard ? 'Camisole tirée à fond' : 'Camisole tirée';
    case 'jacket-take': return `Camisole prise par « ${names.entity(action.entity)} »`;
    case 'jacket-drop': return action.into ? `Camisole lancée dans « ${names.entity(action.into)} »` : 'Camisole lâchée';
    case 'arms': return action.out ? 'Bras sortis' : 'Bras rangés';
    case 'carried': return `Porté, cap ${action.heading}°`;
    case 'sound': return cueLabels[action.cue];
    case 'voice': return `Voix : ${Z_PET_GESTURES[action.says].label.toLowerCase()}`;
    case 'play': return `Lance « ${names.clip(action.clip)} »`;
    case 'stop': return `Arrête « ${names.clip(action.clip)} »`;
    case 'pause': return `Pause « ${names.clip(action.clip)} »`;
    case 'resume': return `Reprend « ${names.clip(action.clip)} »`;
    case 'reset': return `Remet « ${names.clip(action.clip)} »`;
    case 'wait': return `Attend « ${names.entity(action.signal)} »`;
    case 'wait-clip': return `Attend « ${names.clip(action.clip)} »`;
    default: return item.do;
  }
}
