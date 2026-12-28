import type { EaseShape } from '../../content/animation/easing';
import { behaviours } from '../../content/animation/behaviours';
import { properties, type PropertyId } from '../../content/animation/properties';
import { animationMoods, type RobotCommand } from '../../content/animation/schema';
import { robotActionLabels } from '../../content/animation/words';
import {
  allures, hingeLabels, hingeOf, hingePoint, hinges, kindRefusal, keyTimes, motionEase, motionNotes, motionRefusals, newMotion, setEase, setSimple,
  simpleKindLabels, simpleKinds, simpleMotion, stretchMotion, type SimpleKind,
} from '../../content/motion-edit';
import { motionDuration } from '../../content/reaction-clips';
import { framingWords, motionSummary, robotMoodWords } from '../../content/reaction-words';
import type { Room } from '../../content/room';
import type { SayStyle, Step } from '../../content/reactions';
import type { IconName } from '../icons';
import { button, el, numberField, select, textField } from './reaction-dom';
import { ziaFields } from './zia-step-fields';

/**
 * The actions « Mouvement », « Caméra » and « R-01 » of a reaction card (docs/46 § 6.4, § 6.8):
 * what « + action » offers, what a new one starts as, and the fields of its line. Each field
 * writes the stored action as it is (ADR 0081): a simple mouvement is its two keys shown as « de
 * 80° en 2 s », a mouvement with more keys is shown by its keys and set in the view.
 */

type Entity = Room['entities'][number];
type Behave = Extract<Step, { do: 'behave' }>;
type Shot = Extract<Step, { do: 'shot' }>;
type Robot = Extract<Step, { do: 'robot' }>;

export interface MotionPick { readonly id: string; readonly label: string; readonly hint: string; readonly icon: IconName; readonly family: 'motion' | 'camera' | 'robot' }

/** The entries of « + action » for mouvements, the camera and R-01. */
export const motionPickGroups: readonly { readonly label: string; readonly picks: readonly MotionPick[] }[] = [
  { label: 'Mouvement', picks: [
    { id: 'mv:move', label: 'Déplacer', hint: 'de quelques mètres', icon: 'move', family: 'motion' },
    { id: 'mv:turn', label: 'Tourner', hint: 'de N degrés, charnière', icon: 'rotate', family: 'motion' },
    { id: 'mv:scale', label: 'Agrandir ou rétrécir', hint: 'd’un facteur', icon: 'scale', family: 'motion' },
    { id: 'mv:appear', label: 'Apparaître ou disparaître', hint: 'en fondu', icon: 'eye', family: 'motion' },
    { id: 'mv:light', label: 'Lumière en fondu', hint: 'intensité, lueur', icon: 'bulb', family: 'motion' },
    { id: 'mv:color', label: 'Changer la couleur', hint: 'en fondu', icon: 'palette', family: 'motion' },
    { id: 'mv:keys', label: 'Poser des clés', hint: 'déplacer l’objet dans la vue', icon: 'key', family: 'motion' },
    { id: 'behave', label: 'Mouvement continu', hint: 'clignoter, vibrer, tourner…', icon: 'loop', family: 'motion' },
    { id: 'motion', label: 'Mouvement enregistré', hint: 'rejouer sur un objet', icon: 'film', family: 'motion' },
    { id: 'stop-motion', label: 'Arrêter le mouvement', hint: 'l’objet revient en place', icon: 'stop', family: 'motion' },
  ] },
  { label: 'Caméra et R-01', picks: [
    { id: 'shot', label: 'Montrer un objet', hint: 'plan large, moyen, serré', icon: 'camera', family: 'camera' },
    { id: 'shot-robot', label: 'Montrer R-01', hint: 'la caméra le suit', icon: 'camera', family: 'camera' },
    { id: 'shot-camera', label: 'Depuis une caméra', hint: 'posée dans « Animer »', icon: 'camera', family: 'camera' },
    { id: 'camera-back', label: 'Rendre la vue', hint: 'au joueur', icon: 'eye', family: 'camera' },
    { id: 'robot', label: 'Faire agir R-01', hint: 'aller, regarder, sauter…', icon: 'robot', family: 'robot' },
  ] },
];

