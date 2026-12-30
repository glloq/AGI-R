import { addClip, newClip } from '../content/animation/edit';
import { clipStarters } from '../content/animation/clip-starters';
import { ownClips, moveRole, moveRoles, type MoveRole } from '../content/characters';
import { canCompanion, companionEventWords } from '../content/companion';
import { momentChoice, setMoment, type MomentActor, type MomentMode } from '../content/clerk-moments';
import { courierEvents, courierEventWords } from '../content/couriers';
import { mobileRobot } from '../content/mobile-robots';
import { objectTriggers } from '../content/reaction-words';
import { slimeEventsOf, slimeEventWords } from '../content/reactions';
import { routeStep, setRouteStep, type RouteStep } from '../content/route-steps';
import type { Entity, Room } from '../content/room';
import { button, el, hint } from './dom';
import { readyGesture, readyOf, readyOptions } from './move-keys';

/**
 * When a character of the level plays its animations (docs/238), in the sheet of « Construire »: at each stage
 * of its route (rolling, at its place, at each point), at each event of a robot that carries or of a slime.
 * The animations themselves are made in « Personnages ».
 */
export interface MomentsHost {
  edit(change: (room: Room) => Room): void;
  /** Opens one of its animations in « Personnages ». */
  open(clip: string): void;
}

function row(entity: Entity, room: Room, key: string, words: string, role: MoveRole, chosen: string | undefined, set: (room: Room, clip: string | undefined) => Room, host: MomentsHost, mode?: MomentMode) {
  const own = new Set(ownClips(room, entity.id).map(({ id }) => id));
  const clips = (room.animations?.clips ?? []).filter(clip => clip.id === chosen || own.has(clip.id));
  const starters = clipStarters(room);
  const pick = el('select', {}, new Option(mode ? 'Comme dans toutes les humeurs' : 'Rien', ''));
  for (const [id, [label]] of Object.entries(moveRoles)) {
    const listed = clips.filter(clip => moveRole(clip, starters.get(clip.id)) === id);
    if (listed.length) pick.append(el('optgroup', { label }, ...listed.map(clip => new Option(clip.label, clip.id))));
  }
  pick.append(new Option('+ Nouveau mouvement…', '+'), ...readyOptions(entity));
  // An animation deleted since: nothing plays.
  pick.value = clips.some(clip => clip.id === chosen) ? chosen! : '';
  pick.dataset.characterMoment = key;
  pick.setAttribute('aria-label', words);
  pick.onchange = () => {
    const ready = readyOf(pick.value);
    if (ready) return void readyGesture(entity, ready, role, mode?.name).then(make => host.edit(current => { const made = make(current); return made ? set({ ...current, animations: addClip(current.animations, made) }, made.id) : current; }));
    if (pick.value !== '+') return host.edit(current => set(current, pick.value || undefined));
    const made = newClip(room.animations, words, { end: 'reset', role, owner: entity.id, ...(mode ? { mode: mode.name } : {}) });
    host.edit(current => set({ ...current, animations: addClip(current.animations, made) }, made.id));
    host.open(made.id);
  };
  const line = el('div', { className: 'clerk-gesture' }, el('span', {}, words), pick);
  if (pick.value) {
    const change = button('✎', () => host.open(chosen!), 'Modifier ce mouvement dans Personnages');
    change.dataset.characterMomentOpen = key;
    change.setAttribute('aria-label', `${words} : modifier le mouvement`);
    line.append(change);
  }
  return line;
}

/** « Pendant son trajet »: only a robot that goes by itself has these stages. */
export function routeMomentsSection(entity: Entity, room: Room, host: MomentsHost): HTMLElement | undefined {
  const { route, id } = entity;
  if (!route || !mobileRobot(entity)) return undefined;
  const section = el('section', {}, el('h3', {}, 'Mouvements pendant son trajet'));
  section.dataset.characterRoute = '';
  if (route.mode !== 'cycle') {
    section.append(hint('Commandé par un objet, il ne joue rien en chemin. Réglez son déplacement sur « Tout seul » pour choisir ce qu’il joue à chaque étape.'));
    return section;
  }
  const steps: [RouteStep, string][] = [['move', 'Quand il avance'], ['home', 'À son départ'], ...route.points.map((_, index): [RouteStep, string] => [index, `Arrivé au point ${index + 1}`])];
  section.append(...steps.map(([step, words]) => row(entity, room, String(step), words, 'move', routeStep(route, step), (current, clip) => setRouteStep(current, id, step, clip), host)),
    hint('À un point, il s’arrête au moins le temps du mouvement. « Tester » le montre sur son trajet.'));
  return section;
}

/** What a shot does to it, in a level with a laser: any solid character (docs/238 § 7). */
export function shotMomentsSection(entity: Entity, room: Room, host: MomentsHost, mode?: MomentMode): HTMLElement | undefined {
  const events = objectTriggers(entity, room).filter(({ value }) => value.startsWith('shot'));
  if (!events.length) return undefined;
  const actor: MomentActor = { id: entity.slime ? 'slime' : 'courier', name: entity.label, gestures: {}, moments: [], voiced: false };
  const section = el('section', {}, el('h3', {}, 'Quand on lui tire dessus'));
  section.dataset.characterShots = '';
  const words: Readonly<Record<string, string>> = events.length > 1 ? { 'shot-hit': 'À chaque tir encaissé', 'shot-parried': 'Quand il pare un tir', shot: 'Au dernier tir encaissé' } : { shot: 'Quand il reçoit un tir' };
  section.append(...Object.keys(words).map(event => row(entity, room, event, words[event]!, 'reaction', momentChoice(room, entity.id, event, actor, mode)?.slice(2), (current, clip) => setMoment(current, entity.id, event, clip ? `c:${clip}` : undefined, actor, mode), host, mode)));
  return section;
}

/** « Quand il… » of a robot that follows or carries, and of a slime: reactions of the level, seen in Orchestrer. */
export function behaviourMomentsSection(entity: Entity, room: Room, host: MomentsHost, mode?: MomentMode): HTMLElement | undefined {
  const { slime, courier, companion, id } = entity;
  const actorOf = (kind: MomentActor['id']): MomentActor => ({ id: kind, name: entity.label, gestures: {}, moments: [], voiced: false });
  // A quadruped has its own list, with its gestures (`clerk-panel.ts`).
  const minds = companion && !canCompanion(entity) ? (['arrives', 'leaves', ...(entity.route && !companion.wait ? ['blocked' as const] : [])] as const).map(event => [actorOf('companion'), event, companionEventWords[event]] as const) : [];
  const events: readonly (readonly [MomentActor, string, string])[] = slime ? slimeEventsOf(slime).map(event => [actorOf('slime'), event, slimeEventWords[event]])
    : [...minds, ...(courier ? courierEvents.map(event => [actorOf('courier'), event, courierEventWords[event]] as const) : [])];
  if (!events.length) return undefined;
  const section = el('section', {}, el('h3', {}, 'Mouvements selon ce qu’il fait'));
  section.dataset.characterBehaviour = events[0]![0].id;
  section.append(...events.map(([actor, event, words]) => row(entity, room, event, `Quand il ${words}`, 'behaviour', momentChoice(room, id, event, actor, mode)?.slice(2), (current, clip) => setMoment(current, id, event, clip ? `c:${clip}` : undefined, actor, mode), host, mode)),
    hint('Chaque choix est une réaction visible dans Orchestrer.'));
  return section;
}
