import { replaceItem, updateTrack } from '../../content/animation/edit';
import { robotActionLabels } from '../../content/animation/words';
import { animationMoods, type AnimationTrack, type RobotAction } from '../../content/animation/schema';
import { ports } from '../../content/room';
import { el } from '../dom';
import { checkField, numberField, selectField, textField, vectorInput } from './fields';
import { easings, easingLabels } from '../../content/animation/easing';
import type { Workbench } from './workbench';

/**
 * Actions of R-01 in an animation: their names, a sensible first value for each, and their
 * fields. Shared by the inspector (the selected action) and the pane « Robot » (all of them).
 */
export const ROBOT_LABELS: Record<RobotAction['do'], string> = robotActionLabels;
export const ROBOT_HINTS: Record<RobotAction['do'], string> = {
  goto: 'Le robot roule jusqu’à un point du sol, comme en jeu (il contourne ce qu’il peut, s’arrête devant ce qui le bloque).',
  turn: 'Le robot pivote sur place jusqu’au cap demandé.',
  look: 'La tête tourne sans que le corps bouge.',
  head: 'La tête monte ou descend d’un ou plusieurs crans.',
  jump: 'Un saut, avec ou sans charge.',
  lamp: 'Allume ou éteint la lampe frontale.',
  interact: 'Le robot actionne un objet à sa portée, comme le joueur avec E.',
  grip: 'La pince saisit ce qui est devant elle, ou pose ce qu’elle tient.',
  react: 'Une réaction visible : oui, non, surprise, victoire…',
  gesture: 'Un geste composé dans le volet « Robot » › Gestes (tête, cou, coque, chenilles). Visuel seulement : l’animation n’attend pas sa fin.',
  straitjacket: 'Retire la camisole d’un R-01 stagiaire (ses bras et sa pince reviennent) ou la remet. Le moment où d’autres robots la lui ôtent.',
  'jacket-tug': 'La camisole s’étire vers l’arrière, échappe à la pince au bout d’une seconde et revient d’un coup (le gag du premier essai). « À fond » : trois à-coups, deux fois plus loin ; « Camisole prise » la fait alors céder d’un coup.',
  'jacket-take': 'La camisole est prise par une pièce d’un modèle articulé (une pince) : elle la suit, R-01 retrouve ses bras et sa pince.',
  'jacket-drop': 'La camisole tenue est lâchée : elle tombe en gardant son élan, puis reste au fond du bac à la hauteur choisie (0 : elle tombe et disparaît). « Lancée dans » un objet : elle y va en cloche, en tournant sur elle-même.',
  arms: 'R-01 sort ses bras, ou les range, comme le joueur avec R. Sans effet avec la camisole.',
  carried: 'R-01 tourne avec ce qui le porte (un plateau tournant) : son cap tourne jusqu’au cap demandé (par le plus court) et sa place tourne autour d’un point, sans rouler. Mêmes durée et courbe que la rotation du plateau.',
};

const models = (bench: Workbench) => (bench.room()?.entities ?? []).filter(entity => entity.importedModel);
export const MOODS: Record<typeof animationMoods[number], string> = {
  yes: 'Oui', no: 'Non', answer: 'Réponse', wrong: 'Erreur', surprise: 'Surprise', victory: 'Victoire',
  ghost: 'Fausse piste', grabbed: 'Objet saisi', discouraged: 'Découragé', bump: 'Choc', proud: 'Fier',
  reach: 'Hors de portée', boot: 'Démarrage', relief: 'Soulagé', curious: 'Curieux', fear: 'Peur',
};

type RobotTrack = Extract<AnimationTrack, { type: 'robot' }>;

const interactive = (bench: Workbench) => (bench.room()?.entities ?? []).filter(entity => entity.mechanism && ports[entity.mechanism.type].interactive);

