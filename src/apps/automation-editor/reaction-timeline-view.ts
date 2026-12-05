import { keyTimes, moveKeysAt, removeKeysAt } from '../../content/motion-edit';
import { delayFor, reactionTimeline, type TimelineItem, type TimelineLane } from '../../content/reaction-timeline';
import { stepFamily, stepText } from '../../content/reaction-words';
import type { Reaction, Step } from '../../content/reactions';
import type { Room } from '../../content/room';
import { button, el, numberField } from './reaction-dom';

/**
 * The « Chronologie » of a reaction card (docs/46 § 6.3): one row per object the reaction touches,
 * then the camera, R-01, sounds, texts and the logic; bars for what lasts, diamonds for what is
 * instant, dashed elastic bars for what cannot be known before the level is played. Drawn in the
 * DOM, only when the card or the play head changes (never at each picture). Dragging a bar sets its
 * delay; pulling its right edge sets its duration; a click on the ruler moves the play head, which
 * the edit view follows (ReactionPosing).
 */

type Path = TimelineItem['path'];
export interface TimelineViewHost {
  readonly room: Room;
  readonly reaction: Reaction;
  readonly editing: boolean;
  /** Seconds from the start of the reaction. */
  readonly playhead: number;
  /** Actions in progress while the level is tested (path keys). */
  readonly now: ReadonlySet<string>;
  /** The action keys are posed on, if any. */
  readonly posing: Path | undefined;
  readonly held: boolean;
  readonly auto: boolean;
  readonly cameraView: boolean;
  /** The object selected in the view (« ◆ Clé » on it). */
  readonly selected: string | undefined;
  seek(seconds: number): void;
  /** An action with another step (delay, duration): one change of the room. */
  change(path: Path, next: Step, what: string): void;
  /** Opens the action in the list. */
  open(path: Path): void;
  /** Starts or stops posing keys on an action « Animer ». */
  pose(path: Path | undefined): void;
  /** « ◆ Clé » (K): on the action posed on, or a new action on the selected object. */
  key(): void;
  removeKey(): void;
  setAuto(on: boolean): void;
  setCameraView(on: boolean): void;
  /** « + action » at the play head. */
  addAt(seconds: number): void;
  /** A message in the status bar (a key that cannot go there). */
  report(text: string): void;
}

const laneNames: Readonly<Record<Exclude<TimelineLane, 'object'>, string>> = { camera: 'Caméra', robot: 'R-01', sound: 'Sons', text: 'Textes', logic: 'Logique' };
const laneOrder: readonly TimelineLane[] = ['object', 'camera', 'robot', 'sound', 'text', 'logic'];
/** The key that had the focus before a change redrew the timeline (`<path>@<time>`): it gets it back. */
let refocus: string | undefined;
const comma = (value: number) => `${Math.round(value * 100) / 100}`.replace('.', ',');

/** A step with another duration, when it has one the timeline can stretch. */
export function withDuration(step: Step, seconds: number): Step | undefined {
  const s = Math.round(seconds * 10) / 10;
  switch (step.do) {
    case 'wait': return { ...step, seconds: Math.max(0.05, Math.min(600, s)) };
    case 'behave': return typeof step.for === 'number' ? { ...step, for: Math.max(0.1, Math.min(600, s)) } : undefined;
    case 'shot': return { ...step, seconds: Math.max(0.5, Math.min(60, s)) };
    case 'say': return { ...step, seconds: Math.max(0.5, Math.min(30, s)) };
    default: return undefined;
  }
}

