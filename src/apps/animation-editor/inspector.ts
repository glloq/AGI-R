import { stepAt, stepsOf } from './steps';
import { stepHead, stepSettings } from './step-inspector';
import { stepTarget } from './step-edit';
import { robotBody } from './robot-body';
import { behaviour as findBehaviour, behaviours } from '../../content/animation/behaviours';
import { animationAdvice } from '../../content/animation/advice';
import type { Easing } from '../../content/animation/easing';
import {
  deleteItems, duplicateItems, duplicateTrack, moveItems, moveTrack, removeTracks, renameClip, replaceItem, resizeClip, reverseItems, scaleItems, setKeyComponent, setStagger, setTargets,
  partTrack, timedItems, trackTitle, updateTrack,
} from '../../content/animation/edit';
import { plainSolid } from '../../content/animation/turning';
import { functionalOn, properties, propertyIds, type PropertyId } from '../../content/animation/properties';
import { animationCues, type AnimationClip, type AnimationEvent, type AnimationTrack, type Stagger } from '../../content/animation/schema';
import { characterOf } from '../../content/characters';
import { puppetOf } from '../../content/puppets';
import { signalKind, type Entity } from '../../content/room';
import { curveComponents, curveRange, trackCurves } from '../../runtime/animation/track-curves';
import { CurveFocus, curveGraph, type GraphPoint } from '../curve-graph';
import { button, el, hint } from '../dom';
import { DRAWN_OPTION, easeField, easeOptions } from './ease-field';
import { zPetVoices } from './voices';
import { checkField, keepFocus, numberField, numberInput, section, selectField, selectInput, textField, tidy, valueEditor, vectorInput } from './fields';
import { shotView } from '../../content/animation/camera-edit';
import { cameraViewFields } from './camera-fields';
import { limitsIn } from '../../content/mode-traits';
import { paramField } from './params';
import { MOODS, actionFields, otherwiseField } from './robot-actions';
import type { Panel, Workbench } from './workbench';

const TRACK_TYPES: Record<AnimationTrack['type'], string> = {
  keys: 'Clés', behaviour: 'Comportement', signal: 'Signal', events: 'Événements', camera: 'Caméra', robot: 'Robot R-01', sub: 'Sous-séquence',
};
const SLIME_MOVES: ReadonlySet<string> = new Set(['motion.offset', 'transform.rotation', 'transform.scale', 'visible']);

export const EVENT_LABELS: Record<AnimationEvent['do'], string> = {
  sound: 'Jouer un son', play: 'Lancer une animation', stop: 'Arrêter une animation', pause: 'Mettre en pause une animation', resume: 'Reprendre une animation',
  reset: 'Remettre une animation au début', react: 'Réaction du robot', voice: 'Faire parler un Z-PET', wait: 'Attendre un signal', 'wait-clip': 'Attendre la fin d’une animation',
};
const TURNS = [['raw', 'Angles tels quels (plusieurs tours possibles)'], ['short', 'Plus court chemin'], ['cw', 'Sens horaire'], ['ccw', 'Sens antihoraire'], ['slerp', 'Rotation combinée des trois axes']] as const;
const ID = /^[a-z][a-z0-9-]{0,63}$/;
/** Colours of the curves of a track: one value, or X (red), Y (green), Z (blue). */
const CURVE_COLOURS = { one: '#d7a464', axes: ['#e57b7b', '#8fd47a', '#6fb7e8'] } as const;

/** A text field that may be left empty (then the value is absent). */
function optionalText(key: string, label: string, value: string | undefined, max: number, change: (value: string | undefined) => void, disabled = false, title = '') {
  const input = el('input', { type: 'text', value: value ?? '', maxLength: max, disabled });
  input.dataset.key = key;
  input.onchange = () => change(input.value.trim() || undefined);
  return el('label', { className: 'anim-field', title }, el('span', {}, label), input);
}
const without = <T extends object, K extends keyof T>(value: T, key: K): T => {
  const rest = { ...value };
  delete rest[key];
  return rest;
};
const row = (...children: (Node | string)[]) => el('div', { className: 'anim-row' }, ...children);

/**
 * Right panel of the mode « Animer »: what the selected objects can animate (from the registry
 * of properties), then the settings of the open clip, of the active track and of the selected
 * item. Nothing is written for one property or one behaviour: fields come from their definitions.
 */
