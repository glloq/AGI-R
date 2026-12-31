import type { ParticleJet } from '../../content/particles';
import { particlesSheet } from '../particles-panel';
import { defaultGrain, grainLabels, grainLevelLabels, grainLevels, grainPatterns, type GrainLevel, type GrainPattern } from '../../content/material-grain';
import { ASSET_CLIP_LIMIT, ASSET_PART_LIMIT, assetFamilies, industrialPalette, type AssetClip, type AssetFamily, type AssetMaterial, type AssetNode, type AssetPart, type AssetSkin, type AssetSkinClip, subtree } from '../../content/mesh-asset';
import { clipDuration, clipPoints, modelledShare, partAmount, partOfNode, pivotPresets, type PivotPreset } from '../../content/mesh-asset-parts';
import { nodesBounds } from '../../content/mesh-asset-edit';
import { eased, MODEL_LIMITS, modelRoleLabels, modelRoles, type ModelRole } from '../../content/model-manifest';
import { positionAt, positionsText, readNotches, type Positions } from '../../content/positions';
import type { Vec3 } from '../../geometry/mesh';
import { CurveFocus, curveGraph, type CurvePoints, type GraphPoint } from '../curve-graph';
import { button, check, choice, h, type Pair } from '../terminal-editor/dom';
import { partShareOf } from '../../content/clerk-parts';
import { puppetIn } from '../../content/puppets';
import { jointValue } from '../../content/kit-joints';
import { puppetGestureKeys } from '../puppet-keys';
import type { MeshEditorModel } from './model';
import { assetCost } from './cost';
import { DEFAULT_DENSITY, pictureBytes, pictureDensities, pictureExtents, pictureSize, type PictureDensity } from '../../content/mesh-asset-pictures';
import { pictureCost, sourceSize } from './pictures';

/**
 * Right column of the Meshs atelier (docs/53 § 5.3): what the mode acts on — the asset, the
 * element chosen (transform, links, references), the selection of faces or vertices, materials,
 * diagnostics with the measured draw calls, configuration and publication.
 */
export interface InspectorContext {
  measured(): { calls: number; triangles: number; frames: number };
  publish(): void;
  save(): void;
  /** The particles shown in the view, while they are set (docs/175). */
  particles(jets: readonly ParticleJet[]): void;
}

const hex = (color: number) => `#${color.toString(16).padStart(6, '0')}`;
const fromHex = (text: string) => Number.parseInt(text.replace('#', ''), 16) || 0;
const dot = (color: number) => {
  const span = h('span', { className: 'mesh-dot' });
  span.style.background = hex(color);
  return span;
};
const round = (value: number, digits = 4) => Math.round(value * 10 ** digits) / 10 ** digits;
/** One colour per part of a clip, in the clip's order (its curves and their legend). */
const PART_COLOURS = ['#e8a25c', '#6fb7e8', '#8fd47a', '#e57b7b', '#c79be0', '#e0d06a', '#7fd6d0', '#9aa8f0'] as const;
/** Finishes of a zone: how it takes the light in the game (roughness, metal). */
const finishes = [
  { id: 'matte', label: 'Mat', roughness: 0.9, metalness: 0 },
  { id: 'satin', label: 'Satiné', roughness: 0.7, metalness: 0.1 },
  { id: 'gloss', label: 'Brillant', roughness: 0.3, metalness: 0 },
  { id: 'brushed', label: 'Métal brossé', roughness: 0.5, metalness: 0.7 },
  { id: 'polished', label: 'Métal poli', roughness: 0.2, metalness: 0.9 },
  { id: 'rubber', label: 'Caoutchouc', roughness: 0.95, metalness: 0 },
] as const;
/** Step of a share on the curves: 5 % (Ctrl: 0.5 %). */
const SHARE_STEP = 0.05;

function vector(label: string, value: readonly number[], change: (value: Vec3) => void, step: number, data: string) {
  const fields = value.map((item, k) => {
    const control = h('input', { type: 'number', step: String(step), value: String(round(item)) });
    control.setAttribute('aria-label', `${label} ${'XYZ'[k]}`);
    control.dataset.meshField = `${data}-${k}`;
    control.onchange = () => {
      const next = [...value] as Vec3;
      const number = Number(control.value.replace(',', '.'));
      if (!Number.isFinite(number)) return;
      next[k] = number;
      change(next);
    };
    return control;
  });
  return h('div', { className: 'mesh-field mesh-vector' }, h('span', { textContent: label }), ...fields);
}

/** The notches written as the author types them: values in percent, one per step (a regular run shows three). */
function notchValues(positions: Positions | undefined): number[] {
  if (!positions) return [];
  if ('table' in positions) return positions.table;
  return positions.step === 0 ? [positions.start] : [0, 1, 2].map(k => positions.start + k * positions.step);
}

function numberField(label: string, value: number, change: (value: number) => void, options: { step?: number; min?: number; max?: number; data?: string } = {}) {
  const control = h('input', { type: 'number', step: String(options.step ?? 0.01), value: String(round(value)) });
  if (options.min !== undefined) control.min = String(options.min);
  if (options.max !== undefined) control.max = String(options.max);
  control.setAttribute('aria-label', label);
  if (options.data) control.dataset.meshField = options.data;
  control.onchange = () => {
    const number = Number(control.value.replace(',', '.'));
    if (Number.isFinite(number)) change(number);
  };
  return h('label', { className: 'mesh-field' }, h('span', { textContent: label }), control);
}

function row(label: string, value: string, data?: string) {
  const output = h('output', { textContent: value });
  if (data) output.dataset.meshFact = data;
  return h('div', { className: 'mesh-fact' }, h('span', { textContent: label }), output);
}

function box(title: string, ...children: (Node | string)[]) {
  return h('section', { className: 'mesh-box' }, h('h4', { textContent: title }), ...children);
}

const formatBytes = (bytes: number) => bytes >= 1024 * 1024 ? `${(bytes / 1024 / 1024).toFixed(1).replace('.', ',')} Mio` : `${Math.max(1, Math.round(bytes / 1024))} Kio`;