/** Every value of the subject select for these actions, by group. */
export const motionSubjectGroups: readonly { readonly group: string; readonly options: readonly (readonly [string, string])[] }[] = [
  { group: 'Mouvement', options: [...simpleKinds.filter(kind => kind !== 'disappear' && kind !== 'glow').map(kind => [`mv:${kind === 'appear' ? 'appear' : kind}`, kind === 'appear' ? 'Apparaître ou disparaître' : simpleKindLabels[kind]] as const),
    ['mv:keys', 'Animer (clés)'], ['behave', 'Mouvement continu'], ['motion', 'Mouvement enregistré'], ['stop-motion', 'Arrêter le mouvement']] },
  { group: 'Caméra', options: [['shot', 'Montrer un objet'], ['shot-robot', 'Montrer R-01'], ['shot-camera', 'Depuis une caméra'], ['camera-back', 'Rendre la vue au joueur']] },
  { group: 'R-01', options: [['robot', 'Faire agir R-01']] },
];

/** The value of the subject select for an action of these families, or undefined for another. */
export function motionSubject(step: Step): string | undefined {
  switch (step.do) {
    case 'animate': {
      const simple = simpleMotion(step)?.kind;
      if (simple === 'disappear') return 'mv:appear';
      if (simple === 'glow') return 'mv:light';
      return simple ? `mv:${simple}` : 'mv:keys';
    }
    case 'behave': case 'motion': case 'stop-motion': case 'camera-back': case 'robot': return step.do;
    case 'shot': return step.of === 'robot' ? 'shot-robot' : step.camera !== undefined ? 'shot-camera' : 'shot';
    default: return undefined;
  }
}

const linkedTo = (room: Room, id: string) => room.links.some(link => link.to === id);
/** The objects a mouvement of this kind can play on, the selected one first. */
export function motionTargets(room: Room, kind: SimpleKind | 'keys' | 'behave' | 'any'): Entity[] {
  return room.entities.filter(entity => {
    if (entity.structure) return false;
    const linked = linkedTo(room, entity.id);
    if (kind === 'keys') return !kindRefusal('move', entity, linked) || !kindRefusal('turn', entity, linked);
    if (kind === 'behave') return behaveChoices(entity, linked).length > 0;
    if (kind === 'any') return !properties['visible'].unavailable(entity, linked);
    return !kindRefusal(kind, entity, linked);
  });
}

/** The property a behaviour of the library plays on this object (lights by their intensity or colour). */
export function behaveProperty(behaviour: (typeof behaviours)[number], entity: Entity): PropertyId | undefined {
  const light = entity.mechanism?.type === 'light';
  switch (behaviour.type) {
    case 'number': return light ? 'light.intensity' : 'material.emission';
    case 'color': return light ? 'light.color' : 'material.color';
    case 'vec2': return 'uv.offset';
    case 'vec3': return behaviour.category === 'Rotation' ? 'transform.rotation' : behaviour.category === 'Translation' ? 'motion.offset' : undefined;
    default: return undefined;
  }
}
/** The behaviours this object takes, each with the property it would play. */
export function behaveChoices(entity: Entity, linked: boolean): { behaviour: (typeof behaviours)[number]; property: PropertyId }[] {
  return behaviours.flatMap(behaviour => {
    const property = behaveProperty(behaviour, entity);
    return property && !properties[property].unavailable(entity, linked) ? [{ behaviour, property }] : [];
  });
}

/**
 * The action an entry of « + action » (or of the subject select) starts as, on `preferred` when
 * that object takes it; or why it cannot be offered.
 */