/** What a new action of this kind starts with, or why it cannot be made in this room. */
export function defaultAction(bench: Workbench, kind: RobotAction['do'], t: number): RobotAction | string {
  switch (kind) {
    case 'goto': { const start = bench.robotStart().position; return { t, do: 'goto', to: [start[0], start[2]], timeout: 12, otherwise: 'continue' }; }
    case 'turn': return { t, do: 'turn', heading: 90, timeout: 6, otherwise: 'continue' };
    case 'look': return { t, do: 'look', yaw: 0, pitch: 0 };
    case 'head': return { t, do: 'head', direction: 'up', steps: 1 };
    case 'jump': return { t, do: 'jump', power: 0 };
    case 'lamp': return { t, do: 'lamp', on: true };
    case 'interact': { const usable = interactive(bench); const target = bench.selected().find(entity => usable.includes(entity)) ?? usable[0]; return target ? { t, do: 'interact', entity: target.id } : 'Aucun objet du niveau ne s’actionne.'; }
    case 'grip': return { t, do: 'grip' };
    case 'react': return { t, do: 'react', mood: 'yes' };
    case 'gesture': { const first = bench.animations().gestures?.[0]; return first ? { t, do: 'gesture', gesture: first.id } : 'Composez d’abord un geste : volet « Robot » › Gestes › Nouveau geste.'; }
    case 'straitjacket': return { t, do: 'straitjacket', on: false };
    case 'jacket-tug': return { t, do: 'jacket-tug', hard: false, entity: '', part: '' };
    case 'jacket-take': { const model = models(bench)[0]; return model ? { t, do: 'jacket-take', entity: model.id, part: 'pince' } : 'Posez d’abord un modèle articulé (Meshs › Publier) : sa pièce tiendra la camisole.'; }
    case 'jacket-drop': return { t, do: 'jacket-drop', rest: 0, into: '' };
    case 'arms': return { t, do: 'arms', out: true };
    case 'carried': { const start = bench.robotStart().position; return { t, do: 'carried', heading: 180, seconds: 2, ease: 'ease-in-out', about: [start[0], start[2]], centre: false }; }
  }
}

export const otherwiseField = (key: string, value: 'continue' | 'stop', change: (value: 'continue' | 'stop') => void, locked: boolean) =>
  selectField(key, 'Après le délai', value, [['continue', 'Continuer'], ['stop', 'Arrêter l’animation']], change, 'Ce que fait l’animation quand l’attente dépasse son délai maximal.', locked);

/** One short line saying what an action does, with its values (lists, tooltips). */
export function actionSummary(bench: Workbench, action: RobotAction): string {
  switch (action.do) {
    case 'goto': return `vers X ${action.to[0]} · Z ${action.to[1]} m`;
    case 'turn': return `cap ${action.heading}°`;
    case 'look': return `${action.yaw}° de côté, ${action.pitch}° en hauteur`;
    case 'head': return `${action.direction === 'up' ? 'monte' : 'baisse'} de ${action.steps} cran(s)`;
    case 'jump': return action.power ? `charge ${action.power}` : 'sans charge';
    case 'lamp': return action.on ? 'allumée' : 'éteinte';
    case 'interact': return `« ${bench.entityLabel(action.entity)} »`;
    case 'grip': return 'saisit ou pose';
    case 'react': return MOODS[action.mood];
    case 'gesture': return `« ${bench.animations().gestures?.find(gesture => gesture.id === action.gesture)?.label ?? `${action.gesture} (absent)`} »`;
    case 'straitjacket': return action.on ? 'remise' : 'retirée';
    case 'jacket-tug': return action.hard ? 'à fond' : 'essai raté';
    case 'jacket-take': return `prise par « ${bench.entityLabel(action.entity)} » (${action.part})`;
    case 'jacket-drop': return action.into ? `lancée dans « ${bench.entityLabel(action.into)} »` : action.rest ? `lâchée, posée à ${action.rest} m` : 'lâchée';
    case 'arms': return action.out ? 'sortis' : 'rangés';
    case 'carried': return `tourne jusqu’au cap ${action.heading}° en ${action.seconds} s autour de X ${action.about[0]} · Z ${action.about[1]}`;
  }
}

/**
 * Fields of the action `index` of a robot track, appended to `box`. `prefix` keeps the field
 * keys apart when several actions are shown at once (the focus is restored by key).
 */
