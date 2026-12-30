import { clipReferences, clipUsers } from './animation/edit';
import { clipStarters } from './animation/clip-starters';
import { builtMoves } from './built-moves';
import { modePlay, modesOf } from './character-modes';
import { movesIn } from './own-moves';
import type { Room } from './room';

/** « Utilisé dans » (docs/238 § 8): every place of the level that plays an animation, and where it is changed. */
export interface ClipUse {
  readonly text: string;
  readonly at: 'reaction' | 'mood' | 'move' | 'life' | 'route' | 'clip' | 'object' | 'terminal';
  /** The reaction, the mood, the movement, the animation or the object it opens. */
  readonly id: string;
  /** The character it is about, when there is one. */
  readonly entity?: string;
}
export function clipUses(room: Room, clip: string): ClipUse[] {
  const uses: ClipUse[] = [], moods = new Set<string>();
  for (const entity of room.entities) {
    const { id, route, life, variants, modeTraits, label } = entity, name = label.split(' (')[0]!, modes = modesOf(room, entity);
    for (const mode of modes?.names ?? []) {
      const { enter, stay } = modePlay(room, modes!.memory, mode);
      if (enter !== clip && stay !== clip) continue;
      const reaction = room.reactions?.find(({ when: [first], do: steps }) => first?.on === 'memory-step' && first.memory === modes!.memory && first.step === mode && steps.some(step => step.do === 'play' && step.clip === clip));
      if (reaction) moods.add(reaction.id);
      uses.push({ at: 'mood', id: mode, entity: id, text: `${name}, humeur « ${mode} » : ${enter === clip ? 'en y passant' : 'tant qu’il y reste'}` });
    }
    const words = (move: string) => builtMoves(entity).find(item => item.id === move)?.label ?? move;
    const own = movesIn(entity, undefined) ?? {};
    for (const [move, played] of Object.entries(own)) if (played === clip) uses.push({ at: 'move', id: move, entity: id, text: `${name} : son mouvement « ${words(move)} »` });
    for (const [mode, traits] of Object.entries(modeTraits ?? {})) {
      for (const [move, played] of Object.entries(traits.moves ?? {})) if (played === clip) uses.push({ at: 'move', id: move, entity: id, text: `${name} : son mouvement « ${words(move)} » en « ${mode} »` });
      if (traits.life?.plays?.includes(clip)) uses.push({ at: 'life', id: mode, entity: id, text: `${name} : de temps en temps, en « ${mode} »` });
    }
    for (const [move, list] of Object.entries(variants ?? {})) if (list.includes(clip)) uses.push({ at: 'move', id: move, entity: id, text: `${name} : une variante de « ${words(move)} »` });
    if (life?.plays?.includes(clip)) uses.push({ at: 'life', id: '', entity: id, text: `${name} : de temps en temps, au repos` });
    if (route) {
      const steps = [...(route.move === clip ? ['quand il avance'] : []), ...(route.play === clip ? ['à son départ'] : []), ...(route.legs ?? []).flatMap((leg, index) => (leg.play === clip ? [`au point ${index + 1}`] : []))];
      if (steps.length) uses.push({ at: 'route', id, entity: id, text: `${name}, sur son trajet : ${steps.join(', ')}` });
    }
  }
  for (const starter of clipStarters(room).get(clip) ?? []) {
    if (starter.kind === 'reaction' && !moods.has(starter.id)) uses.push({ at: 'reaction', id: starter.id, text: `Réaction « ${starter.label} »${starter.off ? ' (coupée)' : ''}` });
    if (starter.kind === 'terminal') uses.push({ at: 'terminal', id: starter.id, text: `Terminal « ${starter.label} »` });
  }
  for (const entity of clipUsers(room, clip)) uses.push({ at: 'object', id: entity.id, text: `Commande « ${entity.label} »` });
  if (room.animations) for (const id of clipReferences(room.animations, clip)) uses.push({ at: 'clip', id, text: `Animation « ${room.animations.clips.find(item => item.id === id)?.label ?? id} »` });
  return uses;
}