export function timelineView(host: TimelineViewHost, stretchMotion: (step: Extract<Step, { do: 'animate' }>, seconds: number) => Step): HTMLElement {
  const { room, reaction } = host;
  const timeline = reactionTimeline(reaction.do, room.motions ?? []);
  const total = Math.max(2, Math.ceil(Math.max(timeline.length, host.playhead) + 1));
  const at = (seconds: number) => `${(seconds / total) * 100}%`;
  const box = el('div', { class: 'rx-timeline', 'data-rx-timeline': '' });

  // Toolbar: the play head, keys, the camera of the shots, « + action ».
  const tools = el('div', { class: 'rx-timeline-tools' });
  tools.append(el('label', { class: 'auto-field' }, 'Tête ', numberField('playhead', host.playhead, value => host.seek(value), { min: 0, max: 600, step: 0.1, label: 'Tête de lecture (s)' }), ' s'));
  if (host.editing) {
    const selected = host.selected ? room.entities.find(item => item.id === host.selected) : undefined;
    const target = host.posing ? undefined : selected;
    const keyButton = button(host.posing ? '◆ Clé' : target ? `◆ Clé sur « ${target.label} »` : '◆ Clé', {
      class: 'rx-key', 'data-rx-key': '', ...(host.posing || target ? {} : { disabled: '' }),
      title: host.posing ? 'Enregistre la pose de l’objet à la tête de lecture (K, Entrée)' : 'Sélectionnez un objet dans la vue : sa pose actuelle devient la première clé d’un mouvement, placé à la tête de lecture',
    }, () => host.key());
    tools.append(keyButton);
    if (host.posing) {
      tools.append(button('Retirer la clé ici', { 'data-rx-unkey': '', title: 'Retire les clés de l’action à la tête de lecture' }, () => host.removeKey()));
      const auto = el('input', { type: 'checkbox', 'data-key': 'auto' });
      auto.checked = host.auto;
      auto.onchange = () => host.setAuto(auto.checked);
      tools.append(el('label', { class: 'rx-check', title: 'Chaque déplacement pose sa clé de lui-même' }, auto, 'Auto'));
      tools.append(button('■ Terminer', { class: 'rx-recording', 'data-rx-stop-pose': '', title: 'Sort du mode « Enregistrer » (Échap)' }, () => host.pose(undefined)));
    }
    tools.append(button(`+ action à ${comma(host.playhead)} s`, { class: 'rx-add', 'data-rx-add-at': '', title: 'Ajoute une action qui part à la tête de lecture' }, () => host.addAt(host.playhead)));
  }
  if (reaction.do.some(step => step.do === 'shot')) {
    const view = el('input', { type: 'checkbox', 'data-key': 'camera-view' });
    view.checked = host.cameraView;
    view.onchange = () => host.setCameraView(view.checked);
    tools.append(el('label', { class: 'rx-check', title: 'La vue d’édition regarde par la caméra du plan sous la tête de lecture' }, view, 'Vue du plan'));
  }
  if (host.posing) box.dataset.recording = '';
  box.append(tools);
  if (host.posing) {
    box.append(el('p', { class: 'rx-recording-banner', role: 'status', text: `● Enregistrer — les déplacements posent des clés à ${comma(host.playhead)} s${host.held ? ' · une pose attend sa clé (K)' : ''} — Échap pour sortir` }));
  }

  // The ruler: a click or a drag moves the play head.
  const grid = el('div', { class: 'rx-timeline-grid', style: `--rx-total:${total}` });
  const ruler = el('div', { class: 'rx-tl-track rx-tl-ruler', 'data-rx-ruler': '' });
  for (let second = 0; second <= total; second++) ruler.append(el('span', { class: 'rx-tick', style: `left:${at(second)}`, text: second % (total > 24 ? 5 : 1) === 0 ? `${second} s` : '' }));
  const scrub = (event: PointerEvent, track: HTMLElement) => {
    const rect = track.getBoundingClientRect();
    host.seek(Math.round(Math.max(0, Math.min(1, (event.clientX - rect.left) / rect.width)) * total * 10) / 10);
  };
  ruler.onpointerdown = event => {
    ruler.setPointerCapture(event.pointerId);
    scrub(event, ruler);
    ruler.onpointermove = move => scrub(move, ruler);
    ruler.onpointerup = () => { ruler.onpointermove = null; };
  };
  grid.append(el('div', { class: 'rx-tl-label' }), ruler);

  // Rows: objects first (in the order met), then the fixed rows that serve.
  const rows = new Map<string, TimelineItem[]>();
  for (const lane of laneOrder) {
    for (const item of timeline.items.filter(entry => entry.lane === lane)) {
      const id = lane === 'object' ? `e:${item.entity}` : lane;
      rows.set(id, [...(rows.get(id) ?? []), item]);
    }
  }
  for (const [id, items] of rows) {
    const name = id.startsWith('e:') ? (room.entities.find(item => item.id === id.slice(2))?.label ?? id.slice(2)) : laneNames[id as Exclude<TimelineLane, 'object'>];
    const track = el('div', { class: 'rx-tl-track', 'data-rx-row': id });
    for (const item of items) track.append(bar(item, track));
    grid.append(el('div', { class: 'rx-tl-label', title: name, text: name }), track);
  }
  if (!rows.size) grid.append(el('div', { class: 'rx-tl-label' }), el('div', { class: 'rx-tl-track rx-hint', text: 'Aucune action.' }));
  const head = el('div', { class: 'rx-playhead', style: `left:calc(var(--rx-label) + (100% - var(--rx-label)) * ${host.playhead / total})`, 'aria-hidden': 'true' });
  grid.append(head);
  box.append(grid);
  if (timeline.elastic) box.append(el('p', { class: 'rx-hint', text: '┄ ? : une attente qu’on ne peut pas connaître avant de jouer (« attendre que… », R-01 qui marche) ; ce qui suit est placé après une seconde.' }));

  function bar(item: TimelineItem, track: HTMLElement) {
    const key = item.path.join('.');
    const family = stepFamily(item.step);
    const instant = item.duration === 0;
    const length = item.open ? Math.max(0.5, total - item.start) : item.duration ?? 1;
    const node = el('div', {
      class: `rx-bar${instant ? ' rx-diamond' : ''}${item.duration === undefined ? ' rx-elastic' : ''}${item.open ? ' rx-open-end' : ''}`,
      'data-family': family, 'data-rx-bar': key, tabindex: '0', role: 'button',
      title: `${stepText(room, item.step)}${item.band ? ` — dans « ${item.band} »` : ''} · part à ${comma(item.start)} s${item.duration ? `, dure ${comma(item.duration)} s` : ''}`,
      style: instant ? `left:${at(item.start)}` : `left:${at(item.start)};width:${at(length)}`,
      ...(host.now.has(key) ? { 'data-now': '' } : {}), ...(host.posing?.join('.') === key ? { 'data-posing': '' } : {}),
    });
    if (!instant) node.append(el('span', { class: 'rx-bar-text', text: `${item.band ? `${item.band} · ` : ''}${stepText(room, item.step)}${item.duration === undefined ? ' ?' : ''}` }));
    // The keys of a mouvement, as diamonds where they are: dragged (or ← →) to another time.
    if (item.step.do === 'animate' && length > 0) {
      const animate = item.step;
      for (const time of keyTimes(animate)) {
        const mark = el('i', {
          class: 'rx-key-mark', style: `left:${(time / length) * 100}%`, 'data-rx-key-at': String(time),
          title: host.editing ? `Clé à ${comma(time)} s — glisser (ou ← →) pour la déplacer, Suppr pour la retirer` : `Clé à ${comma(time)} s`,
          ...(host.editing ? { tabindex: '0', role: 'slider', 'aria-label': `Clé à ${comma(time)} s`, 'aria-valuenow': String(time), 'aria-valuemin': '0', 'aria-valuemax': '600' } : {}),
        });
        if (host.editing) keyMark(mark, animate, time, item.path, track, length);
        node.append(mark);
        if (refocus === `${key}@${time}`) { refocus = undefined; queueMicrotask(() => mark.focus()); }
      }
    }
    node.ondblclick = () => host.open(item.path);
    node.onkeydown = event => { if (event.key === 'Enter') host.open(item.path); };
    if (!host.editing) return node;
    if (item.step.do === 'animate') node.onclick = event => { if (!event.defaultPrevented) host.pose(host.posing?.join('.') === key ? undefined : item.path); };
    // Dragging the bar: its delay. Pulling its right edge: its duration.
    const stretchable = item.step.do === 'animate' || withDuration(item.step, 1) !== undefined;
    if (stretchable && !instant && item.duration !== undefined && !item.open) {
      const edge = el('span', { class: 'rx-bar-edge', title: 'Tirer pour changer la durée', 'aria-hidden': 'true' });
      edge.onpointerdown = event => drag(event, 'length');
      node.append(edge);
    }
    node.onpointerdown = event => { if (event.target === node || (event.target as HTMLElement).classList.contains('rx-bar-text')) drag(event, 'start'); };
    function drag(event: PointerEvent, what: 'start' | 'length') {
      event.stopPropagation();
      const rect = track.getBoundingClientRect();
      const x0 = event.clientX;
      let moved = 0;
      node.setPointerCapture(event.pointerId);
      const seconds = (clientX: number) => ((clientX - x0) / rect.width) * total;
      node.onpointermove = move => {
        moved = seconds(move.clientX);
        if (what === 'start') node.style.left = at(Math.max(0, item.start + moved));
        else node.style.width = at(Math.max(0.1, length + moved));
      };
      node.onpointerup = up => {
        node.onpointermove = null;
        node.onpointerup = null;
        if (Math.abs(up.clientX - x0) < 3) return;
        up.preventDefault();
        if (what === 'start') {
          const delay = delayFor(item, item.start + moved);
          const next = { ...item.step } as Step & { delay?: number };
          if (delay === undefined) delete next.delay; else next.delay = delay;
          host.change(item.path, next, delay === undefined ? 'Décalage retiré (Ctrl+Z pour revenir).' : `Part ${comma(delay)} s plus tard (Ctrl+Z pour revenir).`);
        } else {
          const next = item.step.do === 'animate' ? stretchMotion(item.step, length + moved) : withDuration(item.step, length + moved);
          if (next) host.change(item.path, next, `Dure ${comma(Math.max(0.1, length + moved))} s (Ctrl+Z pour revenir).`);
        }
      };
    }
    return node;
  }

  /** A diamond of a key: dragged along the bar, or moved by ← → (0,1 s, Maj : 1 s); Suppr retires it. */
  function keyMark(mark: HTMLElement, step: Extract<Step, { do: 'animate' }>, time: number, path: Path, track: HTMLElement, length: number) {
    const move = (to: number) => {
      const target = Math.max(0, Math.round(to * 10) / 10);
      if (Math.abs(target - time) < 0.025) return;
      const next = moveKeysAt(step, time, target);
      if (!next) { host.report(`Une clé est déjà à ${comma(target)} s : déplacez-la d’abord, ou retirez-en une.`); return; }
      if (document.activeElement === mark) refocus = `${path.join('.')}@${target}`;
      host.change(path, next, `Clé déplacée de ${comma(time)} s à ${comma(target)} s (Ctrl+Z pour revenir).`);
    };
    mark.onkeydown = event => {
      if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
        event.preventDefault();
        event.stopPropagation();
        move(time + (event.key === 'ArrowLeft' ? -1 : 1) * (event.shiftKey ? 1 : 0.1));
      } else if (event.key === 'Delete' || event.key === 'Backspace') {
        event.preventDefault();
        event.stopPropagation();
        const next = removeKeysAt(step, time);
        if (!next) { host.report('C’est la dernière clé : retirez plutôt l’action.'); return; }
        host.change(path, next, `Clé de ${comma(time)} s retirée (Ctrl+Z pour revenir).`);
      }
    };
    mark.onclick = event => event.preventDefault();
    mark.onpointerdown = event => {
      event.stopPropagation();
      const rect = track.getBoundingClientRect();
      const x0 = event.clientX;
      const bar = mark.parentElement!;
      mark.setPointerCapture(event.pointerId);
      const at = (clientX: number) => Math.max(0, time + ((clientX - x0) / rect.width) * total);
      mark.onpointermove = moved => { mark.style.left = `${(at(moved.clientX) / Math.max(length, at(moved.clientX))) * 100}%`; bar.dataset.dragging = ''; };
      mark.onpointerup = up => {
        mark.onpointermove = null;
        mark.onpointerup = null;
        delete bar.dataset.dragging;
        up.preventDefault();
        if (Math.abs(up.clientX - x0) < 3) return;
        move(at(up.clientX));
      };
    };
  }
  return box;
}