export function mountInspector(model: MeshEditorModel, context: InspectorContext) {
  const element = h('aside', { className: 'mesh-right', ariaLabel: 'Inspecteur de l’asset' });
  /**
   * « Ouvrir » / « Fermer » of a part moved by the yes/no input: the pose goes to the other end over
   * the part's duration, by the curve of the rooms' rig (`eased`), 20 poses a second at most.
   * View only, like « Essayer »; stops when Mouvement is left or another motion starts.
   */
  let motion: ReturnType<typeof setInterval> | undefined;
  /** Panels' pictures of the asset as last measured by « Apparence » (lot MR-6). */
  let pictures: ReturnType<typeof pictureCost> | undefined;
  let extents: ReturnType<typeof pictureExtents> = new Map();
  /** Where the last « Ouvrir » / « Fermer » sends each part (the button offers the other way). */
  const heading = new Map<string, number>();
  function stopMotion() {
    if (motion !== undefined) clearInterval(motion);
    motion = undefined;
    delete element.dataset.meshPartMoving;
    delete element.dataset.meshClipPlaying;
    delete element.dataset.meshGesturePlaying;
  }
  /** Time shown of each clip (its « Essayer » slider), in seconds. */
  const clipTimes = new Map<string, number>();
  /** The play head of each clip's curves (redrawn with the panel). */
  const curveHeads = new Map<string, (seconds: number | undefined) => void>();
  function showClip(id: string, time: number) {
    clipTimes.set(id, time);
    model.previewClip(id, time);
    curveHeads.get(id)?.(time);
    const slider = element.querySelector<HTMLInputElement>(`[data-mesh-clip-time="${id}"]`);
    if (slider) slider.value = String(time);
    const head = element.querySelector<HTMLElement>(`[data-mesh-clip-head="${id}"]`);
    const span = Number(head?.parentElement?.dataset.meshClipStrip);
    if (head && span > 0) {
      head.hidden = false;
      head.style.left = `${(Math.min(time, span) / span) * 100}%`;
    }
  }

  /**
   * The clip's keys on a strip, by their time (docs/53 § 7.6 ter): a click or a drag on the strip
   * shows the clip at that time (the play head); dragging a key moves its time (by 0.05 s, Ctrl:
   * free; between its neighbours; the first stays at 0 s) and writes it on release, one undo step;
   * a click on a key shows its pose; a double click on the strip adds a key there (past the end:
   * the clip gets longer). The fields below stay the way to reach keys without a pointer.
   */
  /** Step of a key press on a strip: 0.05 s, Maj 0.25 s, Ctrl 0.01 s. */
  const stepOf = (event: KeyboardEvent) => (event.ctrlKey || event.metaKey ? 0.01 : event.shiftKey ? 0.25 : 0.05);

  function clipStrip(clip: AssetClip) {
    const duration = clipDuration(clip);
    const span = Math.max(1, Math.min(MODEL_LIMITS.clipSeconds, Math.round(duration * 1.25 * 100) / 100));
    const track = h('div', { className: 'mesh-clip-strip' });
    track.dataset.meshClipStrip = String(span);
    track.title = 'Frise du clip : clic ou glisser pour voir un instant ; glisser une clé change son instant (pas de 0,05 s, Ctrl : libre) ; double-clic pour une clé à cet instant';
    const head = h('span', { className: 'mesh-clip-head' });
    head.dataset.meshClipHead = clip.id;
    const shown = clipTimes.get(clip.id);
    head.hidden = shown === undefined;
    if (shown !== undefined) head.style.left = `${(Math.min(shown, span) / span) * 100}%`;
    const timeAt = (x: number, free: boolean) => {
      const rect = track.getBoundingClientRect();
      const raw = ((x - rect.left) / Math.max(1, rect.width)) * span;
      const stepped = free ? Math.round(raw * 100) / 100 : Math.round(raw / 0.05) * 0.05;
      return Math.round(Math.min(span, Math.max(0, stepped)) * 100) / 100;
    };
    track.onpointerdown = event => {
      if (event.button !== 0 || event.target !== track) return;
      event.preventDefault();
      track.setPointerCapture(event.pointerId);
      const scrub = (x: number, free: boolean) => { stopMotion(); showClip(clip.id, Math.min(duration, timeAt(x, free))); };
      scrub(event.clientX, event.ctrlKey || event.metaKey);
      track.onpointermove = move => scrub(move.clientX, move.ctrlKey || move.metaKey);
      track.onpointerup = () => { track.onpointermove = null; track.onpointerup = null; };
    };
    track.ondblclick = event => {
      if (event.target !== track) return;
      const at = timeAt(event.clientX, event.ctrlKey || event.metaKey);
      if (at > 0 && model.addClipKey(clip.id, at)) showClip(clip.id, at);
    };
    // Keyboard (docs/53 § 7.6 ter): the strip is a slider of the instant shown; Enter adds a key there.
    track.tabIndex = 0;
    track.setAttribute('role', 'slider');
    track.setAttribute('aria-label', `Frise du clip « ${clip.id} » : flèches pour l’instant montré (Maj : 0,25 s, Ctrl : 0,01 s), Entrée pour une clé à cet instant`);
    track.setAttribute('aria-valuemin', '0');
    track.setAttribute('aria-valuemax', String(duration));
    track.setAttribute('aria-valuenow', String(shown ?? 0));
    track.dataset.meshField = `clip-strip-${clip.id}`;
    track.onkeydown = event => {
      if (event.target !== track) return;
      const now = clipTimes.get(clip.id) ?? 0;
      const step = stepOf(event);
      const next = event.key === 'ArrowLeft' || event.key === 'ArrowDown' ? now - step : event.key === 'ArrowRight' || event.key === 'ArrowUp' ? now + step : event.key === 'Home' ? 0 : event.key === 'End' ? duration : undefined;
      if (next !== undefined) {
        stopMotion();
        const at = Math.round(Math.min(duration, Math.max(0, next)) * 100) / 100;
        showClip(clip.id, at);
        track.setAttribute('aria-valuenow', String(at));
      } else if (event.key === 'Enter') {
        if (now > 0 && model.addClipKey(clip.id, now)) showClip(clip.id, now);
        else if (!(now > 0)) model.report('Choisissez d’abord un instant après 0 s (flèches), puis Entrée.');
      } else return;
      event.preventDefault();
    };
    clip.keys.forEach((key, index) => {
      const mark = h('span', { className: 'mesh-clip-mark' });
      mark.dataset.meshClipMark = `${clip.id}:${index}`;
      mark.style.left = `${(key.at / span) * 100}%`;
      mark.title = `Clé ${index + 1} · ${String(key.at).replace('.', ',')} s${index ? '' : ' (le départ reste à 0 s)'}`;
      if (key.ease) mark.dataset.ease = key.ease;
      if (!index) mark.dataset.fixed = '';
      // Keyboard: arrows move the key (as the drag), Entrée shows it, Suppr removes it.
      const low = index === 0 ? 0 : clip.keys[index - 1]!.at + 0.01;
      const high = index === 0 ? 0 : Math.min(MODEL_LIMITS.clipSeconds, clip.keys[index + 1] ? clip.keys[index + 1]!.at - 0.01 : span);
      mark.tabIndex = 0;
      mark.setAttribute('role', 'slider');
      mark.setAttribute('aria-label', index ? `Clé ${index + 1} : flèches pour son instant (Maj : 0,25 s, Ctrl : 0,01 s), Entrée pour la montrer, Suppr pour la retirer` : 'Clé 1, le départ à 0 s : Entrée pour la montrer');
      mark.setAttribute('aria-valuemin', String(low));
      mark.setAttribute('aria-valuemax', String(high));
      mark.setAttribute('aria-valuenow', String(key.at));
      mark.setAttribute('aria-valuetext', `${String(key.at).replace('.', ',')} s`);
      mark.dataset.meshField = `clip-mark-${clip.id}-${index}`;
      mark.onkeydown = event => {
        // The key as it is now: the strip is drawn again a little after each change.
        const current = model.asset.config.clips.find(item => item.id === clip.id)?.keys[index];
        if (!current) return;
        const step = stepOf(event);
        const delta = event.key === 'ArrowLeft' || event.key === 'ArrowDown' ? -step : event.key === 'ArrowRight' || event.key === 'ArrowUp' ? step : 0;
        if (delta) {
          stopMotion();
          if (!index) model.report('La première clé reste à 0 s : c’est le départ du clip.');
          else if (model.setClipKey(clip.id, index, { at: current.at + delta }, `clip-key-${clip.id}-${index}`)) {
            const at = model.asset.config.clips.find(item => item.id === clip.id)?.keys[index]?.at ?? current.at;
            showClip(clip.id, at);
          }
        } else if (event.key === 'Enter' || event.key === ' ') {
          stopMotion();
          showClip(clip.id, current.at);
        } else if (event.key === 'Delete' || event.key === 'Backspace') {
          stopMotion();
          model.removeClipKey(clip.id, index);
        } else return;
        event.preventDefault();
        event.stopPropagation();
      };
      mark.onpointerdown = event => {
        if (event.button !== 0) return;
        event.preventDefault();
        event.stopPropagation();
        stopMotion();
        mark.setPointerCapture(event.pointerId);
        const width = track.getBoundingClientRect().width || 1;
        const x0 = event.clientX;
        let at = key.at;
        let moved = false;
        mark.onpointermove = move => {
          if (!index) return;
          const raw = key.at + ((move.clientX - x0) / width) * span;
          const stepped = move.ctrlKey || move.metaKey ? Math.round(raw * 100) / 100 : Math.round(raw / 0.05) * 0.05;
          at = Math.round(Math.min(high, Math.max(low, stepped)) * 100) / 100;
          moved ||= Math.abs(move.clientX - x0) > 2;
          mark.style.left = `${(at / span) * 100}%`;
          mark.title = `Clé ${index + 1} · ${String(at).replace('.', ',')} s`;
          mark.dataset.dragging = '';
        };
        mark.onpointerup = () => {
          mark.onpointermove = null;
          mark.onpointerup = null;
          delete mark.dataset.dragging;
          if (moved && at !== key.at) {
            if (model.setClipKey(clip.id, index, { at })) showClip(clip.id, at);
          } else showClip(clip.id, key.at);
        };
      };
      track.append(mark);
    });
    track.append(head);
    return track;
  }
  /**
   * The curves of a clip (docs/53 § 7.6 ter): the share of each part's travel over time, as the
   * clip plays it (`clipPoints`: the GLB's own points), under its strip and on the same time scale.
   * Each key is a point on each part's curve: dragged up or down, it sets that part's share in the
   * key (by 5 %, Ctrl: 0.5 %, from 0 to 100 %), the part posed in the view as it goes; released,
   * it is written (one step). Échap gives it back. ↑ ↓ by a step, ← → the key before or after.
   * A click or a drag on the graph shows the clip at that instant (nothing written).
   */
  function clipCurves(clip: AssetClip) {
    const duration = clipDuration(clip);
    const span = Math.max(1, Math.min(MODEL_LIMITS.clipSeconds, Math.round(duration * 1.25 * 100) / 100));
    const shown = clipTimes.get(clip.id);
    const chosen = shown === undefined ? -1 : clip.keys.findIndex(key => Math.abs(key.at - shown) < 0.005);
    const curveOf = (keys: AssetClip['keys'], p: number): CurvePoints => {
      const points = clipPoints({ keys });
      const last = points[points.length - 1]!;
      return [...points.map(point => [point.at, point.shares[p]!] as const), [span, last.shares[p]!] as const];
    };
    const withShare = (k: number, p: number, value: number) => clip.keys.map((key, i) => (i === k ? { ...key, shares: key.shares.map((share, j) => (j === p ? value : share)) } : key));
    const stepped = (raw: number, fine: boolean) => {
      const step = fine ? SHARE_STEP / 10 : SHARE_STEP;
      return Math.round(Math.min(1, Math.max(0, Math.round(raw / step) * step)) * 1000) / 1000;
    };
    const percent = (value: number) => `${Math.round(value * 1000) / 10} %`;
    const write = (point: GraphPoint, value: number) => {
      if (model.setClipKey(clip.id, point.key, { shares: { [point.curve]: value } })) model.report(`Clip ${clip.id}, clé ${point.key + 1} : ${point.curve} à ${percent(value)} de sa course.`);
      showClip(clip.id, point.t);
    };
    const graph = curveGraph({
      span,
      label: `Courbes du clip « ${clip.id} » : part de la course de ${clip.parts.join(', ')}`,
      pointData: 'meshClipDot',
      scrub: true,
      keys: clip.keys.map((key, k) => ({ t: key.at, active: k === chosen })),
      curves: clip.parts.map((part, p) => ({ id: part, colour: PART_COLOURS[p % PART_COLOURS.length]!, points: curveOf(clip.keys, p), range: [0, 1] as const })),
      points: clip.parts.flatMap((part, p) => clip.keys.map((key, k): GraphPoint => ({
        curve: part, key: k, t: key.at, value: key.shares[p]!, name: `${clip.id}:${k}:${part}`, label: `${part}, clé ${k + 1} à ${String(key.at).replace('.', ',')} s`,
        min: 0, max: 1, text: percent, active: k === chosen,
      }))),
      handlers: {
        propose: (point, raw, fine) => {
          const p = clip.parts.indexOf(point.curve);
          const value = stepped(raw, fine);
          return { value, points: curveOf(withShare(point.key, p, value), p) };
        },
        press: point => { stopMotion(); showClip(clip.id, point.t); },
        show: (point, value) => model.setPreview(point.curve, value),
        commit: write,
        choose: point => { showClip(clip.id, point.t); draw(); },
        cancel: point => { showClip(clip.id, point.t); model.report('Courbe : rien changé.'); },
        step: (point, direction, fine) => {
          const value = stepped(point.value + (fine ? SHARE_STEP / 10 : SHARE_STEP) * direction, fine);
          if (value !== point.value) write(point, value);
          else { showClip(clip.id, point.t); model.report(`${point.curve} : au bout de sa course (${direction > 0 ? 100 : 0} %).`); }
        },
        move: (point, direction) => {
          const target = clip.keys[point.key + direction];
          if (!target || target.at > span) return;
          clipFocus.keep(`${clip.id}:${point.key + direction}:${point.curve}`);
          showClip(clip.id, target.at);
          draw();
        },
        seek: seconds => { stopMotion(); showClip(clip.id, Math.min(duration, seconds)); },
      },
    }, clipFocus);
    graph.svg.dataset.meshClipCurves = clip.id;
    curveHeads.set(clip.id, graph.head);
    if (shown !== undefined) graph.head(shown);
    const legend = h('div', { className: 'curve-graph-legend' });
    clip.parts.forEach((part, p) => {
      const chip = h('span', { className: 'mesh-clip-legend', textContent: part });
      chip.style.setProperty('--curve', PART_COLOURS[p % PART_COLOURS.length]!);
      legend.append(chip);
    });
    return h('div', { className: 'mesh-clip-curves' }, graph.element, legend);
  }
  /** The key point of a clip's curves that had the focus, given back after each draw. */
  const clipFocus = new CurveFocus('meshClipDot', () => element);

  /** « Jouer »: the clip from 0 to its end at its own speed, 20 poses a second at most (view only). */
  function playClip(id: string) {
    stopMotion();
    const since = performance.now() / 1000;
    element.dataset.meshClipPlaying = id;
    const { id: played } = model.asset;
    const step = () => {
      const clip = model.asset.config.clips.find(item => item.id === id);
      if (model.mode !== 'configure' || model.asset.id !== played || !clip || element.closest('[hidden]')) { stopMotion(); return; }
      const duration = clipDuration(clip), passed = performance.now() / 1000 - since;
      // A loop goes on until « Arrêter », as in the game while its input is on.
      const loops = clip.input === 'loop';
      showClip(id, loops ? passed % duration : Math.min(duration, passed));
      if (!loops && passed >= duration) { stopMotion(); draw(); }
    };
    step();
    if (element.dataset.meshClipPlaying === id) motion = setInterval(step, 50);
  }
  /** The gesture last chosen in « Gestes » of a character of the kit (lot CLERK-3). */
  let gesture = '';
  /** Plays a gesture of the game on a copy of a character of the kit, round and round, each part kept within its limits (view only). */
  async function playGesture(id: string) {
    stopMotion();
    const puppet = puppetIn(model.asset.config.parts)?.puppet;
    const chosen = puppet?.tries?.[id] ?? puppet?.gestures[id];
    if (!puppet || !chosen) return;
    gesture = id;
    const { id: played } = model.asset;
    const tracks = new Map((await puppetGestureKeys(puppet, id, true)).map(track => [track.part, track.keys]));
    const { seconds } = chosen;
    stopMotion();
    const since = performance.now() / 1000;
    element.dataset.meshGesturePlaying = id;
    const step = () => {
      const parts = puppetIn(model.asset.config.parts)?.parts;
      if (model.mode !== 'configure' || model.asset.id !== played || !parts || element.closest('[hidden]')) { stopMotion(); return; }
      const time = (performance.now() / 1000 - since) % seconds;
      model.previewPose(new Map(parts.map(({ part, kit }) => {
        const keys = tracks.get(kit.joint.id)!, next = keys.findIndex(key => key[0] > time);
        const b = keys[next < 0 ? keys.length - 1 : next]!, a = next > 0 ? keys[next - 1]! : b;
        const share = b[0] > a[0] ? a[1] + (b[1] - a[1]) * (time - a[0]) / (b[0] - a[0]) : b[1];
        return [part.id, partShareOf(kit, part, jointValue(kit.joint, share))];
      })));
    };
    step();
    if (element.dataset.meshGesturePlaying === id) motion = setInterval(step, 50);
    draw();
  }

  /** « Gestes de CLERK », « Gestes de Z-PET » (lot CLERK-3): what the game will ask of its joints, tried within the limits set here. */
  function gesturesBox() {
    const copy = puppetIn(model.asset.config.parts);
    if (!copy) return undefined;
    const { name, first } = copy.puppet, gestures = { ...copy.puppet.tries, ...copy.puppet.gestures };
    if (!gestures[gesture]) gesture = first;
    const playing = element.dataset.meshGesturePlaying !== undefined;
    const pick = choice(Object.entries(gestures).map(([id, { label, seconds }]) => [id, `${label} (${String(seconds).replace('.', ',')} s)`] as Pair), gesture, value => void playGesture(value), 'Geste à essayer');
    pick.dataset.meshGesture = '';
    const made = box(`Gestes de ${name}`, h('div', { className: 'mesh-row' }, pick,
      button(playing ? 'Arrêter' : 'Jouer', () => { if (playing) { stopMotion(); model.restAll(); draw(); } else void playGesture(gesture); }, playing ? 'Arrête le geste et revient à la pose modelée' : 'Joue le geste en boucle dans la vue', { meshGesturePlay: '' })),
      h('p', { className: 'mesh-note', textContent: `Chaque pièce s’arrête à son min et à son max, comme en jeu. Les gestes se choisissent dans la fiche de ${name} et se modifient dans Animer.` }));
    if (model.asset.config.clips.some(clip => copy.parts.some(({ part }) => clip.parts.includes(part.id)))) {
      made.append(h('p', { className: 'mesh-warning', textContent: `Une pièce prise dans un clip ne suit plus les gestes de ${name} en jeu.` }));
    }
    return made;
  }

  function movePart(part: AssetPart, open: boolean) {
    stopMotion();
    const from = model.preview.get(part.id) ?? 0;
    const to = open ? 1 : 0;
    heading.set(part.id, to);
    const since = performance.now() / 1000;
    element.dataset.meshPartMoving = part.id;
    const step = () => {
      if (model.mode !== 'configure' || !model.asset.config.parts.some(item => item.id === part.id)) { stopMotion(); return; }
      const share = eased(from, to, since, performance.now() / 1000, part.seconds);
      model.setPreview(part.id, share);
      const slider = element.querySelector<HTMLInputElement>(`[data-mesh-part-try="${part.id}"]`);
      if (slider) slider.value = String(share);
      if (share === to) stopMotion();
    };
    step();
    if (motion === undefined && element.dataset.meshPartMoving === part.id) motion = setInterval(step, 50);
  }
  element.dataset.meshInspector = '';

  function assetBox() {
    const { asset } = model;
    const summary = model.summary();
    const label = h('input', { type: 'text', value: asset.label, maxLength: 40 });
    label.setAttribute('aria-label', 'Nom de l’asset');
    label.dataset.meshAssetLabel = '';
    label.onchange = () => model.configure({ label: label.value.trim() || 'Asset' });
    const families = (Object.keys(assetFamilies) as AssetFamily[]).map(id => [id, `${assetFamilies[id].label} (${assetFamilies[id].triangles.join('–')} tri.)`] as Pair);
    const budget = h('p', { className: `mesh-budget mesh-budget-${summary.budget.level}`, textContent: summary.budget.text });
    budget.dataset.meshBudget = summary.budget.level;
    return box('Asset',
      h('label', { className: 'mesh-field' }, h('span', { textContent: 'Nom' }), label),
      h('label', { className: 'mesh-field' }, h('span', { textContent: 'Famille' }), choice(families, asset.family, value => model.configure({ family: value as AssetFamily }), 'Famille de l’asset')),
      row('Taille', `${summary.size.map(value => value.toFixed(2)).join(' × ')} m`, 'size'),
      row('Triangles', String(summary.triangles), 'triangles'),
      budget,
      ...(summary.missing.length ? [h('p', { className: 'mesh-warning', textContent: `Références introuvables : ${summary.missing.join(', ')}.` })] : []));
  }

  function nodeBox(node: AssetNode) {
    const name = h('input', { type: 'text', value: node.label, maxLength: 40 });
    name.setAttribute('aria-label', 'Nom de l’élément');
    name.dataset.meshNodeLabel = '';
    name.onchange = () => model.rename(node.id, name.value);
    const groups = model.asset.nodes.filter(item => item.kind === 'group' && item.id !== node.id).map(item => [item.id, item.label] as Pair);
    const parent = choice([['', '— racine —'], ...groups], node.parent ?? '', value => model.parent(node.id, value || undefined), 'Parent');
    const mesh = model.meshOf(node.id);
    const facts: HTMLElement[] = [];
    if (node.link) facts.push(h('p', { className: 'mesh-note', textContent: `Copie liée de « ${model.node(node.link)?.label ?? node.link} » : elle suit sa géométrie.` }), button('Rendre indépendant', () => model.independent()));
    if (node.asset) facts.push(h('p', { className: 'mesh-note', textContent: `Référence à un asset de « Mes créations » (révision ${node.asset.revision ?? 'dernière'}).` }));
    if (mesh) facts.push(row('Faces · sommets', `${mesh.faces.length} · ${new Set(mesh.faces.flatMap(face => face.verts)).size}`, 'node-faces'));
    if (node.protectedFaces?.length) facts.push(row('Faces protégées', String(node.protectedFaces.length), 'protected'));
    if (node.kind === 'mesh' && !node.asset) {
      const collider = check(node.collider === true, value => model.setCollider(value, [node.id]), 'Boîte de collision de l’asset : non dessinée en jeu, le robot la heurte (COL_ dans Blender)');
      collider.dataset.meshCollider = '';
      facts.push(h('label', { className: 'mesh-field' }, h('span', { textContent: 'Boîte de collision' }), collider));
    }
    return box(node.kind === 'group' ? 'Groupe' : 'Élément',
      h('label', { className: 'mesh-field' }, h('span', { textContent: 'Nom' }), name),
      h('label', { className: 'mesh-field' }, h('span', { textContent: 'Parent' }), parent),
      vector('Position (m)', node.position, value => model.transform(node.id, { position: value }, `pos-${node.id}`), 0.01, 'position'),
      vector('Rotation (°)', node.rotation, value => model.transform(node.id, { rotation: value }, `rot-${node.id}`), 5, 'rotation'),
      vector('Échelle', node.scale, value => model.transform(node.id, { scale: value.map(item => (Math.abs(item) < 0.001 ? 0.001 : item)) as Vec3 }, `scale-${node.id}`), 0.05, 'scale'),
      ...facts);
  }

  function selectionBox() {
    const mesh = model.activeMesh;
    if (!mesh) return box('Sélection', h('p', { className: 'mesh-note', textContent: 'Choisissez un mesh, puis ses points, arêtes ou faces (Tab passe de l’un à l’autre).' }));
    const { faces, vertices } = model.selection;
    const count = model.element === 'face' ? `${faces.length} face(s)` : model.element === 'edge' ? `${model.edges.length} arête(s)` : `${vertices.length} sommet(s)`;
    const move: Vec3 = [0, 0, 0];
    const scale: Vec3 = [1, 1, 1];
    const pivot = model.pivotOf(mesh);
    return box('Sélection',
      row('Choisi', count, 'selection'),
      row('Centre', pivot.map(value => value.toFixed(3)).join(' · '), 'pivot'),
      vector('Déplacer de (m)', move, value => model.moveElements(value), 0.01, 'move-elements'),
      vector('Échelle ×', scale, value => model.scaleElements(value), 0.1, 'scale-elements'),
      h('div', { className: 'mesh-row' }, ...([0, 1, 2] as const).map(axis => button(`↻ ${'XYZ'[axis]} 90°`, () => model.rotateElements(axis, 90), `Tourner la sélection de 90° autour de ${'XYZ'[axis]}`))));
  }

  /**
   * Apparence (docs/59 § 5): the zones of the asset — each material is a zone with its colour, its
   * finish (how it takes the light in the game), whether it glows, whether both sides show — then
   * what the game draws. Faces chosen in the view go to a zone, or become a zone of their own.
   */
  function materialsBox() {
    const { asset } = model;
    // Panels (lot MR-6): measured once per drawing of the box, only when the asset has one.
    pictures = asset.materials.some(material => material.picture || material.relief) ? pictureCost(asset, model.resolve) : undefined;
    extents = pictures ? pictureExtents(asset, model.resolve) : new Map();
    const chosen = model.selection.faces.length;
    const rows = asset.materials.map((material: AssetMaterial, index) => {
      const color = h('input', { type: 'color', value: hex(material.color) });
      color.setAttribute('aria-label', `Couleur de ${material.label}`);
      color.dataset.meshZoneColor = String(index);
      color.onchange = () => model.updateMaterial(index, { color: fromHex(color.value), ...(material.emissive !== undefined ? { emissive: fromHex(color.value) } : {}) });
      const label = h('input', { type: 'text', value: material.label, maxLength: 40 });
      label.setAttribute('aria-label', 'Nom de la zone');
      label.onchange = () => model.updateMaterial(index, { label: label.value.trim() || 'Zone' });
      const finish = h('select');
      finish.setAttribute('aria-label', `Finition de ${material.label}`);
      finish.dataset.meshZoneFinish = String(index);
      const current = finishes.find(item => Math.abs(item.roughness - material.roughness) < 0.01 && Math.abs(item.metalness - material.metalness) < 0.01);
      for (const item of finishes) finish.append(h('option', { value: item.id, textContent: item.label }));
      if (!current) finish.append(h('option', { value: '', textContent: 'Sur mesure' }));
      finish.value = current?.id ?? '';
      finish.onchange = () => {
        const item = finishes.find(entry => entry.id === finish.value);
        if (item) model.updateMaterial(index, { roughness: item.roughness, metalness: item.metalness });
      };
      // Industrial colours are styles of a zone (colour and finish together), not assets.
      const styles = h('div', { className: 'mesh-swatches' }, ...industrialPalette.map(entry => {
        const swatch = button('', () => model.updateMaterial(index, { color: entry.color, roughness: entry.roughness, metalness: entry.metalness, ...(material.emissive !== undefined ? { emissive: entry.color } : {}) }), `${entry.label} : couleur et finition (rugosité ${entry.roughness}, reflectivity ${entry.metalness})`, { meshZoneStyle: hex(entry.color) });
        swatch.className = 'mesh-swatch';
        swatch.style.background = hex(entry.color);
        return swatch;
      }));
      const recipe = h('select');
      recipe.dataset.meshGrainPattern = String(index);
      recipe.append(new Option('Aucun', ''), ...grainPatterns.map(pattern => new Option(grainLabels[pattern], pattern)));
      recipe.value = material.grain?.pattern ?? '';
      recipe.onchange = () => model.updateMaterial(index, { grain: recipe.value ? { ...defaultGrain(recipe.value as GrainPattern), ...material.grain, pattern: recipe.value as GrainPattern } : undefined });
      const grain = material.grain;
      const level = h('select');
      level.append(...grainLevels.map(value => new Option(grainLevelLabels[value], value)));
      level.value = grain?.level ?? 'off';
      level.onchange = () => { if (grain) model.updateMaterial(index, { grain: { ...grain, level: level.value as GrainLevel } }); };
      const grainFields = h('div', { className: 'mesh-stack' },
        h('label', { className: 'mesh-field' }, h('span', { textContent: 'Matière du grain' }), recipe),
        ...(grain ? [
          h('label', { className: 'mesh-field' }, h('span', { textContent: 'Intensité du grain' }), level),
          numberField('Taille du motif du grain (m)', grain.tile, value => model.updateMaterial(index, { grain: { ...grain, tile: Math.min(4, Math.max(0.1, value)) } }), { step: 0.05, min: 0.1, max: 4 }),
          numberField('Microrelief', grain.relief, value => model.updateMaterial(index, { grain: { ...grain, relief: Math.min(1, Math.max(0, value)) } }), { step: 0.05, min: 0, max: 1 }),
        ] : []));
      const uses = model.materialUses(index);
      const details = h('details', { className: 'mesh-material' },
        h('summary', {}, dot(material.color), `${material.label}${material.emissive !== undefined ? ' ✦' : ''}${material.picture ? (material.picture.kind === 'text' ? ' ✎' : ' ▣') : ''}${material.relief ? ' ◩' : ''} · ${uses} face(s)`),
        h('div', { className: 'mesh-row' }, label, color),
        h('label', { className: 'mesh-field' }, h('span', { textContent: 'Finition' }), finish),
        h('span', { className: 'mesh-note', textContent: 'Styles industriels (couleur et finition) :' }),
        styles,
        pictureBlock(material, index),
        reliefBlock(material, index),
        ...(!material.picture && !material.relief && material.emissive === undefined ? [grainFields] : []),
        h('label', { className: 'mesh-field' }, h('span', { textContent: 'Lumineuse' }), check(material.emissive !== undefined, on => model.updateMaterial(index, { emissive: on ? material.color : undefined }), 'Zone lumineuse en jeu (voyant, écran, néon) : sa couleur éclaire, l’intensité suit l’état du voyant')),
        h('label', { className: 'mesh-field' }, h('span', { textContent: 'Deux faces' }), check(!!material.doubleSided, on => model.updateMaterial(index, { doubleSided: on ? true : undefined }), 'Visible des deux côtés (plaque fine, grillage) : coûte plus au rendu')),
        h('details', { className: 'mesh-fine' }, h('summary', { textContent: 'Réglages fins' }),
          numberField('Rugosité', material.roughness, value => model.updateMaterial(index, { roughness: Math.min(1, Math.max(0, value)) }), { step: 0.05, min: 0, max: 1 }),
          numberField('Reflectivity', material.metalness, value => model.updateMaterial(index, { metalness: Math.min(1, Math.max(0, value)) }), { step: 0.05, min: 0, max: 1 })),
        h('div', { className: 'mesh-row' },
          button('Affecter', () => model.assignMaterial(index), 'Mettre les faces choisies dans cette zone', { meshZoneAssign: String(index) }),
          button('Choisir ses faces', () => model.selectMaterial(index), 'Sélectionner les faces de cette zone'),
          button('Supprimer', () => model.removeMaterial(index), 'Supprimer cette zone (si plus aucune face ne l’utilise)')));
      details.dataset.meshMaterial = String(index);
      if (index === model.material) details.open = true;
      details.addEventListener('toggle', () => { if (details.open) model.material = index; });
      return details;
    });
    const glowing = asset.materials.filter(material => material.emissive !== undefined).length;
    const doubled = asset.materials.filter(material => material.doubleSided).length;
    const summary = model.summary();
    return h('div', { className: 'mesh-stack' },
      box('Faces choisies',
        h('p', { className: 'mesh-note', textContent: chosen ? `${chosen} face(s) choisie(s) : peignez-les (P ou une pastille), mettez-les dans une zone (« Affecter »), ou faites-en une zone.` : 'Choisissez des faces dans la vue (clic, Maj + glisser, « Même couleur ») pour les peindre ou en faire une zone.' }),
        h('div', { className: 'mesh-row' },
          button('Nouvelle zone', () => model.newZone(false), 'Les faces choisies forment une zone à part (couleur et finition propres)', { meshNewZone: '' }),
          button('Zone lumineuse', () => model.newZone(true), 'Les faces choisies brillent en jeu (voyant, écran, néon)', { meshNewGlow: '' }))),
      box('Zones de l’asset', ...rows,
        button('+ Zone', () => model.addMaterial({ label: `Zone ${asset.materials.length + 1}`, color: model.color, roughness: 0.7, metalness: 0.1 }), 'Nouvelle zone à la couleur courante (vide)')),
      box('En jeu',
        row('Appels de dessin', String(summary.materials), 'game-calls'),
        row('Zones lumineuses', String(glowing), 'game-glow'),
        row('Zones à deux faces', String(doubled), 'game-double'),
        ...(pictures?.sizes.length ? [row('Images de panneaux', `${pictures.sizes.length} · ${formatBytes(pictures.bytes)} en mémoire`, 'game-pictures')] : []),
        h('p', { className: 'mesh-note', textContent: 'L’affichage « Solide » montre les couleurs et les finitions du jeu. Une zone lumineuse brille selon l’état de l’objet (voyant allumé ou éteint). L’ombre portée se règle par objet dans Construire (un objet solide en porte une).' })));
  }

  /**
   * Panneau (lot MR-6, docs/59 § 10): what the zone shows (a text or an image), its sharpness in
   * the game (pixels per metre) and the size it will be drawn at. A zone without one can take one:
   * its faces without UVs are laid flat by the model (docs/181).
   */
  function pictureBlock(material: AssetMaterial, index: number) {
    const picture = material.picture;
    if (!picture) {
      return h('div', { className: 'mesh-row' }, h('span', { className: 'mesh-note', textContent: 'Panneau :' }),
        button('Texte', () => model.setPicture(index, { kind: 'text', text: 'Texte', ink: 0x1d2a33, density: DEFAULT_DENSITY }), 'Écrire un texte sur les faces de cette zone (sans UV, elles sont dépliées : le texte est sur chaque morceau)', { meshZoneText: String(index) }),
        button('Image…', () => void choosePicture(index), 'Mettre une image sur les faces de cette zone (sans UV, elles sont dépliées : l’image est sur chaque morceau)', { meshZoneImage: String(index) }));
    }
    const density = h('select');
    density.setAttribute('aria-label', 'Netteté en jeu');
    density.dataset.meshPanelDensity = String(index);
    for (const [id, item] of Object.entries(pictureDensities)) density.append(h('option', { value: id, textContent: `${item.label} (${item.perMetre} px/m)` }));
    density.value = picture.density ?? DEFAULT_DENSITY;
    density.onchange = () => model.setPicture(index, { ...picture, density: density.value as PictureDensity });
    const size = pictureSize(extents.get(material), picture.density, picture.kind === 'image' ? sourceSize(picture.texture) : undefined);
    const facts = h('span', { className: 'mesh-note', textContent: `En jeu : ${size.width} × ${size.height} px, ${formatBytes(pictureBytes(size))} en mémoire${picture.kind === 'image' ? ' (WebP dans le modèle)' : ' (PNG net)'}.` });
    facts.dataset.meshPanelSize = `${size.width}x${size.height}`;
    const content: HTMLElement[] = [];
    if (picture.kind === 'text') {
      const text = h('textarea', { className: 'mesh-panel-text', value: picture.text, maxLength: 120, rows: 2 });
      text.setAttribute('aria-label', 'Texte du panneau');
      text.dataset.meshPanelText = String(index);
      text.onchange = () => { const value = text.value.trim(); if (value) model.setPicture(index, { ...picture, text: value }); };
      const ink = h('input', { type: 'color', value: hex(picture.ink) });
      ink.setAttribute('aria-label', 'Couleur du texte');
      ink.dataset.meshPanelInk = String(index);
      ink.onchange = () => model.setPicture(index, { ...picture, ink: fromHex(ink.value) });
      content.push(text, h('label', { className: 'mesh-field' }, h('span', { textContent: 'Encre (fond : couleur de la zone)' }), ink));
    } else {
      content.push(h('div', { className: 'mesh-row' }, h('span', { className: 'mesh-note', textContent: sourceSize(picture.texture) ? `Image ${sourceSize(picture.texture)!.join(' × ')} px` : 'Image du Lab' }),
        button('Changer…', () => void choosePicture(index), 'Choisir une autre image', { meshPanelChange: String(index) })),
        h('label', { className: 'mesh-field' }, h('span', { textContent: 'Motif répété' }), check(!!picture.repeat, on => model.setPicture(index, { ...picture, repeat: on ? 'tile' : undefined }), 'L’image recommence là où les UV dépassent ses bords (carrelage, tôle) ; sinon son bord se prolonge')),
        h('label', { className: 'mesh-field' }, h('span', { textContent: 'Trous de l’image' }), check(!!picture.cutout, on => model.setPicture(index, { ...picture, cutout: on ? true : undefined }), 'Les parties transparentes de l’image sont des trous (grille, feuille)')));
    }
    const block = h('div', { className: 'mesh-panel-box' },
      h('strong', { textContent: picture.kind === 'text' ? 'Panneau texte' : 'Panneau image' }), ...content,
      h('label', { className: 'mesh-field' }, h('span', { textContent: 'Netteté en jeu' }), density), facts,
      button('Retirer', () => model.setPicture(index, undefined), 'La zone redevient une couleur unie', { meshPanelRemove: String(index) }));
    block.dataset.meshPanel = String(index);
    return block;
  }

  /** Relief of a zone (docs/225): how strong, how sharp in the game, laid like the zone's image. */
  function reliefBlock(material: AssetMaterial, index: number) {
    const { relief } = material;
    if (!relief) {
      return h('div', { className: 'mesh-row' }, h('span', { className: 'mesh-note', textContent: 'Relief :' }),
        button('Image de relief…', () => void chooseRelief(index), 'Une image de relief (normal map, vert vers le haut comme dans Blender) creuse la surface sans ajouter de triangles', { meshZoneRelief: String(index) }));
    }
    const density = h('select');
    density.setAttribute('aria-label', 'Netteté du relief en jeu');
    for (const [id, item] of Object.entries(pictureDensities)) density.append(h('option', { value: id, textContent: `${item.label} (${item.perMetre} px/m)` }));
    density.value = relief.density ?? DEFAULT_DENSITY;
    density.onchange = () => model.setRelief(index, { ...relief, density: density.value as PictureDensity });
    const size = pictureSize(extents.get(material), relief.density, sourceSize(relief.texture));
    const block = h('div', { className: 'mesh-panel-box' }, h('strong', { textContent: 'Relief' }),
      numberField('Force', relief.strength, value => model.setRelief(index, { ...relief, strength: Math.min(4, Math.max(0, value)) }), { step: 0.1, min: 0, max: 4 }),
      h('label', { className: 'mesh-field' }, h('span', { textContent: 'Netteté en jeu' }), density),
      h('label', { className: 'mesh-field' }, h('span', { textContent: 'Motif répété' }), check(!!relief.repeat, on => model.setRelief(index, { ...relief, repeat: on ? 'tile' : undefined }), 'Le relief recommence là où les UV dépassent ses bords')),
      h('span', { className: 'mesh-note', textContent: `En jeu : ${size.width} × ${size.height} px, ${formatBytes(pictureBytes(size))} en mémoire.` }),
      h('div', { className: 'mesh-row' }, button('Changer…', () => void chooseRelief(index), 'Choisir une autre image de relief'),
        button('Retirer', () => model.setRelief(index, undefined), 'La zone redevient lisse', { meshReliefRemove: String(index) })));
    block.dataset.meshRelief = String(index);
    return block;
  }

  async function chooseRelief(index: number) {
    const { pickImage } = await import('./picture-picker');
    const picked = await pickImage(document.body);
    if (!picked) return;
    if (!picked.id.startsWith('tex-')) { model.report('Une affiche du jeu n’est pas une image de relief : importez une normal map.'); return; }
    model.setRelief(index, { strength: 1, density: DEFAULT_DENSITY, ...model.asset.materials[index]?.relief, texture: picked.id });
  }

  async function choosePicture(index: number) {
    const { pickImage } = await import('./picture-picker');
    const picked = await pickImage(document.body);
    const current = model.asset.materials[index]?.picture;
    if (picked) model.setPicture(index, { ...(current?.kind === 'image' ? current : {}), kind: 'image', texture: picked.id, density: current?.density ?? DEFAULT_DENSITY });
  }

  /**
   * Cost of the asset for its target type (docs/59 § 8): gauges against the type's budget, then
   * what to do. The target type is the asset's family, chosen here or in « Asset ».
   */
  function costBox() {
    const { asset } = model;
    const cost = assetCost(asset, model.summary(), pictureCost(asset, model.resolve).bytes);
    const families = (Object.keys(assetFamilies) as AssetFamily[]).map(id => [id, `${assetFamilies[id].label} (${assetFamilies[id].triangles[1]} tri.)`] as Pair);
    const target = choice(families, asset.family, value => model.configure({ family: value as AssetFamily }), 'Type visé : le budget du diagnostic');
    target.dataset.meshCostTarget = '';
    const gauges = cost.gauges.map(gauge => {
      const fill = h('span', { className: 'mesh-gauge-fill' });
      fill.style.width = `${Math.min(100, Math.round(gauge.share * 100))}%`;
      const line = h('div', { className: 'mesh-gauge' }, h('span', { textContent: gauge.label }), h('span', { className: 'mesh-gauge-track' }, fill), h('span', { textContent: gauge.text }));
      line.dataset.state = gauge.state;
      line.dataset.meshCostGauge = gauge.id;
      return line;
    });
    const verdict = h('p', { className: 'mesh-cost-verdict', textContent: `${Math.round(cost.share * 100)} % du budget « ${cost.target} »${cost.refused ? ' : refusé par le moteur' : ''}` });
    verdict.dataset.state = cost.state;
    verdict.dataset.meshCostShare = String(Math.round(cost.share * 100));
    return box('Coût en jeu',
      h('label', { className: 'mesh-field' }, h('span', { textContent: 'Type visé' }), target),
      verdict, ...gauges,
      h('ul', { className: 'mesh-cost-advice' }, ...cost.advice.map(text => h('li', { textContent: text }))));
  }

  function diagnosticsBox() {
    const report = model.diagnostics();
    const measured = context.measured();
    const summary = model.summary();
    const facts = [
      row('Triangles (asset)', String(summary.triangles), 'triangles'),
      row('Matériaux utilisés', String(summary.materials), 'materials'),
      row('Appels de dessin (vue, mesurés)', String(measured.calls), 'calls'),
      row('Publié : appels de dessin', String(summary.drawCalls), 'published-calls'),
    ];
    if (!report) return box('Diagnostic', ...facts, h('p', { className: 'mesh-note', textContent: 'Choisissez un mesh pour son diagnostic détaillé.' }));
    const problems: [string, number][] = [
      ['Bords ouverts', report.borderEdges], ['Arêtes non manifold', report.nonManifoldEdges], ['Normales incohérentes', report.flippedEdges],
      ['Faces dégénérées', report.degenerate.length], ['Faces non planes', report.nonPlanar.length], ['Sommets isolés', report.isolatedVertices], ['Sommets en double', report.duplicateVertices],
    ];
    return box('Diagnostic', ...facts,
      row('Mesh actif', `${report.faces} faces · ${report.triangles} tri. · ${report.vertices} sommets`, 'mesh'),
      row('Fermé', report.closed ? 'oui' : 'non', 'closed'),
      row('Mémoire GPU estimée', `${(report.bytes / 1024).toFixed(1)} Kio`, 'bytes'),
      ...problems.map(([label, value]) => row(label, String(value), label)),
      row('Faces sans UV', String(model.uvMissing()), 'uv-missing'));
  }

  function configureBox() {
    const { asset } = model;
    const roles = modelRoles.map(role => [role, modelRoleLabels[role]] as Pair);
    const tags = h('input', { type: 'text', value: asset.tags.join(', ') });
    tags.setAttribute('aria-label', 'Étiquettes');
    tags.onchange = () => model.configure({ tags: [...new Set(tags.value.split(',').map(tag => tag.trim().slice(0, 24)).filter(Boolean))].slice(0, 12) });
    const published = asset.published.slice(-4).reverse().map(entry => h('li', { textContent: `r${entry.revision} → ${entry.model} · ${entry.at.slice(0, 16).replace('T', ' ')}` }));
    const publish = button('Publier dans le catalogue', () => context.publish(), 'Compiler (un appel de dessin par matériau) et ajouter au catalogue « Mes modèles »', { meshPublishSide: '' });
    publish.className = 'primary';
    return box('En jeu',
      h('label', { className: 'mesh-field' }, h('span', { textContent: 'Rôle en jeu' }), choice(roles, asset.config.role, value => model.configure({ config: { role: value as ModelRole } }), 'Rôle de l’objet en jeu')),
      h('label', { className: 'mesh-field' }, h('span', { textContent: 'Solide' }), check(asset.config.solid, value => model.configure({ config: { solid: value } }), 'Le joueur et le robot le heurtent')),
      h('label', { className: 'mesh-field' }, h('span', { textContent: 'Axe (levier, manivelle)' }), choice([['x', 'X'], ['y', 'Y'], ['z', 'Z']], asset.config.axis, value => model.configure({ config: { axis: value as 'x' | 'y' | 'z' } }), 'Axe de rotation')),
      h('label', { className: 'mesh-field' }, h('span', { textContent: 'Étiquettes' }), tags),
      h('label', { className: 'mesh-field' }, h('span', { textContent: 'Statut' }), choice([['draft', 'Brouillon'], ['validated', 'Validé']], asset.status, value => model.configure({ status: value as 'draft' | 'validated' }), 'Statut')),
      h('p', { className: 'mesh-note', textContent: 'Ce qui bouge (pièces mobiles, clips) se règle dans Mouvement : l’atelier Animer et les niveaux le font bouger.' }),
      h('div', { className: 'mesh-row' }, button('Enregistrer', () => context.save(), 'Enregistrer une révision dans « Mes créations » (Ctrl+S)'), publish),
      ...(published.length ? [h('h5', { textContent: 'Publications' }), h('ul', { className: 'mesh-published' }, ...published)] : []));
  }

  /** Collision boxes (lot M10, docs/53 § 7.7): how many, whether the published model uses them, what sticks out. */
  function collidersBox() {
    const report = model.colliders();
    const nodes = model.asset.nodes.filter(node => node.collider);
    const facts: HTMLElement[] = [];
    let text: string;
    if (!nodes.length) text = 'Aucune : le robot heurte la boîte de l’objet entier. Une table, une arche ou un portique ont besoin de boîtes à eux (le robot passe dessous).';
    else if (report.unused) text = `Gardées dans l’asset mais pas publiées : ${report.unused}. Le robot heurte la boîte de l’objet entier.`;
    else text = `${report.boxes.length} boîte(s) publiée(s) : le robot heurte ces boîtes à la place de celle de l’objet entier.`;
    const status = h('p', { className: report.unused ? 'mesh-warning' : 'mesh-note', textContent: text });
    status.dataset.meshCollidersStatus = report.unused ? 'unused' : nodes.length ? 'used' : 'none';
    facts.push(status);
    if (report.outside) facts.push(h('p', { className: 'mesh-warning', textContent: `${report.outside} boîte(s) dépassent l’objet dessiné : elles sont coupées à sa boîte.` }));
    if (report.flat) facts.push(h('p', { className: 'mesh-warning', textContent: `${report.flat} boîte(s) plates (sans épaisseur) ou hors de l’objet : laissées de côté.` }));
    if (nodes.some(node => node.rotation.some(value => Math.abs(value % 90) > 1e-6))) {
      facts.push(h('p', { className: 'mesh-note', textContent: 'Une boîte tournée compte pour la boîte droite qui l’entoure : le moteur ne heurte que des boîtes alignées sur les axes.' }));
    }
    const add = button(model.selection.nodes.length ? 'Boîte autour de la sélection' : 'Boîte autour de l’asset', () => model.addCollider(), 'Une boîte de collision à la taille de ce qui est choisi (un plateau, un pied…)', { meshColliderAdd: '' });
    add.disabled = nodes.length >= MODEL_LIMITS.colliders;
    const list = nodes.map(node => button(node.label, () => model.select([node.id]), 'Choisir cette boîte', { meshColliderNode: node.id }));
    return box(`Collisions (${nodes.length}/${MODEL_LIMITS.colliders})`, ...facts, h('div', { className: 'mesh-row' }, add), ...(list.length ? [h('div', { className: 'mesh-row' }, ...list)] : []));
  }

  /** Parts unfolded by hand in a long list. */
  const unfolded = new Set<string>();

  /** Moving parts (lot M10, docs/53 § 7.6): which node moves, how, about which pivot; « Essayer ». */
  function partsBox() {
    const { asset } = model;
    const node = model.active;
    const own = node ? asset.config.parts.find(part => part.node === node.id) : undefined;
    const carried = node && !own ? partOfNode(asset, node.id) : undefined;
    const head: (Node | string)[] = [];
    if (!node) head.push(h('p', { className: 'mesh-note', textContent: 'Choisissez l’élément qui bouge (porte, couvercle, levier, tiroir…) dans la vue ou l’arborescence.' }));
    else {
      if (!own) {
        const add = button(`Rendre « ${node.label} » mobile`, () => model.addPart(node.id), 'Une pièce mobile tourne ou glisse autour de son pivot (l’origine de l’élément)', { meshPartAdd: '' });
        add.disabled = asset.config.parts.length >= ASSET_PART_LIMIT || node.locked === true;
        head.push(h('div', { className: 'mesh-row' }, add));
        if (carried) head.push(h('p', { className: 'mesh-note', textContent: `Porté par la pièce « ${carried.id} » : il bouge avec elle.` }));
      }
      let preset: PivotPreset = 'center';
      const presets = choice(pivotPresets.map(item => [item.id, item.label] as Pair), preset, value => { preset = value as PivotPreset; }, 'Où placer le pivot');
      presets.dataset.meshPivotPreset = '';
      head.push(h('div', { className: 'mesh-row' },
        h('label', { className: 'mesh-field' }, h('span', { textContent: 'Pivot' }), presets),
        button('Placer', () => model.placePivot(node.id, preset), 'Déplace l’origine de l’élément sur ce côté de sa boîte, sans le déplacer', { meshPivotPlace: '' }),
        button('Sur la sélection', () => model.placePivot(node.id, 'selection'), 'Origine au centre des faces, arêtes ou points choisis (choisis en Modélisation)', { meshPivotSelection: '' })));
      // Where the pivot is in the asset's space; the view's « Pivot » tool moves it freely.
      const at = model.pivotCenter();
      if (at) head.push(row('Pivot (m)', at.map(value => value.toFixed(3)).join(' · '), 'pivot-at'),
        h('p', { className: 'mesh-note', textContent: 'Ailleurs : outil « Pivot » de la vue (G), glisser ses flèches — l’élément ne bouge pas.' }));
    }
    // Many parts: only the chosen one is unfolded, first in the list.
    const many = asset.config.parts.length > 8;
    const list = (many && own ? [own, ...asset.config.parts.filter(part => part !== own)] : asset.config.parts).map(part => {
      const editor = partEditor(part);
      if (!many || part === own) return editor;
      const folded = h('details', { className: 'mesh-part-folded' }, h('summary', { textContent: `${part.id} · ${asset.nodes.find(item => item.id === part.node)?.label.replace('Liaison · ', '') ?? '?'}` }), editor);
      folded.open = unfolded.has(part.id);
      folded.ontoggle = () => { if (folded.open) unfolded.add(part.id); else unfolded.delete(part.id); };
      return folded;
    });
    return box(`Pièces mobiles (${asset.config.parts.length}/${ASSET_PART_LIMIT})`, ...head, ...list,
      ...(list.length ? [] : [h('p', { className: 'mesh-note', textContent: 'Aucune : l’asset est d’un seul bloc. Choisissez un élément, puis faites-en une pièce qui tourne ou qui glisse.' })]));
  }

  function partEditor(part: AssetPart) {
    const node = model.asset.nodes.find(item => item.id === part.node);
    const field = (name: string) => `part-${part.id}-${name}`;
    const kind = choice([['turn', 'Tourne'], ['slide', 'Glisse']], part.kind, value => model.updatePart(part.id, value === part.kind ? {} : { kind: value as AssetPart['kind'], travel: value === 'slide' ? 0.3 : 90, min: undefined }), 'Mouvement');
    kind.dataset.meshField = field('kind');
    const axis = choice([['x', 'X'], ['y', 'Y'], ['z', 'Z']], part.axis, value => model.updatePart(part.id, { axis: value as AssetPart['axis'] }), 'Axe (repère de l’élément)');
    axis.dataset.meshField = field('axis');
    const input = choice([['in', 'Entrée (fermé/ouvert)'], ['value', 'Valeur 0–1']], part.input, value => model.updatePart(part.id, { input: value as AssetPart['input'] }), 'Commandée par');
    input.dataset.meshField = field('input');
    // Notches of a part moved by a number (version 4): the share of the travel for steps 1, 2, 3…
    const notchRows: HTMLElement[] = [];
    if (part.input === 'value') {
      const notches = h('input', { type: 'text', value: notchValues(part.positions).map(value => String(value)).join(' '), placeholder: '0 100' });
      notches.dataset.meshField = field('positions');
      notches.title = 'Part de la course pour le nombre reçu 1, 2, 3… en % (ex. 0 25 50 100). Vide : 1 au repos, 2 à fond.';
      notches.setAttribute('aria-label', `Crans de ${part.id} (%)`);
      notches.onchange = () => {
        const read = readNotches(notches.value);
        if (typeof read === 'string') { model.report(read); notches.value = notchValues(part.positions).join(' '); return; }
        model.updatePart(part.id, { positions: read });
      };
      notchRows.push(h('label', { className: 'mesh-field' }, h('span', { textContent: 'Crans (%)' }), notches));
      const steps = part.positions ? ('table' in part.positions ? part.positions.table.length : part.positions.step === 0 ? 1 : 3) : 2;
      const shown = part.positions ?? { start: 0, step: 100 };
      notchRows.push(h('p', { className: 'mesh-note', textContent: part.positions ? `Crans : ${positionsText(part.positions, '%')}.` : 'Sans crans : 1 au repos, 2 à fond.' }));
      notchRows.push(h('div', { className: 'mesh-row' }, ...Array.from({ length: steps }, (_, k) => {
        const share = positionAt(shown, k + 1) / 100;
        return button(String(k + 1), () => { model.setPreview(part.id, share); draw(); }, `Essayer le cran ${k + 1} (${Math.round(share * 100)} % de la course)`, { meshPartNotch: `${part.id}:${k + 1}` });
      })));
    }
    if (part.input === 'in') {
      // While it moves, the way it goes decides; at rest, where it stands (left Mouvement: closed).
      const open = ((element.dataset.meshPartMoving === part.id ? heading.get(part.id) : undefined) ?? model.preview.get(part.id) ?? 0) < 0.5;
      notchRows.push(h('div', { className: 'mesh-row' }, button(open ? 'Ouvrir' : 'Fermer', () => { movePart(part, open); draw(); },
        `${open ? 'Ouvre' : 'Ferme'} la pièce en ${String(part.seconds).replace('.', ',')} s, comme l’entrée du niveau (vue seulement)`, { meshPartRun: part.id })));
    }
    // Liaisons (lot AR-1, docs/105): what the part hangs on, its two ends, its value while tried.
    const unit = part.kind === 'turn' ? '°' : 'm';
    const amountText = (share: number) => `${String(Math.round(partAmount(part, share) * (part.kind === 'turn' ? 1 : 100)) / (part.kind === 'turn' ? 1 : 100)).replace('.', ',')} ${unit}`;
    const tryout = h('input', { type: 'range', min: '0', max: '1', step: '0.01', value: String(model.preview.get(part.id) ?? modelledShare(part)) });
    tryout.setAttribute('aria-label', `Essayer ${part.id}`);
    tryout.dataset.meshPartTry = part.id;
    const reading = h('output', { className: 'mesh-part-value', textContent: amountText(Number(tryout.value)) });
    reading.dataset.meshPartValue = part.id;
    tryout.oninput = () => { stopMotion(); heading.delete(part.id); model.setPreview(part.id, Number(tryout.value)); reading.textContent = amountText(Number(tryout.value)); };
    const carrier = node?.parent !== undefined ? partOfNode(model.asset, node.parent) : undefined;
    const inside = new Set(subtree(model.asset, part.node));
    // Any other part can carry it (lot AR-6): a mesh first gets a joint around it.
    const carriers = model.asset.config.parts.filter(other => other.id !== part.id && !inside.has(other.node));
    const hung = choice([['', 'Le corps (fixe)'], ...carriers.map(other => [other.id, `${other.id} · ${model.node(other.node)?.label ?? ''}`] as Pair)], carrier?.id ?? '', value => {
      const target = model.asset.config.parts.find(other => other.id === value);
      model.attach(part.node, target?.node);
    }, 'Accrochée à : la pièce qui la porte, elle suit ses mouvements (un avant-bras suit le bras)');
    hung.dataset.meshField = field('carrier');
    const limits = part.kind === 'turn' ? { step: 5, min: -3600, max: 3600 } : { step: 0.05, min: -10, max: 10 };
    // Moved by a number (lot CLERK-3): where it waits while none comes.
    const rest = part.input === 'value' ? choice([['min', 'À son min'], ['model', 'À la pose modelée']], part.rest ?? 'min', value => model.updatePart(part.id, { rest: value === 'model' ? 'model' : undefined }), 'Où elle est quand rien ne la commande') : undefined;
    if (rest) rest.dataset.meshField = field('rest');
    const section = h('div', { className: 'mesh-part' },
      h('h5', { textContent: `${part.id} · ${node?.label ?? '?'}` }),
      h('label', { className: 'mesh-field' }, h('span', { textContent: 'Accrochée à' }), hung),
      h('div', { className: 'mesh-row' }, h('label', { className: 'mesh-field' }, h('span', { textContent: 'Mouvement' }), kind), h('label', { className: 'mesh-field' }, h('span', { textContent: 'Axe' }), axis)),
      h('div', { className: 'mesh-row' },
        numberField(`Min (${unit})`, part.min ?? 0, value => model.updatePart(part.id, { min: value || undefined }), { ...limits, data: field('min') }),
        numberField(`Max (${unit})`, part.travel, value => model.updatePart(part.id, { travel: value }), { ...limits, data: field('travel') })),
      h('p', { className: 'mesh-note', textContent: `Curseur à 0 : ${amountText(0)} ; à fond : ${amountText(1)}. 0 ${unit} = la pose modelée.` }),
      ...(rest ? [h('label', { className: 'mesh-field' }, h('span', { textContent: 'Au repos' }), rest)] : []),
      h('label', { className: 'mesh-field' }, h('span', { textContent: 'Commandée par' }), input),
      numberField('Durée (s)', part.seconds, value => model.updatePart(part.id, { seconds: value }), { step: 0.1, min: 0, max: 10, data: field('seconds') }),
      ...notchRows,
      h('label', { className: 'mesh-field' }, h('span', { textContent: 'Essayer' }), tryout, reading),
      h('div', { className: 'mesh-row' },
        button('Choisir', () => model.select([part.node]), 'Sélectionner l’élément de cette pièce', { meshPartSelect: part.id }),
        button('Retirer', () => model.removePart(part.id), 'L’élément redevient fixe (il reste dans l’asset)', { meshPartRemove: part.id })));
    section.dataset.meshPart = part.id;
    return section;
  }

  /** Skeleton kept from a rigged GLB (docs/225): what plays each of its animations. */
  function skinBox(skin: AssetSkin) {
    const rows = skin.clips.map(clip => {
      const input = choice([['in', 'Entrée : aller, puis retour'], ['value', 'Valeur : part de l’animation'], ['loop', 'Boucle tant que l’entrée est active']], clip.input,
        value => model.updateSkinClip(clip.id, { input: value as AssetSkinClip['input'] }), `Commande de l’animation ${clip.name}`);
      input.dataset.meshSkinInput = clip.id;
      const parts: HTMLElement[] = [h('strong', { textContent: `${clip.name} · ${clip.seconds.toFixed(1)} s` }), h('label', { className: 'mesh-field' }, h('span', { textContent: 'Commande' }), input)];
      if (clip.input === 'value') {
        const notches = h('input', { type: 'text', value: notchValues(clip.positions).map(value => String(value)).join(' '), placeholder: '0 100' });
        notches.title = 'Part de l’animation pour le nombre reçu 1, 2, 3… en % (ex. 0 50 100). Vide : 1 au départ, 2 à la fin.';
        notches.setAttribute('aria-label', `Crans de l’animation ${clip.name} (%)`);
        notches.onchange = () => {
          const read = readNotches(notches.value);
          if (typeof read === 'string') { model.report(read); notches.value = notchValues(clip.positions).join(' '); return; }
          model.updateSkinClip(clip.id, { positions: read });
        };
        parts.push(h('label', { className: 'mesh-field' }, h('span', { textContent: 'Crans (%)' }), notches));
      }
      parts.push(h('div', { className: 'mesh-row' }, button('Retirer', () => model.removeSkinClip(clip.id), 'Le modèle publié n’aura plus cette animation', { meshSkinClipRemove: clip.id })));
      const section = h('div', { className: 'mesh-panel-box' }, ...parts);
      section.dataset.meshSkinClip = clip.id;
      return section;
    });
    const made = box(`Squelette (${skin.bones} os)`,
      h('p', { className: 'mesh-note', textContent: 'La forme se modifie au repos ; publiée, chaque point suit les os de la surface d’origine la plus proche. Ses animations se jouent en jeu, une fois l’objet posé et commandé.' }),
      ...rows, h('div', { className: 'mesh-row' }, button('Retirer le squelette', () => model.removeSkin(), 'Garder la forme au repos, sans os ni animation', { meshSkinRemove: '' })));
    made.dataset.meshSkin = '';
    return made;
  }

  /** Clips (document v5, docs/53 § 7.6 bis): several parts moved by keys in time; « Jouer ». */
  function clipsBox() {
    const { asset } = model;
    const add = button('Nouveau clip', () => model.addClip(), 'Un clip anime ensemble des pièces mobiles par des clés dans le temps (publié comme animation du modèle)', { meshClipAdd: '' });
    add.disabled = !model.freeParts().length || asset.config.clips.length + (asset.skin?.clips.length ?? 0) >= ASSET_CLIP_LIMIT;
    const list = asset.config.clips.map(clip => clipEditor(clip));
    return box(`Clips (${asset.config.clips.length}/${ASSET_CLIP_LIMIT})`, h('div', { className: 'mesh-row' }, add), ...list,
      ...(list.length ? [] : [h('p', { className: 'mesh-note', textContent: asset.config.parts.length
        ? 'Aucun : chaque pièce suit l’entrée seule. Un clip enchaîne plusieurs pièces (ouvrir la porte puis sortir le tiroir).'
        : 'Rendez d’abord des éléments mobiles : un clip anime des pièces.' })]));
  }

  function clipEditor(clip: AssetClip) {
    const field = (name: string) => `clip-${clip.id}-${name}`;
    const duration = clipDuration(clip);
    const input = choice([['in', 'Entrée : aller, puis retour'], ['value', 'Valeur : part du clip'], ['loop', 'Boucle tant que l’entrée est active']], clip.input,
      value => model.updateClip(clip.id, { input: value as AssetClip['input'] }), `Commande du clip ${clip.id}`);
    input.dataset.meshField = field('input');
    const rows: HTMLElement[] = [];
    if (clip.input === 'value') {
      const notches = h('input', { type: 'text', value: notchValues(clip.positions).map(value => String(value)).join(' '), placeholder: '0 100' });
      notches.dataset.meshField = field('notches');
      notches.title = 'Part du clip pour le nombre reçu 1, 2, 3… en % (ex. 0 50 100). Vide : 1 au départ, 2 à la fin.';
      notches.setAttribute('aria-label', `Crans du clip ${clip.id} (%)`);
      notches.onchange = () => {
        const read = readNotches(notches.value);
        if (typeof read === 'string') { model.report(read); notches.value = notchValues(clip.positions).join(' '); return; }
        model.updateClip(clip.id, { positions: read });
      };
      rows.push(h('label', { className: 'mesh-field' }, h('span', { textContent: 'Crans (%)' }), notches));
    }
    // Which parts the clip moves; a part of another clip cannot join.
    const free = new Set(model.freeParts().map(part => part.id));
    const partChecks = model.asset.config.parts.map(part => {
      const on = clip.parts.includes(part.id);
      const control = check(on, value => model.setClipPart(clip.id, part.id, value), `${part.id} dans le clip ${clip.id}`);
      control.dataset.meshClipPart = `${clip.id}:${part.id}`;
      control.disabled = !on && !free.has(part.id);
      return h('label', { className: 'mesh-check' }, control, h('span', { textContent: part.id }));
    });
    const keys = clip.keys.map((key, k) => {
      const at = numberField(`Clé ${k + 1} (s)`, key.at, value => model.setClipKey(clip.id, k, { at: value }), { step: 0.1, min: 0, max: MODEL_LIMITS.clipSeconds, data: field(`key-${k}-at`) });
      if (k === 0) at.querySelector('input')!.disabled = true;
      const shares = clip.parts.map((part, p) => {
        const slider = h('input', { type: 'range', min: '0', max: '1', step: '0.01', value: String(key.shares[p]) });
        slider.setAttribute('aria-label', `Part de ${part} à la clé ${k + 1}`);
        slider.dataset.meshClipShare = `${clip.id}:${k}:${part}`;
        slider.oninput = () => {
          stopMotion();
          if (model.setClipKey(clip.id, k, { shares: { [part]: Number(slider.value) } }, `clip-share-${clip.id}-${k}-${part}`)) showClip(clip.id, key.at);
        };
        slider.onchange = () => model.seal();
        return h('label', { className: 'mesh-field' }, h('span', { textContent: part }), slider);
      });
      // How the clip arrives at the key (as R-01's gestures): not on the first key, the start.
      const arrival: HTMLElement[] = [];
      if (k) {
        const ease = choice([['smooth', 'Douce (lente au départ et à l’arrivée)'], ['linear', 'Régulière'], ['snap', 'Sèche (saut à l’instant de la clé)']], key.ease ?? 'linear',
          value => model.setClipKey(clip.id, k, { ease: value as 'smooth' | 'linear' | 'snap' }), `Arrivée à la clé ${k + 1} du clip ${clip.id}`);
        ease.dataset.meshField = field(`key-${k}-ease`);
        arrival.push(h('label', { className: 'mesh-field' }, h('span', { textContent: 'Arrivée' }), ease));
      }
      const row = h('div', { className: 'mesh-clip-key' }, at, ...arrival, ...shares, h('div', { className: 'mesh-row' },
        button('Voir', () => { stopMotion(); showClip(clip.id, key.at); }, `Montre la pose de la clé ${k + 1} dans la vue`, { meshClipKeyShow: `${clip.id}:${k}` }),
        ...(k ? [button('Retirer', () => model.removeClipKey(clip.id, k), `Retire la clé ${k + 1}`, { meshClipKeyRemove: `${clip.id}:${k}` })] : [])));
      row.dataset.meshClipKey = `${clip.id}:${k}`;
      return row;
    });
    const time = h('input', { type: 'range', min: '0', max: String(duration), step: '0.01', value: String(Math.min(duration, clipTimes.get(clip.id) ?? 0)) });
    time.setAttribute('aria-label', `Instant du clip ${clip.id}`);
    time.dataset.meshClipTime = clip.id;
    time.oninput = () => { stopMotion(); showClip(clip.id, Number(time.value)); };
    const playing = element.dataset.meshClipPlaying === clip.id;
    const section = h('div', { className: 'mesh-part mesh-clip' },
      h('h5', { textContent: `${clip.id} · ${String(duration).replace('.', ',')} s` }),
      h('label', { className: 'mesh-field' }, h('span', { textContent: 'Commandé par' }), input),
      ...rows,
      h('div', { className: 'mesh-row mesh-clip-parts' }, ...partChecks),
      clipStrip(clip),
      clipCurves(clip),
      ...keys,
      h('div', { className: 'mesh-row' },
        button('Ajouter une clé', () => model.addClipKey(clip.id, clipTimes.has(clip.id) && !clip.keys.some(key => Math.abs(key.at - clipTimes.get(clip.id)!) < 0.005) && clipTimes.get(clip.id)! > 0 && clipTimes.get(clip.id)! < duration ? clipTimes.get(clip.id) : undefined),
          'Une clé à l’instant montré (entre deux clés), sinon une seconde après la dernière', { meshClipKeyAdd: clip.id })),
      h('label', { className: 'mesh-field' }, h('span', { textContent: 'Essayer' }), time),
      h('div', { className: 'mesh-row' },
        button(playing ? 'Arrêter' : 'Jouer', () => { if (playing) stopMotion(); else playClip(clip.id); draw(); }, clip.input === 'loop' ? 'Joue le clip en boucle dans la vue, jusqu’à « Arrêter »' : `Joue le clip de 0 à ${duration} s dans la vue`, { meshClipPlay: clip.id }),
        button('Retirer le clip', () => { stopMotion(); clipTimes.delete(clip.id); model.removeClip(clip.id); }, 'Les pièces restent mobiles, chacune suit de nouveau l’entrée seule', { meshClipRemove: clip.id })));
    section.dataset.meshClip = clip.id;
    return section;
  }

  /**
   * Articulations (lot AR-4, greg 2026-12-18): with nothing chosen, every moving part of the
   * assembly as one slider, from its min to its max, its value read beside it. The view's circles
   * and segments do the same by hand; « Choisir » goes to the part's own settings.
   */
  function jointsBox() {
    const { parts } = model.asset.config;
    // « cuisse-avant-droite » reads as words; its identifier stays in its own settings (FINITION-9).
    const spoken = (id: string) => { const words = id.replace(/-/g, ' '); return words.charAt(0).toUpperCase() + words.slice(1); };
    const kits = new Map(puppetIn(parts)?.parts.map(({ part, kit }) => [part.id, kit]));
    let group: string | undefined;
    const rows = parts.flatMap(part => {
      const kit = kits.get(part.id);
      const unit = part.kind === 'turn' ? '°' : 'm';
      const read = (share: number) => `${String(Math.round(partAmount(part, share) * (unit === 'm' ? 1000 : 1)) / (unit === 'm' ? 1000 : 1)).replace('.', ',')} ${unit}`;
      const share = model.preview.get(part.id) ?? modelledShare(part);
      // A thousandth: a hundredth of a whole turn is 3.6°, and the modelled pose would not read 0.
      const slider = h('input', { type: 'range', min: '0', max: '1', step: '0.001', value: String(share) });
      slider.setAttribute('aria-label', `${part.id} : de ${part.min ?? 0} à ${part.travel} ${unit}`);
      slider.dataset.meshJointTry = part.id;
      const value = h('output', { className: 'mesh-part-value', textContent: read(share) });
      value.dataset.meshJointValue = part.id;
      slider.oninput = () => {
        stopMotion();
        heading.delete(part.id);
        model.posePart(part.id, Number(slider.value));
        value.textContent = read(Number(slider.value));
      };
      const name = button(kit?.label ?? spoken(part.id), () => model.select([part.node]), `Choisir « ${model.node(part.node)?.label ?? part.id} » et régler sa liaison`, { meshJointSelect: part.id });
      name.className = 'mesh-joint-name';
      // Its two ends, on each side of its slider: set here, or one by one in the part's own settings.
      const limits = unit === '°' ? { step: 5, min: -3600, max: 3600 } : { step: 0.01, min: -10, max: 10 };
      const end = (label: string, at: number, data: string, change: (value: number) => void) => {
        const control = numberField(`${label} (${unit})`, unit === '°' ? Math.round(at * 10) / 10 : at, change, { ...limits, data: `joint-${part.id}-${data}` }).querySelector('input')!;
        control.title = `${label} de « ${kit?.label ?? part.id} », en ${unit}`;
        return control;
      };
      const line = h('div', { className: 'mesh-joint' }, name, value,
        end('Min', part.min ?? 0, 'min', low => model.updatePart(part.id, { min: low || undefined })), slider, end('Max', part.travel, 'travel', high => model.updatePart(part.id, { travel: high })));
      line.dataset.meshJoint = part.id;
      if (!kit || kit.joint.group === group) return [line];
      group = kit.joint.group;
      return [h('h5', { className: 'mesh-joint-group', textContent: group }), line];
    });
    return box(`Articulations (${parts.length})`, ...rows,
      h('p', { className: 'mesh-note', textContent: 'De chaque côté du curseur : le min et le max de la pièce (0 : la pose modelée). Dans la vue : glissez un cercle (rotation) ou un trait (translation) pour bouger la pièce.' }));
  }

  /** « Particules » (docs/175): what comes out of the asset; each object placed from it starts with them. */
  function particlesBox() {
    const { asset } = model;
    const jets = asset.config.particles ?? [];
    const spotOn = () => {
      const whole = nodesBounds(asset, asset.nodes.filter(node => node.parent === undefined).map(node => node.id), true);
      const part = nodesBounds(asset, model.selection.nodes, true) ?? whole;
      if (!whole || !part) return [0, 0.5, 0] as const;
      const share = (value: number, k: number) => Math.max(-1, Math.min(1, round((value - (whole.min[k]! + whole.max[k]!) / 2) / Math.max(1e-3, whole.max[k]! - whole.min[k]!), 3)));
      return [share((part.min[0]! + part.max[0]!) / 2, 0), share(part.max[1]!, 1), share((part.min[2]! + part.max[2]!) / 2, 2)] as const;
    };
    const write = (next: ParticleJet[]) => model.configure({ config: { particles: next } });
    const made = box('Particules', h('p', { className: 'mesh-note', textContent: 'Vapeur, étincelles, gouttes… Chaque objet posé depuis cet asset part avec ce réglage, puis se règle à part dans Construire.' }), particlesSheet({
      jets, whens: ['always', 'work', 'clip'], works: 'Pendant que l’objet est en marche', shares: jets.some(jet => jet.during), sources: [], spot: spotOn(),
      write: (next, live) => { if (live) context.particles(next); else write(next); },
      pick: { label: 'Mettre sur la pièce choisie', title: 'Elles sortent du dessus de l’élément sélectionné', run: rank => write(jets.map((jet, k) => (k === rank ? { ...jet, at: [...spotOn()] } : jet))) },
    }));
    made.dataset.meshParticles = '';
    return made;
  }

  function draw() {
    context.particles(model.mode === 'configure' ? model.asset.config.particles ?? [] : []);
    const node = model.active;
    const parts: HTMLElement[] = [assetBox()];
    if (!node && (model.mode === 'assemble' || model.mode === 'configure') && model.asset.config.parts.length) parts.push(jointsBox());
    switch (model.mode) {
      case 'assemble':
        if (node) parts.push(nodeBox(node));
        else parts.push(box('Élément', h('p', { className: 'mesh-note', textContent: 'Cliquez un élément dans la vue ou l’arborescence. Maj + glisser : sélection par rectangle.' })));
        break;
      case 'model':
        parts.push(selectionBox());
        if (node) parts.push(nodeBox(node));
        break;
      case 'paint':
        parts.push(materialsBox());
        break;
      case 'optimize':
        parts.push(costBox(), diagnosticsBox());
        if (node && model.activeMesh) parts.push(box('Faces protégées', h('p', { className: 'mesh-note', textContent: 'Les faces d’indice (symboles, codes, repères) protégées ne sont jamais retirées, fusionnées ni simplifiées.' }),
          h('div', { className: 'mesh-row' }, button('Protéger la sélection', () => model.protect(true)), button('Libérer', () => model.protect(false)))));
        break;
      case 'configure':
        parts.push(...[gesturesBox() ?? []].flat(), ...(model.asset.skin ? [skinBox(model.asset.skin)] : []), partsBox(), clipsBox(), particlesBox());
        break;
      case 'game':
        parts.push(collidersBox(), configureBox());
        break;
    }
    // Inputs keep their focus when the panel is drawn again by their own change.
    const focused = document.activeElement instanceof HTMLElement && element.contains(document.activeElement) ? document.activeElement.dataset.meshField : undefined;
    element.replaceChildren(...parts);
    if (focused) {
      // A key removed from a strip: the focus goes to the key before it.
      const before = /^clip-mark-.+-(\d+)$/.test(focused) ? focused.replace(/(\d+)$/, index => String(Math.max(0, Number(index) - 1))) : undefined;
      (element.querySelector<HTMLElement>(`[data-mesh-field="${focused}"]`) ?? (before ? element.querySelector<HTMLElement>(`[data-mesh-field="${before}"]`) : null))?.focus();
    }
    clipFocus.restore();
  }

  /** The « Essayer » sliders follow a pose set elsewhere (a part posed by hand in the view). */
  function syncPreview() {
    for (const slider of element.querySelectorAll<HTMLInputElement>('[data-mesh-part-try], [data-mesh-joint-try]')) {
      const id = slider.dataset.meshPartTry ?? slider.dataset.meshJointTry!;
      const part = model.asset.config.parts.find(item => item.id === id);
      const value = String(model.preview.get(id) ?? (part ? modelledShare(part) : 0));
      if (slider.value !== value) slider.value = value;
      // The value read beside it follows too (a part posed by hand in the view).
      const reading = slider.parentElement?.querySelector<HTMLOutputElement>('output.mesh-part-value');
      if (part && reading) {
        const unit = part.kind === 'turn' ? '°' : 'm';
        const fine = unit === 'm' ? 1000 : 1;
        reading.textContent = `${String(Math.round(partAmount(part, Number(value)) * fine) / fine).replace('.', ',')} ${unit}`;
      }
    }
  }

  /** Plays a clip just opened, its button saying so. */
  function play(id: string) {
    playClip(id);
    draw();
  }

  return { element, draw, syncPreview, play, playGesture };
}
