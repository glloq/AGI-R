import { ZZFX_PARAMS, type ZzfxParam } from '../../audio/zzfx';
import { button, el } from '../dom';
import { PARAM_INFO, type ZzfxValues } from './zzfx-presets';

const HANDLES = [
  { key: 'attack', name: 'Attaque', glyph: 'A' },
  { key: 'decay', name: 'Déclin', glyph: 'D' },
  { key: 'sustain', name: 'Tenue', glyph: 'T' },
] as const;
type Handle = typeof HANDLES[number]['key'];
const get = (values: readonly number[], key: ZzfxParam) => values[ZZFX_PARAMS.indexOf(key)]!;
const place = (values: ZzfxValues, key: ZzfxParam, value: number) => {
  const { max, min, step } = PARAM_INFO[key];
  values[ZZFX_PARAMS.indexOf(key)] = Number(Math.max(min, Math.min(max, Math.round(value / step) * step)).toFixed(4));
};

/** Move a boundary by a delta; leave the lengths of neighbouring segments intact. */
export function adjustEnvelope(values: readonly number[], key: Handle, seconds: number, level?: number): ZzfxValues {
  const next = [...values];
  if (seconds !== 0) place(next, key, get(values, key) + seconds);
  if (key === 'decay' && level !== undefined && level !== 0) place(next, 'sustainVolume', get(values, 'sustainVolume') + level);
  return next;
}

const secondsLabel = (value: number) => `${value.toLocaleString('fr-FR', { maximumFractionDigits: 3 })} s`;