export function actionFields(bench: Workbench, box: HTMLElement, track: RobotTrack, index: number, locked: boolean, prefix = 'item') {
  const action = track.actions[index]!;
  const set = (next: RobotAction) => bench.changeClip(current => updateTrack(current, track.id, item => replaceItem(item, index, next)));
  box.append(selectField(`${prefix}.do`, 'Action', action.do, Object.entries(ROBOT_LABELS) as [RobotAction['do'], string][], kind => {
    const next = defaultAction(bench, kind, action.t);
    if (typeof next === 'string') { bench.report(next); bench.refresh(); } else set(next);
  }, 'Le robot utilise ses vraies capacités : il roule, tourne et saute comme en jeu, sans téléportation.', locked));
  switch (action.do) {
    case 'goto':
      box.append(
        el('label', { className: 'anim-field' }, el('span', {}, 'Point au sol X, Z (m)'), vectorInput(`${prefix}.to`, action.to, { min: -100, max: 100, step: 0.1, disabled: locked }, to => set({ ...action, to: [to[0]!, to[1]!] }))),
        numberField(`${prefix}.timeout`, 'Délai maximal', action.timeout, { min: 0.5, max: 120, step: 0.5, unit: 's', disabled: locked }, timeout => set({ ...action, timeout })),
        otherwiseField(`${prefix}.otherwise`, action.otherwise, otherwise => set({ ...action, otherwise }), locked),
      );
      break;
    case 'turn':
      box.append(
        numberField(`${prefix}.heading`, 'Cap', action.heading, { min: -360, max: 360, step: 5, unit: '°', disabled: locked }, heading => set({ ...action, heading })),
        numberField(`${prefix}.timeout`, 'Délai maximal', action.timeout, { min: 0.5, max: 60, step: 0.5, unit: 's', disabled: locked }, timeout => set({ ...action, timeout })),
        otherwiseField(`${prefix}.otherwise`, action.otherwise, otherwise => set({ ...action, otherwise }), locked),
      );
      break;
    case 'look':
      box.append(
        numberField(`${prefix}.yaw`, 'Tête : gauche / droite', action.yaw, { min: -180, max: 180, step: 5, unit: '°', disabled: locked }, yaw => set({ ...action, yaw })),
        numberField(`${prefix}.pitch`, 'Tête : bas / haut', action.pitch, { min: -90, max: 90, step: 5, unit: '°', disabled: locked }, pitch => set({ ...action, pitch })),
      );
      break;
    case 'head':
      box.append(
        selectField(`${prefix}.direction`, 'Sens', action.direction, [['up', 'Monter'], ['down', 'Baisser']], direction => set({ ...action, direction }), '', locked),
        numberField(`${prefix}.steps`, 'Crans', action.steps, { min: 1, max: 12, step: 1, disabled: locked }, steps => set({ ...action, steps: Math.round(steps) })),
      );
      break;
    case 'jump': box.append(numberField(`${prefix}.power`, 'Charge du saut', action.power, { min: 0, max: 1, step: 0.05, disabled: locked }, power => set({ ...action, power }))); break;
    case 'lamp': box.append(checkField(`${prefix}.on`, 'Lampe allumée', action.on, on => set({ ...action, on }), '', locked)); break;
    case 'interact': box.append(selectField(`${prefix}.entity`, 'Objet actionné', action.entity, interactive(bench).map(entity => [entity.id, entity.label] as const), entity => set({ ...action, entity }), 'Le robot doit être à portée, comme le joueur.', locked)); break;
    case 'react': box.append(selectField(`${prefix}.mood`, 'Réaction', action.mood, Object.entries(MOODS) as [typeof action.mood, string][], mood => { set({ ...action, mood }); bench.previewMood(mood); }, '', locked)); break;
    case 'gesture': {
      const gestures = bench.animations().gestures ?? [];
      const known = gestures.some(gesture => gesture.id === action.gesture);
      const items = [...gestures.map(gesture => [gesture.id, gesture.label] as const), ...(known ? [] : [[action.gesture, `${action.gesture} (absent)`] as const])];
      box.append(selectField(`${prefix}.gesture`, 'Geste', action.gesture, items, gesture => set({ ...action, gesture }), known ? '' : 'Ce geste n’existe plus : l’action ne fait rien.', locked));
      break;
    }
    case 'straitjacket':
      box.append(selectField(`${prefix}.on`, 'Camisole', action.on ? 'on' : 'off', [['off', 'Retirée (bras libres)'], ['on', 'Remise']], value => set({ ...action, on: value === 'on' }),
        'Sans effet sur un R-01 qui n’est pas stagiaire (Réglages du robot).', locked));
      break;
    case 'jacket-take': {
      const items = models(bench).map(entity => [entity.id, entity.label] as const);
      const known = items.some(([id]) => id === action.entity);
      box.append(
        selectField(`${prefix}.entity`, 'Prise par', action.entity, known ? items : [...items, [action.entity, `${action.entity} (absent)`] as const], entity => set({ ...action, entity }), 'Le modèle articulé dont une pièce tient la camisole.', locked),
        textField(`${prefix}.part`, 'Pièce (Meshs › liaisons)', action.part, 64, part => { if (part) set({ ...action, part }); }, locked),
      );
      break;
    }
    case 'jacket-tug': box.append(checkField(`${prefix}.hard`, 'Tirée à fond', action.hard, hard => set({ ...action, hard }), 'Elle s’étire deux fois plus, en trois à-coups ; prise à ce moment-là, elle cède d’un coup.', locked),
        selectField(`${prefix}.entity`, 'Tirée par', action.entity, [['', '(rien : elle s’étire seule)'], ...models(bench).map(entity => [entity.id, entity.label] as const), ...(!action.entity || models(bench).some(({ id }) => id === action.entity) ? [] : [[action.entity, `${action.entity} (absent)`] as const])], entity => set({ ...action, entity, part: entity ? action.part || 'pince' : '' }), 'Le modèle articulé dont une pièce la tire : le tissu suit exactement cette pièce.', locked),
        ...(action.entity ? [textField(`${prefix}.part`, 'Pièce (Meshs › liaisons)', action.part, 64, part => { if (part) set({ ...action, part }); }, locked)] : [])); break;
    case 'jacket-drop': {
      const items = (bench.room()?.entities ?? []).map(entity => [entity.id, entity.label] as const);
      const known = !action.into || items.some(([id]) => id === action.into);
      box.append(
        selectField(`${prefix}.into`, 'Lancée dans', action.into, [['', '(simplement lâchée)'], ...items, ...(known ? [] : [[action.into, `${action.into} (absent)`] as const])], into => set({ ...action, into }), 'Elle y va en cloche, d’où qu’elle parte.', locked),
      );
      box.append(numberField(`${prefix}.rest`, 'Se pose à (0 : disparaît)', action.rest, { min: 0, max: 50, step: 0.05, unit: 'm', disabled: locked }, rest => set({ ...action, rest })));
      break;
    }
    case 'arms': box.append(checkField(`${prefix}.out`, 'Bras sortis', action.out, out => set({ ...action, out }), '', locked)); break;
    case 'carried':
      box.append(
        numberField(`${prefix}.heading`, 'Cap d’arrivée', action.heading, { min: -360, max: 360, step: 5, unit: '°', disabled: locked }, heading => set({ ...action, heading })),
        numberField(`${prefix}.seconds`, 'Durée', action.seconds, { min: 0.1, max: 30, step: 0.1, unit: 's', disabled: locked }, seconds => set({ ...action, seconds })),
        el('label', { className: 'anim-field' }, el('span', {}, 'Autour de X, Z (m)'), vectorInput(`${prefix}.about`, action.about, { min: -100, max: 100, step: 0.05, disabled: locked }, about => set({ ...action, about: [about[0]!, about[1]!] }))),
        selectField(`${prefix}.ease`, 'Courbe', action.ease, easings.map(item => [item, easingLabels[item]] as const), easeKind => set({ ...action, ease: easeKind }), 'La même que celle des clés du plateau.', locked),
        checkField(`${prefix}.centre`, 'Recentrer sur ce point', action.centre, centre => set({ ...action, centre }), 'R-01 glisse aussi jusqu’au point : des cales ou un plateau qui le mettent en place.', locked),
      );
      break;
    case 'grip': break;
  }
}