export function motionStep(room: Room, pick: string, preferred: string | undefined): Step | { refusal: string } {
  const first = (kind: Parameters<typeof motionTargets>[1]) => {
    const targets = motionTargets(room, kind);
    return targets.find(item => item.id === preferred) ?? targets[0];
  };
  if (pick.startsWith('mv:')) {
    let kind = pick.slice(3) as SimpleKind | 'keys';
    if (kind === 'keys') {
      const entity = first('keys');
      return entity ? { do: 'animate', entity: entity.id, tracks: [{ property: !kindRefusal('move', entity, linkedTo(room, entity.id)) ? 'motion.offset' : 'transform.rotation', keys: [{ t: 0, v: [0, 0, 0] }] }] } : { refusal: 'aucun objet ne peut bouger ici' };
    }
    // « Lumière en fondu »: a light by its intensity, any other object by the glow of its material.
    if (kind === 'light') {
      const lit = first('light');
      if (lit && (preferred === undefined || lit.id === preferred)) return newMotion('light', lit);
      kind = 'glow';
    }
    const entity = first(kind);
    return entity ? newMotion(kind, entity) : { refusal: 'aucun objet du niveau ne le permet' };
  }
  switch (pick) {
    case 'behave': {
      const entity = first('behave');
      if (!entity) return { refusal: 'aucun objet ne le permet' };
      const choice = behaveChoices(entity, linkedTo(room, entity.id))[0]!;
      return { do: 'behave', entity: entity.id, behaviour: choice.behaviour.id, property: choice.property, params: {}, for: 2 };
    }
    case 'motion': {
      const motion = room.motions?.[0];
      if (!motion) return { refusal: 'aucun mouvement enregistré : « ⋯ Enregistrer comme mouvement » sur une action Mouvement' };
      const entity = room.entities.find(item => item.id === preferred && !item.structure && !motionRefusals(motion, item, linkedTo(room, item.id)).length)
        ?? room.entities.find(item => !item.structure && !motionRefusals(motion, item, linkedTo(room, item.id)).length);
      return entity ? { do: 'motion', motion: motion.id, entity: entity.id } : { refusal: 'aucun objet ne prend ce mouvement' };
    }
    case 'stop-motion': {
      const entity = first('any');
      return entity ? { do: 'stop-motion', entity: entity.id } : { refusal: 'aucun objet' };
    }
    case 'shot': {
      const entity = room.entities.find(item => item.id === preferred && !item.structure) ?? room.entities.find(item => !item.structure);
      return entity ? { do: 'shot', of: entity.id, framing: 'medium', seconds: 2 } : { refusal: 'aucun objet à montrer' };
    }
    case 'shot-robot': return { do: 'shot', of: 'robot', framing: 'medium', seconds: 2 };
    case 'shot-camera': {
      const camera = room.animations?.cameras[0];
      return camera ? { do: 'shot', camera: camera.id, framing: 'medium', seconds: 2 } : { refusal: 'aucune caméra virtuelle : posez-en une dans « Animer »' };
    }
    case 'camera-back': return { do: 'camera-back' };
    case 'robot': return { do: 'robot', action: { do: 'react', mood: 'yes' } };
    default: return { refusal: 'inconnu' };
  }
}

/** What the fields of a line need from the card. */
export interface FieldsContext {
  readonly room: Room;
  /** `data-key` of the line (`do.2`). */
  readonly key: string;
  readonly put: (next: Step) => void;
  readonly report: (text: string) => void;
  /** « ⌖ » for a field: the object picked in the view is given to `apply`. */
  readonly pipette: (key: string, apply: (id: string) => boolean) => HTMLElement;
  /** Key posing in the view on this action (« Poser des clés »), when the card offers it. */
  readonly posing?: { readonly active: boolean; toggle(): void } | undefined;
  /** « Montrer l'arrivée »: the view shows the room when this action ends, until clicked again. */
  readonly arrival?: { readonly active: boolean; toggle(): void } | undefined;
}

/** The button « Montrer l'arrivée » of an action that moves an object, when the card offers it. */
function arrivalButton(context: FieldsContext): HTMLElement[] {
  if (!context.arrival) return [];
  const on = context.arrival.active;
  return [button(on ? '◉ Arrivée montrée' : '◎ Montrer l’arrivée', {
    class: `rx-arrival${on ? ' rx-on' : ''}`, 'data-key': `${context.key}.arrival`, 'aria-pressed': String(on),
    title: on ? 'La vue montre le niveau à la fin de cette action ; cliquez pour revenir au niveau tel qu’il est posé' : 'Montre dans la vue où l’objet arrive, à la fin de cette action (rien n’est changé dans le niveau)',
  }, () => context.arrival!.toggle())];
}

/** The object without one of its fields. */
function omit<T extends object, K extends keyof T>(item: T, field: K): Omit<T, K> {
  const copy = { ...item };
  delete copy[field];
  return copy;
}

/** An object select limited to `targets`, with its « ⌖ ». */
function targetField(context: FieldsContext, field: string, value: string, targets: readonly Entity[], apply: (entity: Entity) => void, why: (entity: Entity) => string | undefined): (Node | string)[] {
  const { key, room } = context;
  return [
    select(`${key}.${field}`, targets.map(item => [item.id, item.label] as const), value, id => { const entity = room.entities.find(item => item.id === id); if (entity) apply(entity); }, 'Objet'),
    context.pipette(`${key}.${field}`, id => {
      const entity = room.entities.find(item => item.id === id);
      if (!entity) return false;
      const reason = why(entity);
      if (reason) { context.report(`« ${entity.label} » : ${reason}`); return false; }
      apply(entity);
      return true;
    }),
  ];
}

/** Five drawn chips for the allure of the mouvement. */
function allureChips(key: string, current: EaseShape | undefined, choose: (ease: (typeof allures)[number][0]) => void) {
  const box = el('span', { class: 'rx-chips', role: 'radiogroup', 'aria-label': 'Allure' });
  for (const [ease, name, mark] of allures) {
    const chip = button(`${mark} ${name}`, { class: 'rx-chip', role: 'radio', 'aria-checked': String(current === ease), 'data-key': `${key}.ease.${ease}`, title: `Allure : ${name.toLowerCase()}` }, () => choose(ease));
    box.append(chip);
  }
  if (typeof current === 'object') box.append(el('span', { class: 'rx-hint', text: 'dessinée dans « Animer »' }));
  return box;
}

