import type { AnimationCue } from '../../content/animation/cues';
import { behaviour as findBehaviour } from '../../content/animation/behaviours';
import { clipCues, clipStart, withClipStart } from '../../content/animation/clip-cue';
import { addClip, appendTracks, keyModelParts, keyPose, newClip } from '../../content/animation/edit';
import { animationPresets, presetRefusal, type AnimationPreset } from '../../content/animation/presets';
import { properties, propertyIds, type AnimationValue, type PropertyId } from '../../content/animation/properties';
import { ANIMATION_LIMITS, type AnimationClip } from '../../content/animation/schema';
import { cueLabels } from '../../content/animation/words';
import { characterOf } from '../../content/characters';
import { motionCycles } from '../../content/motion-cycle';
import { puppetOf } from '../../content/puppets';
import type { Entity, Room } from '../../content/room';
import { button, el, hint } from '../dom';
import { robotObjectId } from '../robot-object';
import { keepFocus, selectInput, spoken } from './fields';
import { insertStep, pauseOf, poseStep, readSteps, stepName, stepsRefusal, stepsSummary, stepTarget, travelOf, withoutStep, type Step } from './step-edit';
import { soundAt } from './steps';
import type { Panel, Workbench } from './workbench';

/** Ready-made movements that need several objects to mean anything. */
const TOGETHER: ReadonlySet<string> = new Set(['chase', 'gears']);
const LOOPS = [['none', 'une fois'], ['loop', 'en boucle'], ['ping-pong', 'en aller-retour']] as const;
const tenths = (seconds: number) => `${spoken(Math.round(seconds * 10) / 10)} s`;

/** What the pane asks of the atelier around it. */
export interface StepsHost {
  picture(entity: Entity, clip: AnimationClip, time: number): HTMLElement | undefined;
  running(): boolean;
  /** Plays the open animation from its start, or stops it. */
  play(): void;
  undo(): void;
  /** The whole timeline, and the other panes. */
  detail(tab?: 'behaviours'): void;
  /** The way to put the 3D view in the centre, or back; undefined: there is no such choice here. */
  place(): { readonly centre: boolean; toggle(): void } | undefined;
  /** Where a part of an object stands when nothing moves it, and its name. */
  rests(entity: string): ReadonlyMap<string, { readonly rest: number; readonly title: string }> | undefined;
}
export type StepsMode = 'choose' | 'create' | 'edit';
export interface StepsPanel extends Panel {
  readonly mode: StepsMode;
  /** The step chosen. */
  readonly index: number;
  /** Shows the animations of the object chosen, or the steps of the open one. */
  show(mode: StepsMode): void;
  choose(index: number): void;
  /** When the step chosen is reached; undefined: no step. */
  time(): number | undefined;
  /** The step played last, or passed last, is the one chosen. */
  settle(time: number): void;
  /** The clip with a pose written in the step chosen (undefined: no room for it). */
  posed(clip: AnimationClip, write: (clip: AnimationClip, t: number) => AnimationClip | undefined): AnimationClip | undefined;
  /** Changes the open clip, the step `index` chosen then. */
  change(change: (clip: AnimationClip) => AnimationClip, text: string, index?: number): boolean;
  removeStep(): void;
  /** Follows the play head. */
  mark(): void;
}

/** A first pose, as the object stands: the only key an animation by steps begins with. */
export function firstPose(clip: AnimationClip, entity: Entity, room: Pick<Room, 'links'>, parts: ReadonlyMap<string, { readonly rest: number; readonly title: string }> | undefined): AnimationClip | undefined {
  const [part] = parts ?? [];
  if (part) return keyModelParts(clip, entity.id, new Map([[part[0], part[1].rest]]), 0, entity.label, parts);
  const linked = room.links.some(link => link.to === entity.id);
  const property = (['motion.offset', 'transform.rotation', ...propertyIds] as PropertyId[]).find(id => id !== 'model.part' && properties[id].keyframes && properties[id].unavailable(entity, linked) === undefined);
  return property && keyPose(clip, new Map([[entity.id, new Map([[property, properties[property].neutral]])]]), 0);
}