export function envelopeEditor(commit: (values: ZzfxValues) => void, showValueAtPoint = false) {
  const plot = el('div', { className: 'zzfx-envelope-plot' });
  const pointValue = el('span', { className: 'zzfx-envelope-point-value', ariaHidden: 'true', hidden: true });
  const readout = el('p', { className: 'zzfx-envelope-values' });
  const help = el('p', { className: 'hint' }, 'A : attaque · D : déclin et niveau · T : tenue. Glisser ou utiliser les flèches (Maj : grands pas).');
  const root = el('div', { className: 'zzfx-envelope', ariaLabel: 'Enveloppe ZzFX' }, plot, readout, help);
  const namespace = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(namespace, 'svg');
  svg.setAttribute('viewBox', '0 0 100 100');
  svg.setAttribute('preserveAspectRatio', 'none');
  svg.setAttribute('aria-hidden', 'true');
  const curve = document.createElementNS(namespace, 'polyline');
  const guides = document.createElementNS(namespace, 'path');
  svg.append(guides, curve);
  plot.append(svg);
  let current: readonly number[] = [];
  let scale = 1;
  let dragging = false;
  let active: Handle | undefined;

  const points = HANDLES.map(({ key, name, glyph }) => {
    const handle = button(glyph, () => {}, name);
    handle.dataset.envelopeHandle = key;
    handle.setAttribute('role', 'slider');
    handle.setAttribute('aria-label', name);
    handle.setAttribute('aria-valuemin', '0');
    handle.setAttribute('aria-valuemax', String(PARAM_INFO[key].max));
    if (showValueAtPoint) {
      handle.onfocus = () => { active = key; if (current.length) paint(current, scale); };
      handle.onblur = () => { active = undefined; pointValue.hidden = true; };
    }
    handle.onkeydown = event => {
      if (dragging) return;
      const sign = event.key === 'ArrowRight' || event.key === 'ArrowUp' ? 1 : -1;
      if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
        event.preventDefault();
        commit(adjustEnvelope(current, key, sign * PARAM_INFO[key].step * (event.shiftKey ? 10 : 1)));
      } else if (key === 'decay' && (event.key === 'ArrowUp' || event.key === 'ArrowDown')) {
        event.preventDefault();
        commit(adjustEnvelope(current, key, 0, sign * (event.shiftKey ? 0.1 : 0.01)));
      }
    };
    handle.onpointerdown = event => {
      if (event.button !== 0 || dragging) return;
      const rect = plot.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      event.preventDefault();
      handle.focus();
      const start = current;
      const frozen = scale;
      const from = { x: event.clientX, y: event.clientY };
      let next = [...start];
      dragging = true;
      handle.setPointerCapture(event.pointerId);
      handle.onpointermove = move => {
        next = adjustEnvelope(start, key, (move.clientX - from.x) * frozen / (rect.width * 0.88),
          key === 'decay' ? (from.y - move.clientY) / (rect.height * 0.64) : undefined);
        // Only redraw the small curve while dragging. The shared designer resynthesizes on release.
        paint(next, frozen);
      };
      const end = (cancel: boolean) => {
        if (!dragging) return;
        dragging = false;
        handle.onpointermove = handle.onpointerup = handle.onpointercancel = handle.onlostpointercapture = null;
        if (cancel) render(start);
        else commit(next);
      };
      handle.onpointerup = () => end(false);
      handle.onpointercancel = () => end(true);
      handle.onlostpointercapture = () => end(true);
    };
    plot.append(handle);
    return handle;
  });

  if (showValueAtPoint) plot.append(pointValue);

  function paint(values: readonly number[], span: number) {
    const attack = get(values, 'attack');
    const decline = get(values, 'decay');
    const hold = get(values, 'sustain');
    const release = get(values, 'release');
    const level = Math.min(1, Math.max(0, get(values, 'sustainVolume')));
    const x = (time: number) => 6 + 88 * Math.min(1, time / span);
    const y = 82 - level * 64;
    const anchors = [[x(attack), 18], [x(attack + decline), y], [x(attack + decline + hold), y]] as const;
    const end = x(attack + decline + hold + release);
    curve.setAttribute('points', `6,82 ${anchors.map(point => point.join(',')).join(' ')} ${end},82 94,82`);
    const labels = ['Attaque', 'Déclin', 'Tenue'];
    // Spread only the controls if boundaries coincide; the curve keeps the real timing.
    const spacing = 15;
    const horizontal = anchors.map(([px], i) => Math.min(93 - (2 - i) * spacing, Math.max(7 + i * spacing, px)));
    for (let i = 1; i < horizontal.length; i++) horizontal[i] = Math.max(horizontal[i]!, horizontal[i - 1]! + spacing);
    const guide = anchors.map(([px, py], i) => {
      const handle = points[i]!;
      const shownX = horizontal[i]!;
      const value = get(values, HANDLES[i]!.key);
      handle.style.left = `${shownX}%`;
      handle.style.top = `${py}%`;
      handle.setAttribute('aria-valuenow', String(value));
      handle.setAttribute('aria-valuetext', `${secondsLabel(value)}${i === 1 ? `, niveau tenu ${Math.round(level * 100)} %` : ''}`);
      handle.title = `${labels[i]} : ${handle.getAttribute('aria-valuetext')}`;
      if (active === HANDLES[i]!.key) {
        pointValue.textContent = i === 1 ? `${secondsLabel(value)} · ${Math.round(level * 100)} %` : secondsLabel(value);
        pointValue.style.left = `clamp(2.5rem, ${shownX}%, calc(100% - 2.5rem))`;
        pointValue.style.top = `${py}%`;
        pointValue.classList.toggle('is-below', py < 45);
        pointValue.hidden = false;
      }
      return `M${px} ${py}H${shownX}`;
    });
    guides.setAttribute('d', guide.join(' '));
    readout.textContent = `Attaque ${secondsLabel(attack)} · Déclin ${secondsLabel(decline)} · Tenue ${secondsLabel(hold)} (${Math.round(level * 100)} %) · Fin ${secondsLabel(release)}`;
  }

  function render(values: readonly number[]) {
    current = values;
    const total = get(values, 'attack') + get(values, 'decay') + get(values, 'sustain') + get(values, 'release');
    scale = Math.max(0.25, total * 1.25);
    paint(values, scale);
  }

  return { element: root, render };
}