/** The fields of a line, inline (after the subject) and below it (allure, notes). */
export function motionFields(context: FieldsContext, step: Step): { inline: (Node | string)[]; below: (Node | string)[] } | undefined {
  const { key, room, put } = context;
  const inline: (Node | string)[] = [];
  const below: (Node | string)[] = [];
  const entityOf = (id: string) => room.entities.find(item => item.id === id);
  switch (step.do) {
    case 'animate': {
      const entity = entityOf(step.entity);
      const simple = simpleMotion(step);
      const linked = linkedTo(room, step.entity);
      const kind: Parameters<typeof motionTargets>[1] = simple?.kind ?? 'keys';
      inline.push(...targetField(context, 'entity', step.entity, motionTargets(room, kind), target => {
        const refusals = step.tracks.flatMap(track => { const reason = properties[track.property].unavailable(target, linkedTo(room, target.id)); return reason ? [reason] : []; });
        if (refusals.length) return context.report(`« ${target.label} » : ${refusals[0]}`);
        put({ ...step, entity: target.id });
      }, target => step.tracks.map(track => properties[track.property].unavailable(target, linkedTo(room, target.id))).find(Boolean)));
      if (simple) {
        const to = simple.to;
        switch (simple.kind) {
          case 'move': {
            const vector = to as number[];
            inline.push(' de ', ...['x', 'y', 'z'].map((axis, index) => numberField(`${key}.to.${axis}`, vector[index]!, value => put(setSimple(step, { to: vector.map((item, at) => (at === index ? value : item)) })), { min: -50, max: 50, step: 0.1, label: `Déplacement ${axis.toUpperCase()} (m)` })), ' m');
            break;
          }
          case 'turn': {
            const vector = to as number[];
            const axis = vector.findIndex(value => Math.abs(value) > 1e-9);
            const at = axis < 0 ? 1 : axis;
            inline.push(' de ', numberField(`${key}.to.angle`, vector[at]!, value => put(setSimple(step, { to: vector.map((_, index) => (index === at ? value : 0)) })), { min: -3600, max: 3600, step: 5, label: 'Angle (°)' }), '° ',
              select(`${key}.to.axis`, [['0', 'en avant (X)'], ['1', 'sur lui-même (Y)'], ['2', 'de côté (Z)']], String(at), value => put(setSimple(step, { to: [0, 1, 2].map(index => (index === Number(value) ? vector[at]! : 0)) })), 'Axe'));
            break;
          }
          case 'scale': {
            const vector = to as number[];
            inline.push(' × ', numberField(`${key}.to.factor`, vector[0]!, value => put(setSimple(step, { to: [value, value, value] })), { min: 0.05, max: 20, step: 0.05, label: 'Facteur' }));
            break;
          }
          case 'appear': case 'disappear':
            inline.push(select(`${key}.to.fade`, [['appear', 'apparaît'], ['disappear', 'disparaît']], simple.kind, value => {
              const track = step.tracks[0]!;
              const [from, arrival] = value === 'appear' ? [0, 1] : [1, 0];
              put({ ...step, tracks: [{ ...track, keys: [{ t: 0, v: from }, { ...track.keys[1]!, v: arrival }] }] });
            }, 'Sens'));
            break;
          case 'light': case 'glow':
            inline.push(' jusqu’à ', numberField(`${key}.to.level`, to as number, value => put(setSimple(step, { to: value })), { min: 0, max: 4, step: 0.1, label: 'Intensité d’arrivée' }));
            break;
          case 'color': {
            const input = el('input', { type: 'color', 'data-key': `${key}.to.color`, 'aria-label': 'Couleur d’arrivée' });
            input.value = String(to);
            if (step.tracks[0]?.property === 'material.color') input.dataset.surfaceColor = '';
            input.onchange = () => put(setSimple(step, { to: input.value }));
            inline.push(' vers ', input);
            break;
          }
        }
        inline.push(' en ', numberField(`${key}.seconds`, simple.seconds, seconds => put(setSimple(step, { seconds })), { min: 0.05, max: 600, step: 0.1, label: 'Durée (s)' }), ' s');
      } else {
        const times = keyTimes(step);
        inline.push(el('span', { class: 'rx-keys', title: 'Clés posées dans la vue (« Poser des clés »)' }, `◆ ${times.length} clé${times.length > 1 ? 's' : ''} · `),
          numberField(`${key}.seconds`, motionDuration(step.tracks), seconds => put(stretchMotion(step, seconds)), { min: 0.05, max: 600, step: 0.1, label: 'Durée (s) : les clés gardent leur part du trajet' }), ' s',
          el('span', { class: 'rx-hint', text: ` ${motionSummary(step.tracks)}` }));
      }
      inline.push(...arrivalButton(context));
      if (context.posing) {
        const record = button(context.posing.active ? '■ Terminer' : '◆ Poser des clés', { class: `rx-pose${context.posing.active ? ' rx-recording' : ''}`, 'data-key': `${key}.pose`, 'aria-pressed': String(context.posing.active), title: 'Mode « Enregistrer » : déplacez, tournez ou redimensionnez l’objet dans la vue, la tête de lecture de la chronologie dit quand (K ou Entrée pose la clé, Échap sort)' }, () => context.posing!.toggle());
        inline.push(record);
      }
      // Below: the allure, the hinge, what the registry says of this object.
      const line = el('div', { class: 'rx-row rx-sub' });
      if (step.tracks.some(track => properties[track.property].easings === 'all') && keyTimes(step).length > 1) line.append(el('span', { class: 'rx-lead', text: 'allure' }), allureChips(key, motionEase(step), ease => put(setEase(step, ease))));
      if (entity && step.tracks.some(track => track.property === 'transform.rotation' || track.property === 'transform.scale')) {
        const hinge = hingeOf(step.pivot, entity.size);
        line.append(el('span', { class: 'rx-lead', text: 'autour de' }), select(`${key}.hinge`, [...hinges.map(item => [item, hingeLabels[item]] as const), ...(hinge ? [] : [['other', 'point réglé dans « Animer »'] as const])], hinge ?? 'other', value => {
          if (value === 'other') return;
          const point = hingePoint(value as (typeof hinges)[number], entity.size);
          const rest = omit(step, 'pivot');
          put(point ? { ...rest, pivot: [...point] } : rest);
        }, 'Charnière'));
      }
      if (line.childElementCount) below.push(line);
      const notes = entity ? motionNotes(step, entity) : [];
      if (linked) notes.push('déjà commandé par un fil : vérifiez qui décide');
      if (notes.length) below.push(el('p', { class: 'rx-note', text: `⚠ « ${entity?.label ?? step.entity} » ${notes.join(' ; ')}.` }));
      return { inline, below };
    }
    case 'behave': {
      const entity = entityOf(step.entity);
      const linked = linkedTo(room, step.entity);
      inline.push(...targetField(context, 'entity', step.entity, motionTargets(room, 'behave'), target => {
        const choices = behaveChoices(target, linkedTo(room, target.id));
        const same = choices.find(choice => choice.behaviour.id === step.behaviour) ?? choices[0];
        if (same) put({ ...step, entity: target.id, behaviour: same.behaviour.id, property: same.property, params: same.behaviour.id === step.behaviour ? step.params : {} });
      }, target => (behaveChoices(target, linkedTo(room, target.id)).length ? undefined : 'aucun mouvement continu possible')));
      const choices = entity ? behaveChoices(entity, linked) : [];
      inline.push(select(`${key}.behaviour`, choices.map(choice => [choice.behaviour.id, choice.behaviour.label.toLowerCase()] as const), step.behaviour, id => {
        const choice = choices.find(item => item.behaviour.id === id);
        if (choice) put({ ...step, behaviour: id, property: choice.property, params: {} });
      }, 'Mouvement'));
      const span = typeof step.for === 'number' ? 'seconds' : step.for;
      inline.push(select(`${key}.for`, [['seconds', 'pendant…'], ['reaction', 'jusqu’à la fin de la réaction'], ['always', 'jusqu’à nouvel ordre']], span, value => put({ ...step, for: value === 'seconds' ? 2 : value as Behave['for'] }), 'Combien de temps'));
      if (typeof step.for === 'number') inline.push(numberField(`${key}.seconds`, step.for, seconds => put({ ...step, for: Math.max(0.1, Math.min(600, seconds)) }), { min: 0.1, max: 600, step: 0.5, label: 'Durée (s)' }), ' s');
      const behaviour = behaviours.find(item => item.id === step.behaviour);
      const numbers = behaviour?.params.filter(param => param.kind === 'number' && param.id !== 'seed').slice(0, 2) ?? [];
      if (numbers.length) {
        const line = el('div', { class: 'rx-row rx-sub' });
        for (const param of numbers) {
          const value = typeof step.params[param.id] === 'number' ? step.params[param.id] as number : param.fallback as number;
          line.append(el('label', { class: 'auto-field' }, `${param.label.toLowerCase()} `, numberField(`${key}.param.${param.id}`, value, next => put({ ...step, params: { ...step.params, [param.id]: Math.max(param.min ?? -1e6, Math.min(param.max ?? 1e6, next)) } }), { min: param.min, max: param.max, step: param.step, label: param.label }), param.unit ? ` ${param.unit}` : ''));
        }
        below.push(line);
      }
      if (step.for === 'always') below.push(el('p', { class: 'rx-note', text: 'Continue après la fin de la réaction : « Arrêter le mouvement » de cet objet l’interrompt.' }));
      return { inline, below };
    }
    case 'stop-motion':
      inline.push(...targetField(context, 'entity', step.entity, motionTargets(room, 'any'), target => put({ ...step, entity: target.id }), () => undefined));
      return { inline, below };
    case 'motion': {
      const motions = room.motions ?? [];
      const motion = motions.find(item => item.id === step.motion);
      inline.push(select(`${key}.motion`, motions.map(item => [item.id, `« ${item.label} »`] as const), step.motion, id => put({ ...step, motion: id }), 'Mouvement enregistré'), ' sur ');
      const ok = (target: Entity) => (motion ? motionRefusals(motion, target, linkedTo(room, target.id))[0] : undefined);
      inline.push(...targetField(context, 'entity', step.entity, room.entities.filter(item => !item.structure && !ok(item)), target => put({ ...step, entity: target.id }), ok));
      if (motion) inline.push(el('span', { class: 'rx-hint', text: ` ${motionSummary(motion.tracks)}` }), ...arrivalButton(context));
      return { inline, below };
    }
    case 'shot': return shotFields(context, step);
    case 'camera-back': return { inline, below };
    case 'robot': return robotFields(context, step);
    case 'zia': case 'zia-network': return ziaFields(context, step);
    case 'say': {
      inline.push(select(`${key}.style`, [['', 'en sous-titre'], ['title', 'en titre au centre'], ['big', 'en très grand (décompte, STOP)'], ['note', 'en note'], ['party', 'en fête : titre et confettis']], step.style ?? '', value => {
        const rest = omit(step, 'style');
        put(value ? { ...rest, style: value as SayStyle } : rest);
      }, 'Style du texte'));
      return { inline, below };
    }
    default: return undefined;
  }
}