export function mountInspector(root: HTMLElement, bench: Workbench): Panel & { body(group: string): boolean } {
  /** The one component shown on the curves of a track (undefined: all). */
  let curveSolo: { track: string; component: number } | undefined;
  /** « Étirer le contenu » when the duration changes. */
  let stretch = false;
  let factor = 2;
  /** The parts of the body of a character, as the author folds them (« Personnages »). */
  const bodyFolds = new Map<string, boolean>();
  /** « Plus de réglages » of the animation, as the author left it (undefined: open when used). */
  let clipMore: boolean | undefined;

  /** The settings of a behaviour's track beside « Comportements », as the author left them there. */
  let trackMore = false;

  /** The settings of the whole object under its joints, as the author left them. */
  let selectionMore = false;

  function selectionSection(clip: AnimationClip | undefined) {
    // In « Personnages », R-01 is himself, not the capsule he starts from (docs/238).
    if (bench.robotVisit) return section('Animer R-01', hint('Sa tête, ses bras et ses jambes s’animent sous la vue : « Actions » pour ce qu’il fait, « Gestes de R-01 » pour ses pièces une à une.'));
    const own = bench.step && clip ? bench.entity(stepTarget(clip) ?? '') : undefined;
    const entities = own ? [own] : bench.selected();
    if (!entities.length) return section('Animer la sélection', hint('Sélectionnez un ou plusieurs objets dans la vue : leurs propriétés animables s’affichent ici.'));
    const room = bench.room()!;
    const linked = new Set(room.links.map(link => link.to));
    const box = section(own ? 'Sa pose' : entities.length === 1 ? `Animer « ${entities[0]!.label} »` : `Animer ${entities.length} objets`);
    box.dataset.animSelection = '';
    if (!clip) box.append(hint('Ouvrez ou créez une animation (panneau du milieu) pour poser des clés.'));
    // What cannot be animated on this selection is not listed among the rest (ANIMER-1, docs/103):
    // it waits, folded, at the bottom, each line keeping its reason as a tooltip.
    const off = el('details', { className: 'anim-off' });
    off.dataset.animOff = '';
    const offList = el('div', { className: 'anim-off-list' });
    // FINITION-9: an articulated character shows its gestures and joints first; its place, colour
    // and visibility wait below, folded until the author opens them.
    const joints = entities.length === 1 ? articulations(entities[0]!, clip) : undefined;
    const character = entities.length === 1 && !own && !bench.characterVisit && characterOf(entities[0]!) ? entities[0]! : undefined;
    if (character) {
      const go = button('Ses mouvements dans Personnages ›', () => bench.openLogic({ at: 'character', entity: character.id }), 'Son caractère, ses humeurs et tous ses mouvements, un par un');
      go.classList.add('link-button');
      go.dataset.openCharacter = character.id;
      box.append(go);
    }
    const rest = joints ? el('details', { className: 'anim-more' }) : box;
    if (joints) {
      rest.dataset.animSelectionMore = '';
      (rest as HTMLDetailsElement).open = selectionMore;
      rest.append(el('summary', { title: 'Déplacer, tourner, agrandir, colorer ou cacher l’objet entier' }, 'L’objet entier : place, couleur, visibilité'));
      rest.ontoggle = () => { selectionMore = (rest as HTMLDetailsElement).open; };
      box.append(joints, rest);
    }
    for (const id of propertyIds) {
      const property = properties[id];
      // A model part needs the name of the part: it is set from its own track.
      if (id === 'model.part') continue;
      const refusals = entities.map(entity => property.unavailable(entity, linked.has(entity.id)) ?? (entity.slime && !SLIME_MOVES.has(id) ? 'Un slime est dessiné par le jeu : son animation le déplace, le tourne, change sa taille ou le cache.' : undefined));
      const accepted = entities.filter((_, index) => refusals[index] === undefined);
      const line = el('div', { className: 'anim-prop' });
      line.dataset.animProperty = id;
      const name = el('span', { className: 'anim-prop-name', title: property.description }, property.unit ? `${property.label} (${property.unit})` : property.label);
      if (!accepted.length) {
        line.classList.add('is-off');
        line.title = refusals.find(reason => reason !== undefined) ?? '';
        line.append(name, el('small', {}, 'indisponible'));
        offList.append(line);
        continue;
      }
      const first = accepted[0]!;
      const ids = accepted.map(entity => entity.id);
      if (functionalOn(id, first) || (id === 'transform.rotation' && plainSolid(first))) name.append(el('small', { className: 'anim-badge', title: 'Simulé : collisions, capteurs et énigmes en dépendent.' }, 'simulé'));
      if (accepted.some(entity => bench.held(entity.id, id))) name.append(el('small', { className: 'anim-badge is-held', title: 'Pose non enregistrée : « Poser une clé » l’écrit.' }, 'pose'));
      const editor = valueEditor(`sel.${id}`, property, bench.valueOf(first.id, id), value => bench.keyValue(ids, id, value), !clip);
      const key = button('◆', () => bench.keyValue(ids, id, bench.valueOf(first.id, id)), 'Poser une clé de cette valeur à la tête de lecture');
      key.className = 'anim-key';
      key.disabled = !clip;
      key.dataset.animKeyValue = id;
      line.append(name, editor, key);
      if (accepted.length < entities.length) line.append(el('small', { title: refusals.find(reason => reason !== undefined) ?? '' }, `${accepted.length}/${entities.length}`));
      rest.append(line);
    }
    if (offList.childElementCount) {
      off.append(el('summary', { title: 'Propriétés que cette sélection ne peut pas animer (survoler une ligne pour la raison)' }, `Non animable ici (${offList.childElementCount})`), offList);
      box.append(off);
    }
    return box;
  }

  /**
   * Curseurs d'articulations (lot AR-3, greg 2026-12-18, docs/105): one slider per moving part of
   * the selected model, from its min to its max as set in Meshs. Released, it writes a key of
   * that part at the play head (its « Pièce articulée » track is made when missing); ◆ « Toute la
   * pose » keys every part where its slider stands. The tracks stay ordinary tracks of the clip.
   */
  /** « Personnages »: which step the sliders set. */
  function poseTitle(clip: AnimationClip | undefined) {
    const steps = clip ? stepsOf(clip) : [], at = stepAt(steps, bench.time());
    return at >= 0 ? `Étape ${at + 1} sur ${steps.length} : sa pose` : `Sa pose à ${tidy(Math.round(bench.time() * 100) / 100).replace('.', ',')} s`;
  }
  /** « Corps, penche » under « Corps »: « Penche ». */
  const shortJoint = (name: string, group: string | undefined) => { const rest = group && name.startsWith(`${group}, `) ? name.slice(group.length + 2) : undefined; return rest ? rest[0]!.toUpperCase() + rest.slice(1) : name; };
  function articulations(entity: Entity, clip: AnimationClip | undefined) {
    const joints = (bench.modelMotions(entity) ?? []).filter(motion => motion.kind === 'part' && motion.range);
    if (!joints.length) return undefined;
    const box = el('div', { className: 'anim-joints' });
    box.dataset.animJoints = entity.id;
    const alone = bench.characterVisit;
    let groups = 0;
    box.append(alone ? el('div', { className: 'anim-sub', title: 'Chaque curseur relâché pose une clé à la tête de lecture de la timeline' }, poseTitle(clip)) : el('div', { className: 'anim-sub' }, `Articulations (${joints.length})`));
    if (!clip) box.append(hint('Ouvrez ou créez une animation : chaque curseur relâché pose une clé à la tête de lecture.'));
    const puppet = puppetOf(entity);
    if (puppet && !bench.step && (!alone || clip)) {
      const pick = selectInput('clerk.gesture', '', [['', 'Poser un geste tout fait…'], ...Object.entries(puppet.gestures).map(([gesture, { label, seconds }]) => [gesture, `${label} (${tidy(seconds)} s)`] as [string, string])],
        gesture => { if (gesture) void bench.layGesture(entity, gesture); });
      pick.title = clip ? 'Ses clés se posent à la tête de lecture ; elles se changent ensuite une à une' : 'En fait une nouvelle animation, dont les clés se changent une à une';
      pick.dataset.animGestures = '';
      box.append(el('div', { className: 'anim-row' }, pick));
    }
    const shares = new Map(joints.map(joint => [joint.id, bench.partShare(entity.id, joint.id)]));
    let group: string | undefined, part: HTMLElement = box;
    for (const joint of joints) {
      if (joint.group !== group) {
        const name = group = joint.group ?? '';
        if (alone) {
          // By part of the body, folded: the first ones are open.
          const used = groups < 2 && clip !== undefined;
          groups++;
          const fold = el('details', { className: 'anim-joint-fold', open: bodyFolds.get(name) ?? used }, el('summary', {}, name));
          fold.dataset.animJointFold = name;
          fold.querySelector('summary')!.onclick = () => { bodyFolds.set(name, !fold.open); };
          box.append(part = fold);
        } else box.append(el('div', { className: 'anim-joint-group' }, name));
      }
      const range = joint.range!;
      const fine = range.unit === 'm' ? 1000 : 1;
      const at = (share: number) => Math.round((range.from + (range.to - range.from) * share) * fine) / fine;
      const show = (share: number) => `${String(at(share)).replace('.', ',')} ${range.unit}`;
      // Its travel for this character (docs/238), inside that of its model.
      const [low, high] = (limitsIn(entity, clip?.mode)?.[joint.id] ?? [range.from, range.to]).map(value => (value - range.from) / (range.to - range.from)) as [number, number];
      const slider = el('input', { type: 'range', min: String(low), max: String(high), step: String(range.unit === 'm' ? 0.01 : Math.min(0.05, 1 / Math.max(1, Math.abs(range.to - range.from)))), value: String(shares.get(joint.id)) }) as HTMLInputElement;
      slider.disabled = !clip;
      slider.setAttribute('aria-label', `${joint.name ? `${joint.group}, ${joint.name}` : joint.id} : de ${range.from} à ${range.to} ${range.unit}`);
      slider.dataset.animJoint = joint.id;
      const reading = el('output', { className: 'anim-joint-value' }, show(Number(slider.value)));
      slider.oninput = () => {
        reading.textContent = show(Number(slider.value));
        shares.set(joint.id, Number(slider.value));
        bench.previewPart(entity.id, joint.id, Number(slider.value));
      };
      slider.onchange = () => { bench.keyParts(entity.id, new Map([[joint.id, Number(slider.value)]])); };
      const axis = range.axis.toUpperCase();
      const name = el('span', { className: 'anim-prop-name', title: joint.name ? joint.label : `${joint.label}. Réglé dans Meshs › Mouvement › Pièces mobiles.` }, joint.name ? shortJoint(joint.name, joint.group) : `${joint.id} · ${axis}`);
      // ◆ as on every other property (ANIMER-8); filled when the joint has a key at the play head.
      const track = clip ? partTrack(clip, entity.id, joint.id) : undefined;
      const keyed = track?.keys.some(key => Math.abs(key.t - bench.time()) < 1e-3) === true;
      const key = button('◆', () => { bench.keyParts(entity.id, new Map([[joint.id, shares.get(joint.id)!]])); }, keyed ? 'Clé posée ici : clic pour la remplacer par la position du curseur' : 'Poser une clé de cette articulation à la tête de lecture');
      key.className = `anim-key${keyed ? ' is-keyed' : ''}`;
      key.disabled = !clip;
      key.dataset.animJointKey = joint.id;
      const line = el('div', { className: 'anim-prop anim-joint' }, name, slider, reading, key);
      line.dataset.animJointLine = joint.id;
      part.append(line);
    }
    const all = button('◆ Toute la pose', () => { bench.keyParts(entity.id, shares); }, 'Pose une clé de chaque articulation, là où est son curseur, à la tête de lecture');
    all.className = 'anim-key';
    all.disabled = !clip;
    all.dataset.animJointsKey = '';
    box.append(el('div', { className: 'anim-row' }, all));
    return box;
  }

  function clipSection(clip: AnimationClip) {
    const change = (patch: Partial<AnimationClip>, message?: string) => bench.changeClip(current => ({ ...current, ...patch }), message);
    const box = section('Animation');
    box.dataset.animClipSettings = '';
    const idField = textField('clip.id', 'Identifiant', clip.id, 64, next => {
      const room = bench.room();
      if (!room) return;
      if (!ID.test(next)) bench.report('Identifiant : minuscules, chiffres et tirets, en commençant par une lettre.');
      else if (bench.animations().clips.some(other => other.id === next)) bench.report(`L’identifiant « ${next} » est déjà pris.`);
      else if (bench.changeRoom(renameClip(room, clip.id, next), `Animation renommée « ${next} » : ses contrôleurs et événements suivent.`)) bench.openClip(next);
      else bench.refresh();
    });
    idField.title = 'Nom stable de l’animation dans les fichiers : contrôleurs, événements et sous-séquences le suivent quand il change.';
    // Essentials first; the rest waits in « Plus de réglages », open as soon as one of them is used.
    const more = el('details', { className: 'anim-more' });
    more.dataset.animClipMore = '';
    more.open = clipMore ?? Boolean(clip.folder || clip.speed !== 1 || clip.delay || clip.phase || clip.priority || clip.exclusive || clip.cinematic || clip.markers?.length);
    more.append(el('summary', {}, 'Plus de réglages'));
    more.ontoggle = () => { clipMore = more.open; };
    box.append(
      textField('clip.label', 'Nom', clip.label, 60, label => change({ label })),
      numberField('clip.duration', 'Durée', clip.duration, { min: 0.05, max: 600, step: 0.05, unit: 's' }, duration => bench.changeClip(current => resizeClip(current, duration, stretch))),
      checkField('clip.stretch', 'Étirer le contenu avec la durée', stretch, value => { stretch = value; }, 'Coché : clés et événements gardent leur place relative. Décoché : ce qui dépasse la nouvelle fin est coupé.'),
      selectField('clip.loop', 'Lecture', clip.loop, [['none', 'Une fois'], ['loop', 'En boucle'], ['ping-pong', 'Aller-retour']], loop => change({ loop })),
    );
    if (clip.loop !== 'none') {
      box.append(optionalNumber('clip.repeat', 'Répétitions (vide : sans fin)', clip.repeat, { min: 1, max: 9999, step: 1 }, repeat => bench.changeClip(current => (repeat === undefined ? without(current, 'repeat') : { ...current, repeat: Math.round(repeat) }))));
    }
    box.append(
      selectField('clip.end', 'À la fin', clip.end, [['hold', 'Garder la dernière pose'], ['reset', 'Revenir à l’état du niveau']], end => change({ end })),
      checkField('clip.autoplay', 'Démarre avec le niveau', clip.autoplay, autoplay => change({ autoplay })),
      more,
    );
    more.append(
      idField,
      optionalText('clip.folder', 'Dossier', clip.folder, 40, folder => bench.changeClip(current => (folder ? { ...current, folder } : without(current, 'folder'))), false, 'Dossier de la bibliothèque d’animations.'),
      numberField('clip.speed', 'Vitesse', clip.speed, { min: 0.05, max: 8, step: 0.05, unit: '×' }, speed => change({ speed })),
      numberField('clip.delay', 'Délai avant le départ', clip.delay, { min: 0, max: 600, step: 0.1, unit: 's' }, delay => change({ delay })),
      numberField('clip.phase', 'Décalage de départ', clip.phase, { min: 0, max: clip.duration, step: 0.05, unit: 's', title: 'Instant de l’animation où la lecture commence (désynchronise des copies).' }, phase => change({ phase })),
      numberField('clip.priority', 'Priorité', clip.priority, { min: -10, max: 10, step: 1, title: 'Deux animations sur la même propriété : la plus prioritaire l’emporte, puis la dernière lancée.' }, priority => change({ priority: Math.round(priority) })),
      optionalText('clip.exclusive', 'Groupe exclusif', clip.exclusive?.group, 64, group => {
        if (group !== undefined && !ID.test(group)) return bench.report('Groupe exclusif : minuscules, chiffres et tirets, en commençant par une lettre.');
        bench.changeClip(current => (group ? { ...current, exclusive: { group, policy: current.exclusive?.policy ?? 'interrupt' } } : without(current, 'exclusive')));
      }, false, 'Les animations d’un même groupe ne jouent jamais ensemble (ouverture et fermeture d’une porte).'),
    );
    if (clip.exclusive) {
      more.append(selectField('clip.policy', 'Si une autre joue', clip.exclusive.policy, [['interrupt', 'L’interrompre'], ['refuse', 'Refuser ce départ'], ['queue', 'Attendre sa fin']],
        policy => change({ exclusive: { ...clip.exclusive!, policy } })));
    }
    more.append(checkField('clip.cinematic', 'Cinématique', clip.cinematic !== undefined, on => bench.changeClip(current => (on ? { ...current, cinematic: { lock: 'move', skippable: true } } : without(current, 'cinematic'))),
      'Pendant sa lecture, les commandes du joueur sont verrouillées ; une piste « Caméra » cadre l’image.'));
    if (clip.cinematic) {
      more.append(
        selectField('clip.lock', 'Commandes du joueur', clip.cinematic.lock, [['none', 'Libres'], ['move', 'Déplacement et actions verrouillés'], ['all', 'Tout verrouillé (caméra comprise)']], lock => change({ cinematic: { ...clip.cinematic!, lock } })),
        checkField('clip.skippable', 'Peut être passée (Entrée)', clip.cinematic.skippable, skippable => change({ cinematic: { ...clip.cinematic!, skippable } })),
      );
    }
    // Markers: named instants the timeline snaps to, counted by « Valeur d’animation › Repères passés ».
    const markers = clip.markers ?? [];
    const list = el('div', { className: 'anim-list' });
    markers.forEach((marker, index) => {
      const setMarkers = (next: typeof markers) => bench.changeClip(current => (next.length ? { ...current, markers: [...next].sort((a, b) => a.t - b.t) } : without(current, 'markers')));
      const name = el('input', { type: 'text', value: marker.label, maxLength: 40 });
      name.dataset.key = `marker.${index}.label`;
      name.onchange = () => { if (name.value.trim()) setMarkers(markers.map((other, at) => (at === index ? { ...other, label: name.value.trim() } : other))); };
      list.append(row(
        numberInput(`marker.${index}.t`, marker.t, { min: 0, max: clip.duration, step: 0.05, title: 'Instant (s)' }, t => setMarkers(markers.map((other, at) => (at === index ? { ...other, t } : other)))),
        name,
        button('×', () => setMarkers(markers.filter((_, at) => at !== index)), 'Supprimer ce repère'),
      ));
    });
    const addMarker = button('Repère à la tête de lecture', () => {
      const t = Number(bench.time().toFixed(3));
      if (markers.some(marker => Math.abs(marker.t - t) < 1e-3)) return bench.report('Un repère existe déjà à cet instant.');
      bench.changeClip(current => ({ ...current, markers: [...markers, { t, label: `Repère ${markers.length + 1}` }].sort((a, b) => a.t - b.t) }));
    });
    addMarker.dataset.animAddMarker = '';
    addMarker.disabled = markers.length >= 32;
    more.append(el('div', { className: 'anim-sub' }, 'Repères'), list, addMarker);
    return box;
  }

  function optionalNumber(key: string, label: string, value: number | undefined, options: { min: number; max: number; step: number }, change: (value: number | undefined) => void) {
    const input = el('input', { type: 'number', value: value === undefined ? '' : tidy(value), min: String(options.min), max: String(options.max), step: String(options.step) });
    input.dataset.key = key;
    input.onchange = () => change(input.value.trim() === '' || !Number.isFinite(input.valueAsNumber) ? undefined : Math.max(options.min, Math.min(options.max, input.valueAsNumber)));
    return el('label', { className: 'anim-field' }, el('span', {}, label), input);
  }

  function trackSection(clip: AnimationClip, track: AnimationTrack) {
    const locked = track.locked === true;
    const change = (next: (item: AnimationTrack) => AnimationTrack, message?: string) => bench.changeClip(current => updateTrack(current, track.id, next), message);
    const box = section(`Piste · ${TRACK_TYPES[track.type]}`);
    box.dataset.animTrackSettings = track.id;
    // FINITION-1 (docs/190): « Comportements » already shows the same period, levels and loop beside
    // its list; here they fold away instead of standing twice on the screen.
    if (track.type === 'behaviour' && bench.listed) {
      box.open = trackMore;
      box.ontoggle = () => { trackMore = box.open; };
      box.querySelector('summary')!.textContent = 'Tous les réglages de la piste';
    }
    // What an author changes most comes first; name, group, flags and order close the section.
    const organisation: HTMLElement[] = [];
    organisation.push(
      optionalText('track.label', 'Nom', track.label, 60, label => change(item => (label ? { ...item, label } : without(item, 'label'))), false, `Sans nom : « ${trackTitle(without(track, 'label'))} ».`),
      optionalText('track.group', 'Groupe', track.group, 40, group => change(item => (group ? { ...item, group } : without(item, 'group'))), false, 'Les pistes d’un même groupe se replient ensemble dans la timeline.'),
      row(
        checkField('track.enabled', 'Active', track.enabled, enabled => change(item => ({ ...item, enabled })), 'Décochée : la piste est gardée mais ne joue pas.'),
        checkField('track.solo', 'Solo', track.solo === true, solo => change(item => (solo ? { ...item, solo: true } : without(item, 'solo'))), 'Quand une animation a des pistes solo, elles seules jouent.'),
        checkField('track.locked', 'Verrouillée', locked, lock => change(item => (lock ? { ...item, locked: true } : without(item, 'locked'))), 'Une piste verrouillée ne se modifie plus.'),
      ),
    );
    const actions = row(
      button('Monter', () => bench.changeClip(current => moveTrack(current, track.id, -1)), 'À priorité égale dans une animation, la piste du bas l’emporte.'),
      button('Descendre', () => bench.changeClip(current => moveTrack(current, track.id, 1))),
      button('Dupliquer', () => {
        const copy = duplicateTrack(clip, track.id);
        if (!copy) return bench.report(track.type === 'camera' || track.type === 'robot' ? 'Une seule piste de ce type par animation.' : 'Cette animation a déjà le nombre maximal de pistes.');
        if (bench.changeClip(() => copy.clip)) bench.setTrack(copy.id);
      }),
      button('Supprimer', () => { if (bench.changeClip(current => removeTracks(current, new Set([track.id])), 'Piste supprimée (Ctrl+Z pour revenir).')) bench.setTrack(undefined); }),
    );
    actions.classList.add('anim-actions');
    organisation.push(actions);

    if (track.type === 'keys' || track.type === 'behaviour') {
      const property = properties[track.property];
      const room = bench.room()!;
      const linked = new Set(room.links.map(link => link.to));
      const accepts = (id: string) => { const entity = bench.entity(id); return entity !== undefined && property.unavailable(entity, linked.has(id)) === undefined; };
      const definition = track.type === 'behaviour' ? findBehaviour(track.behaviour) : undefined;
      if (track.type === 'behaviour') {
        const sameType = behaviours.filter(item => item.type === property.type);
        box.append(selectField('track.behaviour', 'Comportement', track.behaviour, sameType.map(item => [item.id, item.label] as const),
          id => change(item => (item.type === 'behaviour' ? { ...item, behaviour: id, params: {} } : item)), definition?.description ?? '', locked));
        if (definition) for (const param of definition.params) box.append(paramField(bench, track, param, locked));
      }
      box.append(el('p', { className: 'hint' }, `${property.label} — ${property.description}`));
      if (track.type === 'keys' && curveComponents(track)) box.append(curveBox(clip, track));
      // A solid that turns or vanishes at the picture keeps its obstacle: said here, where the track is set.
      for (const remark of animationAdvice(room, robotBody(room)).filter(item => item.clip === clip.id && item.track === track.id)) {
        const warning = el('p', { className: 'hint anim-warning' }, `${remark.text} ${remark.fix}`);
        warning.dataset.animTrackAdvice = remark.kind;
        box.append(warning);
      }
      const targets = el('div', { className: 'anim-list' });
      targets.dataset.animTargets = '';
      for (const id of track.targets) {
        const remove = button('×', () => bench.changeClip(current => setTargets(current, track.id, track.targets.filter(other => other !== id))), 'Retirer cette cible');
        remove.disabled = locked || track.targets.length < 2;
        targets.append(row(button(bench.entityLabel(id), () => bench.editor.select(id), 'Sélectionner dans la vue'), remove));
      }
      const selected = bench.selected().map(entity => entity.id);
      const fresh = selected.filter(id => !track.targets.includes(id) && accepts(id));
      const addSelection = button(`Ajouter la sélection (${fresh.length})`, () => bench.changeClip(current => setTargets(current, track.id, [...track.targets, ...fresh])), 'Les objets sélectionnés dans la vue suivent aussi cette piste.');
      addSelection.disabled = locked || !fresh.length;
      addSelection.dataset.animAddTargets = '';
      const replace = button('Remplacer par la sélection', () => bench.changeClip(current => setTargets(current, track.id, selected.filter(accepts))));
      replace.disabled = locked || !selected.some(accepts);
      box.append(el('div', { className: 'anim-sub' }, `Cibles (${track.targets.length})`), targets, row(addSelection, replace));

      if (track.type === 'behaviour') {
        const compatible = propertyIds.filter(id => properties[id].procedural && properties[id].type === property.type && id !== 'model.part' && track.targets.every(target => {
          const entity = bench.entity(target);
          return entity !== undefined && properties[id].unavailable(entity, linked.has(target)) === undefined;
        }));
        if (compatible.length > 1) {
          box.append(selectField<PropertyId>('track.property', 'Propriété', track.property, compatible.map(id => [id, properties[id].label] as const),
            next => change(item => (item.type === 'behaviour' ? { ...without(without(item, 'pivot'), 'blend'), property: next } : item)), '', locked));
        }
        box.append(
          numberField('track.start', 'Début', track.start, { min: 0, max: clip.duration, step: 0.05, unit: 's', disabled: locked }, start => change(item => (item.type === 'behaviour' ? { ...item, start, ...(item.end !== undefined ? { end: Math.max(start, item.end) } : {}) } : item))),
          optionalNumber('track.end', 'Fin (vide : fin de l’animation)', track.end, { min: track.start, max: clip.duration, step: 0.05 }, end => change(item => (item.type !== 'behaviour' ? item : end === undefined ? without(item, 'end') : { ...item, end }))),
        );
      }
      if (property.additive) {
        box.append(selectField('track.blend', 'Mélange', track.blend ?? 'replace', [['replace', 'Remplace les autres pistes'], ['add', 'S’ajoute aux autres pistes']],
          blend => change(item => (item.type !== 'keys' && item.type !== 'behaviour' ? item : blend === 'add' ? { ...item, blend } : without(item, 'blend'))), 'Une vibration ajoutée à un déplacement, par exemple.', locked));
      }
      if (track.type === 'keys' && track.property === 'transform.rotation') {
        box.append(selectField('track.turn', 'Sens de rotation', track.turn ?? 'raw', TURNS, turn => change(item => (item.type !== 'keys' ? item : turn === 'raw' ? without(item, 'turn') : { ...item, turn })), '', locked));
      }
      if (track.property === 'transform.rotation' || track.property === 'transform.scale') {
        box.append(el('label', { className: 'anim-field', title: 'Décalage du pivot par rapport au centre de l’objet, en mètres (une porte tourne autour de ses gonds).' }, el('span', {}, 'Pivot (m)'),
          vectorInput('track.pivot', track.pivot ?? [0, 0, 0], { min: -100, max: 100, step: 0.05, disabled: locked }, pivot => change(item => (item.type !== 'keys' && item.type !== 'behaviour' ? item
            : pivot.every(value => value === 0) ? without(item, 'pivot') : { ...item, pivot: pivot as [number, number, number] })))));
      }
      if (track.type === 'keys' && track.property === 'motion.offset') {
        box.append(selectField('track.path', 'Trajectoire', track.path ?? 'linear', [['linear', 'Segments droits'], ['smooth', 'Courbe lissée passant par les clés']],
          path => change(item => (item.type !== 'keys' ? item : path === 'smooth' ? { ...item, path } : without(item, 'path'))), '', locked));
      }
      if (track.property === 'model.part') {
        const setPart = (part: string) => change(item => (item.type === 'keys' || item.type === 'behaviour' ? { ...item, part } : item));
        const target = bench.entity(track.targets[0] ?? '');
        const motions = target ? bench.modelMotions(target) : undefined;
        if (motions?.length) {
          // The model's own parts and clips; a name it does not have (renamed, removed) is shown as such.
          const known = motions.some(motion => motion.id === track.part);
          const items: [string, string][] = [...motions.map(motion => [motion.id, motion.label] as [string, string]), ...(known || !track.part ? [] : [[track.part, `${track.part} (absent du modèle)`] as [string, string]])];
          box.append(selectField('track.part', 'Pièce ou clip du modèle', track.part ?? '', items, setPart, known ? '' : 'Le modèle n’a plus cette pièce : la piste ne fait rien.', locked));
        } else box.append(textField('track.part', 'Pièce ou clip du modèle', track.part ?? '', 64, setPart, locked));
      }
      // Collective settings: the targets of one track shifted in time.
      const stagger = track.stagger;
      const setShift = (next: Stagger | undefined) => bench.changeClip(current => setStagger(current, new Set([track.id]), next));
      box.append(el('div', { className: 'anim-sub' }, 'Décalage entre les cibles'),
        selectField('track.stagger', 'Répartition', stagger?.mode ?? 'none', [['none', 'Toutes ensemble'], ['fixed', 'Pas fixe (chenillard)'], ['progressive', 'Pas croissant'], ['alternate', 'Une sur deux'], ['random', 'Tirage déterministe']],
          mode => setShift(mode === 'none' ? undefined : { mode, step: stagger?.step || 0.2, ...(mode === 'random' ? { seed: stagger?.seed ?? 1 } : {}) }), 'L’ordre des cibles de la piste donne l’ordre du décalage.', locked));
      if (stagger) {
        box.append(numberField('track.step', 'Pas', stagger.step, { min: 0.01, max: 60, step: 0.05, unit: 's', disabled: locked }, step => setShift({ ...stagger, step })));
        if (stagger.mode === 'random') box.append(numberField('track.seed', 'Variante du tirage', stagger.seed ?? 1, { min: 0, max: 65535, step: 1, disabled: locked }, seed => setShift({ ...stagger, seed: Math.round(seed) })));
      }
    } else if (track.type === 'signal') {
      box.append(
        textField('track.channel', 'Nom du signal', track.channel, 64, channel => {
          if (!ID.test(channel)) return bench.report('Nom du signal : minuscules, chiffres et tirets, en commençant par une lettre.');
          change(item => (item.type === 'signal' ? { ...item, channel } : item));
        }, locked),
        selectField('track.kind', 'Type', track.kind, [['boolean', 'Oui / non'], ['number', 'Nombre']], kind => change(item => (item.type !== 'signal' ? item : {
          ...item, kind, keys: item.keys.map(key => ({ t: key.t, v: kind === 'boolean' ? (typeof key.v === 'number' ? key.v > 0 : key.v) : (typeof key.v === 'boolean' ? Number(key.v) : key.v) })),
        })), 'Lu par un bloc « État d’animation » ou « Valeur d’animation ».', locked),
      );
    } else if (track.type === 'camera') {
      box.append(selectField('track.camPath', 'Passage d’un plan au suivant', track.path, [['flow', 'Fluide, sans arrêt aux clés'], ['smooth', 'Courbe, arrêt à chaque clé'], ['linear', 'En ligne droite']], path => change(item => (item.type === 'camera' ? { ...item, path } : item)), '', locked));
    } else if (track.type === 'sub') {
      const others = bench.animations().clips.filter(other => other.id !== clip.id);
      box.append(
        selectField('track.clip', 'Animation jouée', track.clip, others.map(other => [other.id, other.label] as const), id => change(item => (item.type === 'sub' ? { ...item, clip: id } : item)), '', locked),
        numberField('track.at', 'Départ', track.at, { min: 0, max: clip.duration, step: 0.05, unit: 's', disabled: locked }, at => change(item => (item.type === 'sub' ? { ...item, at } : item))),
        numberField('track.subSpeed', 'Vitesse', track.speed, { min: 0.05, max: 8, step: 0.05, unit: '×', disabled: locked }, speed => change(item => (item.type === 'sub' ? { ...item, speed } : item))),
        numberField('track.subRepeat', 'Répétitions', track.repeat, { min: 1, max: 64, step: 1, disabled: locked }, repeat => change(item => (item.type === 'sub' ? { ...item, repeat: Math.round(repeat) } : item))),
      );
    }
    box.append(el('div', { className: 'anim-sub' }, 'Organisation'), ...organisation);
    return box;
  }

  /**
   * The curves of a keys track (docs/39 § 10.5): each number of its value over the clip's time, as
   * the engine plays it (arrivals, turns, smooth path), on a scale that fits its values. Each key
   * is a point on each curve: dragged up or down, it sets that number of the key (to the
   * property's step, Ctrl: a tenth of it, within its bounds), the curve following the pointer, and
   * is written when released (one undo step); Échap gives it back. ↑ ↓ change it by a step, ← →
   * go to the key before or after. A click on the graph moves the play head.
   */
  function curveBox(clip: AnimationClip, track: Extract<AnimationTrack, { type: 'keys' }>) {
    const property = properties[track.property];
    const locked = track.locked === true;
    const box = el('div', { className: 'anim-track-curves' });
    const curves = trackCurves(track, clip.duration);
    const count = curves.length;
    if (curveSolo && (curveSolo.track !== track.id || curveSolo.component >= count)) curveSolo = undefined;
    const solo = curveSolo?.component;
    const range = curveRange(curves, Math.max(property.step ?? 0.01, 0.05) * 5);
    const colour = (component: number) => (count === 1 ? CURVE_COLOURS.one : CURVE_COLOURS.axes[component]!);
    const names = count === 1 ? [property.label] : property.type === 'vec2' ? ['U', 'V'] : ['X', 'Y', 'Z'];
    const unit = property.unit ? ` ${property.unit}` : '';
    const picked = bench.selection().get(track.id);
    const valueOf = (v: unknown, component: number) => (typeof v === 'number' ? v : Array.isArray(v) ? Number(v[component] ?? 0) : 0);
    const choose = (at: number) => {
      bench.select(new Map([[track.id, new Set([at])]]), track.id);
      bench.seek(track.keys[at]!.t);
    };
    // This number of the key as the document has it now: the rest of the key stays.
    const write = (point: GraphPoint, v: number) => {
      const component = Number(point.curve);
      return bench.changeClip(current => updateTrack(current, track.id, other => {
        if (other.type !== 'keys' || !other.keys[point.key]) return other;
        return replaceItem(other, point.key, setKeyComponent(other.keys[point.key]!, other.property, component, v, true));
      }), `Clé à ${tidy(point.t)} s : ${count === 1 ? property.label.toLowerCase() : names[component]} à ${tidy(v)}${unit}.`);
    };
    const refusal = 'Piste verrouillée : déverrouillez-la pour changer ses clés.';
    const graph = curveGraph({
      span: clip.duration,
      label: `Courbes de la piste : ${names.join(', ')}, de ${tidy(range[0])} à ${tidy(range[1])}${unit}`,
      pointData: 'animTrackDot',
      zero: true,
      keys: track.keys.map((key, index) => ({ t: key.t, active: picked?.has(index) === true })),
      curves: curves.map(curve => ({ id: String(curve.component), colour: colour(curve.component), points: curve.points, range, faded: solo !== undefined && solo !== curve.component })),
      points: curves.filter(curve => solo === undefined || solo === curve.component).flatMap(curve => track.keys.map((key, index): GraphPoint => ({
        curve: String(curve.component), key: index, t: key.t, value: valueOf(key.v, curve.component), name: `${index}:${curve.component}`,
        label: `${names[curve.component]}, clé à ${tidy(key.t)} s`, text: v => `${tidy(v)}${unit}`, active: picked?.has(index) === true,
        ...(property.min !== undefined ? { min: property.min } : {}), ...(property.max !== undefined ? { max: property.max } : {}),
        ...(locked ? { locked: 'piste verrouillée' } : {}),
      }))),
      handlers: {
        propose: (point, raw, fine) => {
          const component = Number(point.curve);
          const next = valueOf(setKeyComponent(track.keys[point.key]!, track.property, component, raw, fine).v, component);
          const shown = { ...track, keys: track.keys.map((other, i) => (i === point.key ? setKeyComponent(other, track.property, component, next, true) : other)) };
          return { value: next, points: trackCurves(shown, clip.duration).find(item => item.component === component)?.points ?? [] };
        },
        commit: (point, v) => { choose(point.key); write(point, v); },
        choose: point => choose(point.key),
        cancel: () => { bench.report('Courbe : rien changé.'); bench.refresh(); },
        refused: () => bench.report(refusal),
        step: (point, direction, fine) => {
          const component = Number(point.curve);
          const step = ((property.step ?? 0.01) / (fine ? 10 : 1)) * direction;
          const next = valueOf(setKeyComponent(track.keys[point.key]!, track.property, component, point.value + step, fine).v, component);
          choose(point.key);
          if (next !== point.value) write(point, next);
          else bench.report(`${names[component]} : au bout de sa course.`);
        },
        move: (point, direction) => {
          const target = point.key + direction;
          if (target < 0 || target >= track.keys.length || track.keys[target]!.t > clip.duration) return;
          curveFocus.keep(`${target}:${point.curve}`);
          choose(target);
        },
        // One seek: it draws the inspector again, so scrubbing stays the timeline's.
        seek: seconds => bench.seek(seconds),
      },
    }, curveFocus);
    graph.svg.dataset.animTrackCurves = String(count);
    box.append(graph.element);
    if (count > 1) {
      const legend = el('div', { className: 'curve-graph-legend' });
      names.forEach((label, component) => {
        const chip = button(label, () => { curveSolo = solo === component ? undefined : { track: track.id, component }; bench.refresh(); }, `${label} : ${solo === component ? 'montrer toutes les courbes' : 'montrer cette courbe seule'}`);
        chip.dataset.animTrackCurve = String(component);
        chip.style.setProperty('--curve', colour(component));
        chip.setAttribute('aria-pressed', String(solo === component));
        legend.append(chip);
      });
      box.append(legend);
    }
    return box;
  }

  /** The key point that had the focus, given back after each render of the inspector. */
  const curveFocus = new CurveFocus('animTrackDot', () => root);

  /** Entities whose output is a yes/no signal (what an event may wait for). */
  const booleanSources = () => (bench.room()?.entities ?? []).filter(entity => entity.mechanism && signalKind(entity.mechanism) === 'boolean');
  const entityOptions = (entities: readonly { id: string; label: string }[]) => entities.map(entity => [entity.id, entity.label] as const);

  function defaultEvent(kind: AnimationEvent['do'], t: number, clip: AnimationClip): AnimationEvent | string {
    const other = bench.animations().clips.find(item => item.id !== clip.id);
    switch (kind) {
      case 'sound': return { t, do: 'sound', cue: 'click' };
      case 'react': return { t, do: 'react', mood: 'yes' };
      case 'voice': return { t, do: 'voice', says: 'hello' };
      case 'wait': {
        const source = bench.selected().find(entity => entity.mechanism && signalKind(entity.mechanism) === 'boolean') ?? booleanSources()[0];
        return source ? { t, do: 'wait', signal: source.id, value: true, otherwise: 'continue' } : 'Aucun objet du niveau n’émet de signal oui/non à attendre.';
      }
      case 'wait-clip': return other ? { t, do: 'wait-clip', clip: other.id, otherwise: 'continue' } : 'Il faut une autre animation à attendre.';
      default: return other ? { t, do: kind, clip: other.id } : 'Il faut une autre animation à commander.';
    }
  }

  function eventFields(box: HTMLElement, clip: AnimationClip, track: Extract<AnimationTrack, { type: 'events' }>, index: number, locked: boolean) {
    const event = track.events[index]!;
    const set = (next: AnimationEvent) => bench.changeClip(current => updateTrack(current, track.id, item => replaceItem(item, index, next)));
    const clips = bench.animations().clips.map(item => [item.id, item.label] as const);
    box.append(selectField('item.do', 'Action', event.do, Object.entries(EVENT_LABELS) as [AnimationEvent['do'], string][], kind => {
      const next = defaultEvent(kind, event.t, clip);
      if (typeof next === 'string') { bench.report(next); bench.refresh(); } else set(next);
    }, '', locked));
    switch (event.do) {
      case 'sound': box.append(selectField('item.cue', 'Son', event.cue, animationCues.map(cue => [cue, cue] as const), cue => set({ ...event, cue }), '', locked)); break;
      case 'voice': box.append(selectField('item.says', 'Il dit', event.says, zPetVoices, says => { set({ ...event, says }); bench.voice(says); }, 'La voix du Z-PET que cette animation bouge', locked)); break;
      case 'react': box.append(selectField('item.mood', 'Réaction', event.mood, Object.entries(MOODS) as [typeof event.mood, string][], mood => { set({ ...event, mood }); bench.previewMood(mood); }, '', locked)); break;
      case 'wait':
        box.append(
          selectField('item.signal', 'Signal attendu', event.signal, entityOptions(booleanSources()), signal => set({ ...event, signal }), 'L’animation reste à cet instant tant que le signal n’a pas la valeur demandée.', locked),
          selectField('item.value', 'Valeur', String(event.value), [['true', 'Oui (actif)'], ['false', 'Non (inactif)']], value => set({ ...event, value: value === 'true' }), '', locked),
          optionalNumber('item.timeout', 'Délai maximal (s, vide : aucun)', event.timeout, { min: 0.1, max: 600, step: 0.5 }, timeout => set(timeout === undefined ? without(event, 'timeout') : { ...event, timeout })),
          otherwiseField('item.otherwise', event.otherwise, otherwise => set({ ...event, otherwise }), locked),
        );
        break;
      case 'wait-clip':
        box.append(
          selectField('item.clip', 'Animation attendue', event.clip, clips, id => set({ ...event, clip: id }), '', locked),
          optionalNumber('item.timeout', 'Délai maximal (s, vide : aucun)', event.timeout, { min: 0.1, max: 600, step: 0.5 }, timeout => set(timeout === undefined ? without(event, 'timeout') : { ...event, timeout })),
          otherwiseField('item.otherwise', event.otherwise, otherwise => set({ ...event, otherwise }), locked),
        );
        break;
      default: box.append(selectField('item.clip', 'Animation', event.clip, clips, id => set({ ...event, clip: id }), '', locked));
    }
  }

  function itemSection(clip: AnimationClip) {
    const selection = bench.selection();
    const count = [...selection.values()].reduce((sum, items) => sum + items.size, 0);
    if (!count) return undefined;
    if (count > 1) {
      const box = section(`${count} éléments choisis`);
      box.dataset.animItems = '';
      // A curve drawn on one of the chosen keys can be given to them all (docs/227).
      const drawn = clip.tracks.flatMap(track => (track.type === 'keys' || track.type === 'signal' ? track.keys.filter((_, index) => selection.get(track.id)?.has(index)) : []))
        .map(key => key.ease).find(shape => typeof shape === 'object');
      const eases = selectInput<Easing | typeof DRAWN_OPTION | ''>('items.ease', '', [['', 'Interpolation…'], ...easeOptions, ...(drawn ? [[DRAWN_OPTION, 'Dessinée (celle d’une clé choisie)'] as const] : [])], choice => {
        const ease = choice === DRAWN_OPTION ? drawn : choice;
        if (!ease) return;
        bench.changeClip(current => ({ ...current, tracks: current.tracks.map(track => {
          const picked = selection.get(track.id);
          if (!picked || track.locked || (track.type !== 'keys' && track.type !== 'signal')) return track;
          if (track.type === 'keys' && properties[track.property].easings === 'step') return track;
          return { ...track, keys: track.keys.map((key, index) => (picked.has(index) ? { ...key, ease } : key)) } as AnimationTrack;
        }) }));
      });
      const stretchBy = numberInput('items.factor', factor, { min: 0.1, max: 10, step: 0.1, title: 'Facteur d’étirement' }, value => { factor = value; });
      box.append(
        row(
          button('Dupliquer', () => { const span = spanOf(clip); const copy = duplicateItems(clip, selection, span); if (bench.changeClip(() => copy.clip)) bench.select(copy.selection); }, 'Copie placée juste après les éléments choisis (Ctrl+D)'),
          button('Inverser', () => bench.changeClip(current => reverseItems(current, selection)), 'Joue les éléments choisis à l’envers dans leur intervalle'),
          button('Supprimer', () => { if (bench.changeClip(current => deleteItems(current, selection))) bench.select(new Map()); }, 'Suppr'),
        ),
        row(el('span', {}, 'Étirer ×'), stretchBy, button('Appliquer', () => bench.changeClip(current => scaleItems(current, selection, factor)), 'Écarte ou resserre les éléments autour du premier')),
        row(el('span', {}, 'Interpolation'), eases),
      );
      return box;
    }
    const [trackId, picked] = [...selection][0]!;
    const track = clip.tracks.find(item => item.id === trackId);
    const index = [...picked][0]!;
    const item = track ? timedItems(track)[index] : undefined;
    if (!track || !item) return undefined;
    const locked = track.locked === true;
    const box = section(track.type === 'keys' || track.type === 'signal' ? 'Clé' : track.type === 'camera' ? 'Plan de caméra' : track.type === 'robot' ? 'Action du robot' : track.type === 'events' ? 'Événement' : 'Bloc');
    box.dataset.animItem = '';
    box.append(numberField('item.t', 'Instant', item.t, { min: 0, max: clip.duration, step: 0.05, unit: 's', disabled: locked }, t => {
      const moved = moveItems(clip, selection, t - item.t);
      if (bench.changeClip(() => moved.clip)) bench.select(moved.selection, track.id);
    }));
    if (track.type === 'keys') {
      const key = track.keys[index]!;
      const property = properties[track.property];
      const set = (next: typeof key) => bench.changeClip(current => updateTrack(current, track.id, other => replaceItem(other, index, next)));
      box.append(el('label', { className: 'anim-field' }, el('span', {}, property.unit ? `Valeur (${property.unit})` : 'Valeur'),
        valueEditor('item.v', property, key.v, value => set({ ...key, v: (typeof value === 'object' ? [...value] : value) as typeof key.v }), locked)));
      if (property.easings === 'all') {
        box.append(easeField('item.ease', 'Arrivée à cette clé', key.ease ?? 'linear', ease => set({ ...key, ease }), bench.report, 'Comment la valeur passe de la clé précédente à celle-ci : le temps va vers la droite, la valeur monte.', locked || index === 0));
      }
    } else if (track.type === 'signal') {
      const key = track.keys[index]!;
      const set = (next: typeof key) => bench.changeClip(current => updateTrack(current, track.id, other => replaceItem(other, index, next)));
      if (track.kind === 'boolean') box.append(checkField('item.v', 'Signal actif', key.v === true, v => set({ ...key, v }), '', locked));
      else {
        box.append(
          numberField('item.v', 'Valeur', typeof key.v === 'number' ? key.v : 0, { min: -1e6, max: 1e6, step: 0.1, disabled: locked }, v => set({ ...key, v })),
          easeField('item.ease', 'Arrivée à cette clé', key.ease ?? 'step', ease => set({ ...key, ease }), bench.report, 'Comment le nombre passe de la clé précédente à celle-ci.', locked || index === 0),
        );
      }
    } else if (track.type === 'events') eventFields(box, clip, track, index, locked);
    else if (track.type === 'robot') actionFields(bench, box, track, index, locked);
    else if (track.type === 'camera') {
      const shot = track.shots[index]!;
      const set = (next: typeof shot) => bench.changeClip(current => updateTrack(current, track.id, other => replaceItem(other, index, next)));
      box.append(
        selectField('item.camera', 'Place de la caméra', shot.view ? '' : shot.camera, [
          ...(shot.view ? [['', 'Réglée à cette clé'] as const] : []), ...bench.animations().cameras.map(camera => [camera.id, `Celle de « ${camera.label} »`] as const),
        ], camera => { if (camera) set({ t: shot.t, camera, ...(shot.ease ? { ease: shot.ease } : {}) }); }, 'Une caméra du niveau prête sa place à cette clé. La déplacer ensuite ne change que cette clé.', locked),
        // Going through the keys without stopping leaves one choice: the move, or a cut.
        track.path === 'flow'
          ? checkField('item.cut', 'Coupe franche', shot.ease === 'step', cut => { const { ease: _ease, ...rest } = shot; void _ease; set(cut ? { ...rest, ease: 'step' } : rest); }, 'L’image saute à cette clé au lieu d’y aller.', locked || index === 0)
          : easeField('item.ease', 'Arrivée à ce plan', shot.ease ?? 'smoothstep', ease => set({ ...shot, ease }), bench.report, '« Palier » : coupe franche.', locked || index === 0),
      );
      const view = Math.abs(bench.time() - shot.t) < 1e-3 ? bench.filming.current() : shotView(bench.animations(), shot);
      // The settings are read and written with things where they are at this key.
      const there = () => { if (Math.abs(bench.time() - shot.t) > 1e-3) bench.seek(shot.t); };
      if (view) box.append(...cameraViewFields(bench, view, bench.filming.locate, (change, text) => { there(); bench.filming.change(change, text); }, () => { there(); bench.filming.pick(); }, locked));
    }
    if (track.type !== 'behaviour' && track.type !== 'sub') {
      const remove = button('Supprimer', () => { if (bench.changeClip(current => deleteItems(current, selection))) bench.select(new Map()); }, 'Suppr (le dernier élément d’une piste emporte la piste)');
      remove.disabled = locked;
      box.append(remove);
    }
    return box;
  }

  /** Seconds covered by the selected items, at least one snap step: where a duplicate lands. */
  function spanOf(clip: AnimationClip) {
    let low = Infinity;
    let high = -Infinity;
    for (const track of clip.tracks) {
      const picked = bench.selection().get(track.id);
      if (!picked) continue;
      timedItems(track).forEach((item, index) => { if (picked.has(index)) { low = Math.min(low, item.t); high = Math.max(high, item.t); } });
    }
    return Math.max(0.1, high - low + 0.1);
  }

  return {
    /** « Personnages »: the sliders of one part of the body alone, in sight; false: there are none to move now. */
    body(group) {
      if (!root.querySelector('[data-anim-joint]:enabled') || ![...root.querySelectorAll<HTMLElement>('[data-anim-joint-fold]')].some(fold => fold.dataset.animJointFold === group)) return false;
      for (const fold of root.querySelectorAll<HTMLDetailsElement>('[data-anim-joint-fold]')) { const name = fold.dataset.animJointFold!; bodyFolds.set(name, name === group); fold.open = name === group; }
      root.querySelector(`[data-anim-joint-fold="${CSS.escape(group)}"]`)!.scrollIntoView({ block: 'nearest' });
      return true;
    },
    render() {
      keepFocus(root, () => {
        root.replaceChildren();
        root.toggleAttribute('data-anim-by-steps', false);
        if (!bench.room()) {
          root.append(section('Test des animations', hint('Le niveau joue : le panneau du milieu suit l’état des animations et permet de forcer des signaux. « Éditer » rouvre les réglages.')));
          return;
        }
        const clip = bench.clip();
        if (bench.characterVisit) {
          const [entity] = bench.selected(), item = clip && itemSection(clip);
          const pose = clip && entity && articulations(entity, clip);
          if (item) root.append(item);
          if (pose) root.append(pose);
          return;
        }
        if (!clip && bench.step) { root.append(...stepHead(bench, bench.step, undefined)); return; }
        if (!clip) { root.append(selectionSection(clip)); return; }
        // What was just chosen in the timeline comes first, then the selected objects, then the animation.
        const step = bench.step;
        if (step) {
          root.toggleAttribute('data-anim-by-steps', true);
          root.append(...stepHead(bench, step, clip), ...(step.mode === 'edit' && step.time() !== undefined ? [selectionSection(clip)] : []), ...stepSettings(bench, step, clip));
          return;
        }
        const track = bench.track();
        const item = itemSection(clip);
        if (item) root.append(item);
        // The camera between two keys (taken in the view, or its track chosen): a change there makes the key.
        else if (bench.filming.held || track?.type === 'camera') {
          const view = bench.filming.current();
          if (view) {
            const box = section('Caméra à la tête de lecture', ...cameraViewFields(bench, view, bench.filming.locate, bench.filming.change, bench.filming.pick, track?.locked));
            box.dataset.animCameraHere = '';
            root.append(box);
          }
        }
        if (track) root.append(trackSection(clip, track));
        // Nothing selected: the animation's settings come first, the hint to select an object after (ANIMER-2c).
        const picked = bench.selected().length > 0;
        if (picked) root.append(selectionSection(clip));
        const settings = clipSection(clip);
        // The clip settings fold away while a track or an item is being edited.
        settings.open = !track && !item;
        root.append(settings);
        if (!picked) root.append(selectionSection(clip));
      });
      curveFocus.restore();
    },
  };
}