/**
 * « Animer » by steps (docs/248, mock-up approved by greg): choose an object and see its animations,
 * make one from its present pose or ready-made, then set each step; the timeline waits behind a button.
 */
export function mountStepsPane(root: HTMLElement, bench: Workbench, host: StepsHost): StepsPanel {
  let mode: StepsMode = 'choose';
  let index = 0;
  /** The object the pane was last drawn for: another one chosen shows its own animations. */
  let shownFor: string | undefined;
  const steps = (): Step[] => { const clip = bench.clip(); return clip ? readSteps(clip) : []; };
  const target = () => { const clip = bench.clip(), id = clip && stepTarget(clip); return id === undefined ? undefined : bench.entity(id); };
  /** An animation just made, still empty: what is chosen fills it. */
  const empty = () => { const clip = bench.clip(); return clip && !clip.tracks.length ? clip : undefined; };

  function sentence(room: Room, clip: AnimationClip) {
    const start = clipStart(room, clip.id), box = el('div', { className: 'steps-say' });
    box.dataset.stepsSentence = '';
    const now = start.kind === 'object' ? start.entity : start.kind;
    const pick = selectInput<string>('steps.when', now, [], value => {
      const next = value === 'level' || value === 'none' ? withClipStart(room, clip.id, value) : withClipStart(room, clip.id, { entity: value });
      if (next) bench.changeRoom(next, value === 'none' ? 'Rien ne la lance pour l’instant.' : value === 'level' ? 'Elle démarre avec le niveau.' : `${clipCues(room).find(cue => cue.entity.id === value)?.label ?? 'Cet objet'} : elle joue. La réaction est dans Orchestrer.`);
    });
    const cues = clipCues(room);
    pick.append(...(start.kind === 'other' ? [new Option(start.text, 'other')] : []), new Option('le niveau commence', 'level'),
      ...(cues.length ? [el('optgroup', { label: 'Un objet' }, ...cues.map(({ entity, label }) => new Option(label, entity.id)))] : []), new Option('(à choisir plus tard)', 'none'));
    pick.value = now;
    pick.setAttribute('aria-label', 'Ce qui lance l’animation');
    const loop = selectInput('steps.loop', clip.loop, LOOPS, value => { bench.changeClip(current => { const { repeat: _repeat, ...once } = current; void _repeat; return value === 'none' ? { ...once, loop: value } : { ...current, loop: value }; }, `Elle joue ${LOOPS.find(([id]) => id === value)![1]}.`); });
    loop.setAttribute('aria-label', 'Lecture');
    const see = button('Voir dans Orchestrer', () => {
      if (start.kind === 'object') bench.openLogic({ at: 'reaction', id: start.reaction });
      else if (start.kind === 'other' && start.starter?.kind === 'reaction' && start.starter.id) bench.openLogic({ at: 'reaction', id: start.starter.id });
      else if (start.kind === 'other' && start.starter?.kind === 'own') bench.openLogic({ at: 'character', entity: start.starter.id, clip: clip.id });
      else bench.automate(start.kind === 'other' ? start.starter?.entity : undefined);
    }, 'La même phrase dans l’atelier « Orchestrer », pour y ajouter une condition ou une autre action');
    see.className = 'link-button';
    see.dataset.stepsLogic = '';
    box.append('Quand ', pick, ' jouer ', loop, see);
    return box;
  }

  function open(clip: AnimationClip) {
    bench.openClip(clip.id);
    const id = stepTarget(clip);
    if (id !== undefined && !bench.selected().some(entity => entity.id === id)) bench.editor.select(id);
  }

  /** « Les animations de « X » », as cards. */
  function chooser(room: Room, chosen: readonly Entity[]) {
    const all = bench.animations().clips, ids = new Set(chosen.map(entity => entity.id));
    const robot = ids.has(robotObjectId(room));
    const clips = !chosen.length ? all : all.filter(clip => clip.tracks.some(track => ((track.type === 'keys' || track.type === 'behaviour') && track.targets.some(id => ids.has(id))) || (robot && track.type === 'robot')));
    const one = chosen.length === 1 ? chosen[0]! : undefined, name = one ? `« ${one.label} »` : `${chosen.length} objets`;
    const head = el('div', { className: 'steps-head' }, el('h3', {}, chosen.length ? `Les animations de ${name}` : 'Les animations du niveau'));
    if (chosen.length) {
      const make = button('+ Nouvelle animation', () => { if (robot) bench.createClip('robot'); else { mode = 'create'; bench.refresh(); } }, `Une animation de plus pour ${name}`);
      make.className = 'primary';
      make.dataset.stepsNew = '';
      head.append(make);
    }
    const list = el('div', { className: 'steps-clips' });
    for (const clip of clips) {
      const entity = bench.entity(stepTarget(clip) ?? ''), refusal = stepsRefusal(clip), start = clipStart(room, clip.id), found = refusal ? [] : readSteps(clip);
      // Its most telling pose: the middle one.
      const picture = entity && !refusal && clip.tracks.length ? host.picture(entity, clip, found[Math.floor(found.length / 2)]?.t ?? clip.duration / 2) : undefined;
      const see = button('▶ Voir', () => { bench.openClip(clip.id, true); host.play(); }, 'Jouer cette animation dans la vue');
      see.dataset.stepsSee = clip.id;
      const edit = button('Modifier', () => open(clip), refusal ? `Elle s’ouvre sur la timeline : ${refusal}.` : 'Régler ses étapes');
      edit.dataset.stepsOpen = clip.id;
      const when = start.kind === 'level' ? 'Quand le niveau commence' : start.kind === 'object' ? `Quand ${clipCues(room).find(cue => cue.entity.id === start.entity)?.label ?? 'un objet le dit'}` : start.kind === 'other' ? start.text[0]!.toUpperCase() + start.text.slice(1) : 'Rien ne la lance encore';
      const card = el('article', { className: 'steps-clip' }, ...(picture ? [picture] : []), el('div', {}, el('strong', {}, clip.label), el('small', {}, stepsSummary(clip)), el('small', {}, when), el('span', { className: 'steps-row' }, see, edit)));
      card.dataset.stepsClip = clip.id;
      list.append(card);
    }
    const page: HTMLElement[] = [head];
    if (!chosen.length) page.push(hint('Choisissez l’objet à animer, dans la liste ou dans la vue. Ses animations s’affichent ici.'));
    if (clips.length) page.push(list);
    else if (chosen.length) page.push(el('p', {}, 'Aucune animation pour l’instant.'));
    if (one) {
      const more = (text: string, go: () => void, title: string) => { const link = button(text, go, title); link.className = 'link-button'; return link; };
      if (motionCycles(room).some(cycle => cycle.entity === one.id)) page.push(more('Il bouge déjà tout seul : voir son cycle', () => bench.openCycle(one.id), 'Ce que le moteur anime seul, étape par étape'));
      if (characterOf(one)) page.push(more('Ses mouvements dans Personnages', () => bench.openLogic({ at: 'character', entity: one.id }), 'Son caractère, ses humeurs et tous ses mouvements'));
    }
    return page;
  }

  /** A clip made for the object, opened on its steps; the empty one open is filled instead. */
  function begin(room: Room, label: string, fill: (clip: AnimationClip) => AnimationClip | undefined, text: string, more: Partial<AnimationClip> = {}): boolean {
    const blank = empty();
    index = 0;
    if (blank) {
      const filled = fill(blank);
      return filled ? bench.changeClip(() => filled, text) && (bench.openClip(blank.id), bench.report(text), true) : false;
    }
    if (bench.animations().clips.length >= ANIMATION_LIMITS.clips) { bench.report(`Un niveau a au plus ${ANIMATION_LIMITS.clips} animations.`); return false; }
    const made = fill(newClip(room.animations, label.slice(0, 60), more));
    if (!made || !bench.changeAnimations(addClip(room.animations, made))) return false;
    bench.openClip(made.id);
    bench.report(text);
    return true;
  }
  function ready(room: Room, entity: Entity, preset: AnimationPreset) {
    const built = preset.build([entity]);
    const text = `« ${preset.label} » est posé : il se règle à droite, et la phrase dit quand il joue.`;
    if (!begin(room, `${preset.label} · ${entity.label}`, clip => { const filled = appendTracks(clip, built.tracks, built.duration); return filled && { ...filled, duration: built.duration, loop: built.loop }; }, text, { ...built, tracks: [], folder: preset.category })) return;
    bench.lightsFor([entity]);
    host.play();
  }
  function creator(room: Room, chosen: readonly Entity[]) {
    const [entity] = chosen;
    const back = button('‹ Ses animations', () => { mode = 'choose'; bench.refresh(); }, 'Revenir à la liste');
    back.className = 'link-button';
    const head = el('div', { className: 'steps-head' }, el('h3', {}, entity && chosen.length === 1 ? `Nouvelle animation de « ${entity.label} »` : 'Nouvelle animation'), back);
    if (!entity) return [head, hint('Choisissez l’objet à animer, dans la liste ou dans la vue.')];
    if (chosen.length > 1) {
      const all = button('Mouvements tout prêts pour tous', () => host.detail('behaviours'), 'Le volet « Comportements » : un mouvement pour toute la sélection');
      return [head, hint('Des étapes règlent un seul objet à la fois. Choisissez-en un, ou donnez le même mouvement à tous.'), all];
    }
    const parts = host.rests(entity.id), can = firstPose(newClip(undefined, 'Essai'), entity, room, parts) !== undefined;
    const start = button('Commencer par sa pose actuelle', () => begin(room, `Mouvement · ${entity.label}`, clip => firstPose({ ...clip, duration: 1 }, entity, room, parts), 'Première étape faite. « + Étape », puis changez la pose : le mouvement existe déjà.'),
      can ? 'La première étape est l’objet tel qu’il est' : 'Rien ne peut s’animer par étapes sur cet objet');
    start.className = 'primary';
    start.disabled = !can;
    start.dataset.stepsStart = '';
    const linked = room.links.some(link => link.to === entity.id);
    const chips = el('div', { className: 'steps-ready' });
    for (const preset of animationPresets) {
      if (TOGETHER.has(preset.id) || presetRefusal(preset, entity, linked) !== undefined) continue;
      const chip = button(preset.label, () => ready(room, entity, preset), preset.description);
      chip.dataset.stepsReady = preset.id;
      chips.append(chip);
    }
    const puppet = puppetOf(entity), gestures = el('div', { className: 'steps-ready' });
    for (const [id, gesture] of Object.entries(puppet?.gestures ?? {})) {
      const chip = button(gesture.label, () => { void bench.layGesture(entity, id); }, `Son geste, ${tenths(gesture.seconds)} : ses étapes se changent ensuite`);
      chip.dataset.stepsGesture = id;
      gestures.append(chip);
    }
    return [head, el('div', { className: 'steps-two' },
      el('section', {}, el('h4', {}, 'Par étapes'), el('p', {}, 'Vous placez l’objet, vous ajoutez l’étape, vous le placez autrement. Le Lab fait le mouvement entre les deux.'), start),
      el('section', {}, el('h4', {}, 'Tout prêt'), el('p', {}, chips.childElementCount || gestures.childElementCount ? 'Seulement les mouvements qui conviennent à cet objet.' : 'Aucun mouvement tout prêt ne convient à cet objet.'), ...(gestures.childElementCount ? [gestures] : []), chips))];
  }

  function editing(room: Room, clip: AnimationClip) {
    const found = readSteps(clip), entity = target();
    index = Math.min(index, Math.max(0, found.length - 1));
    const name = el('input', { type: 'text', value: clip.label, maxLength: 60 });
    name.dataset.key = 'steps.label';
    name.setAttribute('aria-label', 'Nom de l’animation');
    name.onchange = () => { if (name.value.trim()) bench.changeClip(current => ({ ...current, label: name.value.trim() })); else name.value = clip.label; };
    const back = button('‹ Ses animations', () => { mode = 'choose'; bench.refresh(); }, entity ? `Toutes les animations de « ${entity.label} »` : 'Toutes les animations');
    back.dataset.stepsBack = '';
    const undo = button('Annuler', () => host.undo(), 'Revenir en arrière d’un changement (Ctrl+Z)');
    undo.dataset.stepsUndo = '';
    const see = button('', () => host.play(), 'Jouer l’animation, ou l’arrêter (Espace)');
    see.className = 'primary';
    see.dataset.stepsPlay = tenths(clip.duration);
    const cards = el('div', { className: 'steps-cards' });
    found.forEach((step, at) => {
      if (at) { const gap = el('span', { className: 'steps-gap', title: `${tenths(travelOf(found, at))} pour y arriver` }, tenths(travelOf(found, at)), el('i')); gap.dataset.stepsGap = String(at); cards.append(gap); }
      const sound = soundAt(clip, step.t), pause = pauseOf(step), label = stepName(step, at);
      const notes = [...(pause ? [`attend ${tenths(pause)}`] : []), ...(sound ? [`♪ ${sound.do === 'sound' ? cueLabels[sound.cue as AnimationCue] : 'sa voix'}`] : [])];
      const picture = entity && host.picture(entity, clip, step.t);
      const card = button('', () => choose(at), `${label} : sa pose et ses temps se règlent à droite`);
      card.append(...(picture ? [picture] : []), el('strong', {}, step.name ? `${at + 1}. ${label}` : label), el('small', {}, notes.join(', ') || '\u00a0'));
      card.dataset.stepsCard = String(at);
      cards.append(card);
    });
    const add = button(found.length ? '+ Étape' : 'Ajouter des étapes', () => {
      if (!found.length) { if (entity) panel.change(current => firstPose(current, entity, room, host.rests(entity.id)) ?? current, 'Première étape : l’objet tel qu’il est.', 0); return; }
      const made = insertStep(clip, index);
      if (!made) return bench.report('Cette animation a déjà le nombre maximal d’étapes.');
      panel.change(() => made.clip, 'Étape ajoutée, dans la même pose : changez-la dans la vue ou à droite.', made.index);
    }, 'Une étape de plus après celle qui est choisie');
    add.className = 'steps-add';
    add.dataset.stepsAdd = '';
    cards.append(add);
    const page: HTMLElement[] = [el('div', { className: 'steps-head' }, back, name, undo, see), sentence(room, clip), cards];
    const running = clip.tracks.flatMap(track => (track.type === 'behaviour' ? [`« ${findBehaviour(track.behaviour)?.label ?? track.behaviour} »`] : []));
    if (running.length) page.push(hint(`${running.join(' et ')} ${running.length > 1 ? 'jouent' : 'joue'} du début à la fin : réglages à droite.`));
    const times = found.map(step => step.t);
    const apart = clip.tracks.reduce((count, track) => count + (track.type === 'events' ? track.events.filter(event => !((event.do === 'sound' || event.do === 'voice') && times.some(t => Math.abs(t - event.t) < 1e-3))).length : track.type === 'signal' ? 1 : 0), 0);
    if (apart) page.push(hint(`${apart} autre${apart > 1 ? 's' : ''} élément${apart > 1 ? 's' : ''} (événements, signaux) : dans la timeline détaillée.`));
    return page;
  }

  function foot() {
    const row = el('div', { className: 'steps-row steps-foot' }), place = host.place();
    const detail = button('Timeline détaillée', () => host.detail(), 'Chaque piste avec ses clés, les événements, la caméra, R-01, la logique et le diagnostic');
    detail.dataset.stepsDetail = '';
    row.append(detail);
    if (place) {
      const view = button(place.centre ? 'Vue 3D à droite' : 'Vue 3D au centre', () => place.toggle(), place.centre ? 'Remettre la vue 3D en haut des réglages' : 'Montrer la vue 3D en grand, au-dessus des étapes');
      view.dataset.stepsPlace = '';
      row.append(view);
    }
    return row;
  }

  function choose(next: number) {
    index = next;
    const t = panel.time();
    if (t !== undefined) bench.seek(t);
    panel.render();
  }

  const panel: StepsPanel = {
    get mode() { return mode; },
    get index() { return index; },
    show(next) { mode = next; index = 0; shownFor = bench.selected().map(entity => entity.id).join(); },
    choose,
    time: () => (mode === 'edit' ? (found => found[Math.min(index, found.length - 1)]?.t)(steps()) : undefined),
    settle(time) {
      const found = steps();
      if (!found.length) return;
      let best = 0;
      found.forEach((step, at) => { if (step.t <= time + 1e-3) best = at; });
      if (best + 1 < found.length && found[best + 1]!.t - time < time - found[best]!.until) best++;
      choose(best);
    },
    posed: (clip, write) => poseStep(clip, index, write, track => (track.property === 'model.part' ? host.rests(track.targets[0]!)?.get(track.part ?? '')?.rest ?? 0 : properties[track.property].neutral as AnimationValue)),
    change(change, text, next = index) {
      const before = index;
      index = next;
      const done = bench.changeClip(change, text);
      if (!done) index = before;
      return done;
    },
    removeStep() {
      const found = steps(), at = index;
      if (found.length < 2) return;
      panel.change(clip => withoutStep(clip, at), `${stepName(found[at], at)} retirée (Ctrl+Z pour revenir).`, Math.max(0, at - 1));
    },
    mark() {
      const running = host.running(), time = bench.time(), found = mode === 'edit' ? steps() : [];
      const see = root.querySelector<HTMLButtonElement>('[data-steps-play]');
      if (see) see.textContent = running ? '■ Arrêter' : `▶ Voir (${see.dataset.stepsPlay})`;
      const passed = found.findIndex((step, at) => time >= step.t - 1e-3 && (time <= step.until + 1e-3 || at === found.length - 1));
      root.querySelectorAll<HTMLElement>('[data-steps-card]').forEach((card, at) => card.setAttribute('aria-pressed', String(at === (running ? passed : index))));
      root.querySelectorAll<HTMLElement>('[data-steps-gap]').forEach((gap, at) => gap.classList.toggle('is-on', running && found[at + 1] !== undefined && time > found[at]!.until + 1e-3 && time < found[at + 1]!.t - 1e-3));
    },
    render() {
      const room = bench.room();
      if (!room) return root.replaceChildren();
      const chosen = bench.selected(), key = chosen.map(entity => entity.id).join(), clip = bench.clip();
      // Another object chosen in the view or in the list: its own animations.
      if (key !== shownFor) {
        shownFor = key;
        const own = mode === 'edit' && clip ? stepTarget(clip) : undefined;
        if (chosen.length && !(own !== undefined && chosen.some(entity => entity.id === own)) && !(mode === 'create' && empty())) mode = 'choose';
      }
      if (mode === 'edit' && (!clip || stepsRefusal(clip))) mode = 'choose';
      const blank = mode === 'edit' && clip && !clip.tracks.length;
      const scrolled = root.querySelector('.steps-cards')?.scrollLeft ?? 0;
      root.dataset.stepsMode = blank ? 'create' : mode;
      keepFocus(root, () => root.replaceChildren(...(mode === 'edit' && clip && !blank ? editing(room, clip) : mode === 'create' || blank ? creator(room, chosen) : chooser(room, chosen)), foot()));
      const cards = root.querySelector<HTMLElement>('.steps-cards'), card = cards?.querySelector<HTMLElement>(`[data-steps-card="${index}"]`);
      if (cards && card) {
        cards.scrollLeft = scrolled;
        // The step chosen and the way to add the next one stay in sight.
        const from = card.offsetLeft - cards.offsetLeft, to = from + card.offsetWidth + 150;
        if (from < cards.scrollLeft) cards.scrollLeft = from;
        else if (to > cards.scrollLeft + cards.clientWidth) cards.scrollLeft = to - cards.clientWidth;
      }
      panel.mark();
    },
  };
  return panel;
}