function shotFields(context: FieldsContext, step: Shot) {
  const { key, room, put } = context;
  const inline: (Node | string)[] = [];
  const below: (Node | string)[] = [];
  if (step.camera !== undefined) {
    inline.push(select(`${key}.camera`, (room.animations?.cameras ?? []).map(camera => [camera.id, `« ${camera.label} »`] as const), step.camera, camera => put({ ...step, camera }), 'Caméra virtuelle'));
  } else if (step.of !== 'robot') {
    inline.push(...targetField(context, 'of', step.of ?? '', room.entities.filter(item => !item.structure), target => put({ ...step, of: target.id }), () => undefined));
  }
  if (step.camera === undefined) inline.push(select(`${key}.framing`, (['wide', 'medium', 'close', 'follow', 'orbit'] as const).map(framing => [framing, framingWords[framing]] as const), step.framing, framing => put({ ...step, framing: framing as Shot['framing'] }), 'Plan'));
  inline.push(' pendant ', numberField(`${key}.seconds`, step.seconds, seconds => put({ ...step, seconds: Math.max(0.5, Math.min(60, seconds)) }), { min: 0.5, max: 60, step: 0.5, label: 'Durée (s)' }), ' s');
  const glide = el('input', { type: 'checkbox', 'data-key': `${key}.glide` });
  glide.checked = step.glide === true;
  glide.onchange = () => { const rest = omit(step, 'glide'); put(glide.checked ? { ...rest, glide: true } : rest); };
  below.push(el('div', { class: 'rx-row rx-sub' }, el('label', { class: 'rx-check', title: 'Part du plan juste au-dessus et glisse jusqu’à celui-ci, au lieu d’une coupe' }, glide, 'glisser depuis le plan précédent')));
  return { inline, below };
}

export const robotVerbs = ['goto', 'turn', 'look', 'head', 'jump', 'lamp', 'interact', 'grip', 'react', 'gesture', 'straitjacket', 'jacket-tug', 'jacket-take', 'jacket-drop', 'arms', 'carried'] as const;
export function robotDefault(verb: (typeof robotVerbs)[number], room: Room): RobotCommand {
  switch (verb) {
    case 'goto': return { do: 'goto', to: [room.spawn[0], room.spawn[2]], timeout: 12, otherwise: 'continue' };
    case 'turn': return { do: 'turn', heading: 0, timeout: 6, otherwise: 'continue' };
    case 'look': return { do: 'look', yaw: 0, pitch: 0 };
    case 'head': return { do: 'head', direction: 'up', steps: 1 };
    case 'jump': return { do: 'jump', power: 0.5 };
    case 'lamp': return { do: 'lamp', on: true };
    case 'interact': { const entity = room.entities.find(item => item.mechanism) ?? room.entities[0]; return { do: 'interact', entity: entity?.id ?? 'objet' }; }
    case 'grip': return { do: 'grip' };
    case 'react': return { do: 'react', mood: 'yes' };
    // Offered only when the room has gestures (made in « Animer » › Robot › Gestes).
    case 'gesture': return { do: 'gesture', gesture: room.animations?.gestures?.[0]?.id ?? 'geste' };
    // Lot SORTIE-1 (note 44): other robots free a trainee's arms.
    case 'straitjacket': return { do: 'straitjacket', on: false };
    // Lot SORTIE-3 (greg's unboxing scene): the straitjacket pulled in vain, taken by a part, let go.
    case 'jacket-tug': return { do: 'jacket-tug', hard: false, entity: '', part: '' };
    case 'jacket-take': return { do: 'jacket-take', entity: room.entities.find(item => item.importedModel)?.id ?? 'modele', part: 'pince' };
    case 'jacket-drop': return { do: 'jacket-drop', rest: 0, into: '' };
    case 'arms': return { do: 'arms', out: true };
    case 'carried': return { do: 'carried', heading: 180, seconds: 2, ease: 'ease-in-out', about: [room.spawn[0], room.spawn[2]], centre: false };
  }
}
function robotFields(context: FieldsContext, step: Robot) {
  const { key, room, put } = context;
  const action = step.action;
  const set = (next: RobotCommand) => put({ ...step, action: next });
  const gestures = room.animations?.gestures ?? [];
  const verbs = robotVerbs.filter(verb => verb !== 'gesture' || gestures.length || action.do === 'gesture');
  const inline: (Node | string)[] = [select(`${key}.verb`, verbs.map(verb => [verb, robotActionLabels[verb].toLowerCase()] as const), action.do, verb => set(robotDefault(verb as (typeof robotVerbs)[number], room)), 'Action de R-01')];
  const below: (Node | string)[] = [];
  switch (action.do) {
    case 'goto':
      inline.push(' x ', numberField(`${key}.x`, action.to[0], x => set({ ...action, to: [x, action.to[1]] }), { min: -100, max: 100, step: 0.1, label: 'X (m)' }),
        ' z ', numberField(`${key}.z`, action.to[1], z => set({ ...action, to: [action.to[0], z] }), { min: -100, max: 100, step: 0.1, label: 'Z (m)' }),
        context.pipette(`${key}.to`, id => { const entity = room.entities.find(item => item.id === id); if (!entity) return false; set({ ...action, to: [entity.position[0], entity.position[2]] }); return true; }));
      break;
    case 'turn': inline.push(' vers ', numberField(`${key}.heading`, action.heading, heading => set({ ...action, heading }), { min: -360, max: 360, step: 15, label: 'Cap (°)' }), '°'); break;
    case 'look': inline.push(' ', numberField(`${key}.yaw`, action.yaw, yaw => set({ ...action, yaw }), { min: -180, max: 180, step: 5, label: 'Gauche / droite (°)' }), '° ', numberField(`${key}.pitch`, action.pitch, pitch => set({ ...action, pitch }), { min: -90, max: 90, step: 5, label: 'Haut / bas (°)' }), '°'); break;
    case 'head': inline.push(select(`${key}.direction`, [['up', 'lever'], ['down', 'baisser']], action.direction, direction => set({ ...action, direction: direction as 'up' | 'down' }), 'Sens')); break;
    case 'jump': inline.push(' force ', numberField(`${key}.power`, action.power, power => set({ ...action, power: Math.max(0, Math.min(1, power)) }), { min: 0, max: 1, step: 0.1, label: 'Force (0 à 1)' })); break;
    case 'lamp': inline.push(select(`${key}.on`, [['on', 'allumer'], ['off', 'éteindre']], action.on ? 'on' : 'off', value => set({ ...action, on: value === 'on' }), 'Lampe')); break;
    case 'straitjacket': inline.push(select(`${key}.on`, [['off', 'retirée (bras et pince rendus)'], ['on', 'remise']], action.on ? 'on' : 'off', value => set({ ...action, on: value === 'on' }), 'Camisole')); break;
    case 'jacket-tug': inline.push(select(`${key}.hard`, [['off', 'en vain'], ['on', 'à fond']], action.hard ? 'on' : 'off', value => set({ ...action, hard: value === 'on' }), 'Force'));
      inline.push(' par ', select(`${key}.entity`, [['', '(rien, seule)'], ...room.entities.filter(item => item.importedModel || item.id === action.entity).map(item => [item.id, item.label] as const)], action.entity, entity => set({ ...action, entity, part: entity ? action.part || 'pince' : '' }), 'Tirée par'));
      if (action.entity) inline.push(' pièce ', textField(`${key}.part`, action.part, part => { if (part) set({ ...action, part }); }, { label: 'Pièce du modèle (Meshs › liaisons)', max: 64 }));
      break;
    case 'jacket-drop': inline.push(' dans ', select(`${key}.into`, [['', '(simplement lâchée)'], ...room.entities.map(item => [item.id, item.label] as const)], action.into, into => set({ ...action, into }), 'Lancée dans'), ' posée à ', numberField(`${key}.rest`, action.rest, rest => set({ ...action, rest: Math.max(0, rest) }), { min: 0, max: 50, step: 0.05, label: 'Hauteur où elle se pose (0 : elle disparaît)' }), ' m'); break;
    case 'arms': inline.push(select(`${key}.out`, [['on', 'sortir'], ['off', 'ranger']], action.out ? 'on' : 'off', value => set({ ...action, out: value === 'on' }), 'Bras')); break;
    case 'jacket-take':
      inline.push(' par ', ...targetField(context, 'entity', action.entity, room.entities.filter(item => item.importedModel), target => set({ ...action, entity: target.id }), target => (target.importedModel ? undefined : 'pas un modèle articulé')),
        ' pièce ', textField(`${key}.part`, action.part, part => { if (part) set({ ...action, part }); }, { label: 'Pièce du modèle (Meshs › liaisons)', max: 64 }));
      break;
    case 'carried':
      inline.push(' jusqu’au cap ', numberField(`${key}.heading`, action.heading, heading => set({ ...action, heading }), { min: -360, max: 360, step: 15, label: 'Cap (°)' }), '° en ',
        numberField(`${key}.seconds`, action.seconds, seconds => set({ ...action, seconds: Math.max(0.1, seconds) }), { min: 0.1, max: 30, step: 0.1, label: 'Durée (s)' }), ' s autour de x ',
        numberField(`${key}.ax`, action.about[0], x => set({ ...action, about: [x, action.about[1]] }), { min: -100, max: 100, step: 0.05, label: 'X (m)' }), ' z ',
        numberField(`${key}.az`, action.about[1], z => set({ ...action, about: [action.about[0], z] }), { min: -100, max: 100, step: 0.05, label: 'Z (m)' }),
        select(`${key}.centre`, [['off', 'sans le recentrer'], ['on', 'en le recentrant sur ce point']], action.centre ? 'on' : 'off', value => set({ ...action, centre: value === 'on' }), 'Recentrer'));
      break;
    case 'interact':
      inline.push(...targetField(context, 'entity', action.entity, room.entities.filter(item => item.mechanism), target => set({ ...action, entity: target.id }), target => (target.mechanism ? undefined : 'rien à actionner')));
      break;
    case 'react': inline.push(select(`${key}.mood`, animationMoods.map(mood => [mood, robotMoodWords[mood]] as const), action.mood, mood => set({ ...action, mood: mood as (typeof animationMoods)[number] }), 'Réaction')); break;
    case 'gesture': {
      const known = gestures.some(gesture => gesture.id === action.gesture);
      inline.push(select(`${key}.gesture`, [...gestures.map(gesture => [gesture.id, gesture.label] as const), ...(known ? [] : [[action.gesture, `${action.gesture} (absent)`] as const])], action.gesture, gesture => set({ ...action, gesture }), 'Geste de R-01'));
      break;
    }
    default: break;
  }
  if (action.do === 'goto' || action.do === 'turn') {
    inline.push(select(`${key}.otherwise`, [['continue', 'si bloqué : continuer'], ['stop', 'si bloqué : arrêter la réaction']], action.otherwise, otherwise => set({ ...action, otherwise: otherwise as 'continue' | 'stop' }), 'Si R-01 n’y arrive pas'));
  }
  below.push(el('p', { class: 'rx-note', text: 'R-01 agit par ses vraies capacités (jamais téléporté) ; le joueur ne peut pas passer ce moment avec Entrée.' }));
  return { inline, below };
}

