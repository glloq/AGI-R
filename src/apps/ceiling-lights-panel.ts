import { fixtureLooks, LAMP_LOOK_SPECS, type LampLook } from '../content/floor-plan-data';
import { fixtureLook, planLamps } from '../content/floor-plan';
import type { FloorPlan } from '../content/room';
import { el } from './dom';
import { kitImage } from './plan/kit-pictures';
import { lampModel } from './plan/lamp-picker';

type PlanRoom = FloorPlan['rooms'][number];
export type Fixtures = NonNullable<PlanRoom['fixtures']>;
type Kind = Fixtures['kind'];

const KINDS: readonly { readonly kind: Kind; readonly label: string; readonly title: string }[] = [
  { kind: 'none', label: 'Aucune', title: 'Pas de lampe au plafond (les lampes posées une à une restent)' },
  { kind: 'ceiling', label: 'Plafonniers', title: 'Lampes contre le plafond : plaque, réglette, dalle LED, tubes, hublot, spot' },
  { kind: 'pendant', label: 'Suspensions', title: 'Lampes qui pendent : ampoule, industrielle, globe, abat-jour, réglette suspendue' },
  { kind: 'glow', label: 'Plafond lumineux', title: 'Tout le plafond est un panneau LED : aucune lampe, la pièce est plus claire' },
];
const LAYOUTS: readonly [NonNullable<Fixtures['layout']>, string][] = [['grid', 'En grille'], ['line', 'En ligne au centre'], ['edges', 'Le long des murs']];

/** The kind of ceiling lighting a room has now: its preset's, else what `lights` gave it. */
export function roomFixtureKind(room: PlanRoom): Kind {
  if (room.fixtures) return room.fixtures.kind;
  return room.lights ? (LAMP_LOOK_SPECS[fixtureLook(room)].pendant ? 'pendant' : 'ceiling') : 'none';
}

/**
 * The ceiling lamps of a room by preset (MS-3, docs/78), the same in the floor plan and the
 * inspector: the kind in four buttons, the lamp in pictures, and the sliders of the automatic
 * layout (density, layout, margin, drop, across). Each change sends the room's new `fixtures`
 * (`lights` follows: on when lamps are generated). Sliders send on release (one undo step).
 */
export function ceilingLightsPanel(plan: FloorPlan, room: PlanRoom, change: (patch: { fixtures: Fixtures; lights: boolean }) => void) {
  const kind = roomFixtureKind(room);
  const current: Fixtures = room.fixtures ?? { kind };
  const send = (next: Fixtures) => {
    const clean = Object.fromEntries(Object.entries(next).filter(([, value]) => value !== undefined)) as Fixtures;
    change({ fixtures: clean, lights: clean.kind === 'ceiling' || clean.kind === 'pendant' });
  };
  const root = el('div', { className: 'ceiling-lights' });
  root.dataset.ceilingLights = room.id;

  const kinds = el('div', { className: 'floor-plan-chips', role: 'group', ariaLabel: 'Lampes du plafond' });
  for (const item of KINDS) {
    const button = el('button', { type: 'button', textContent: item.label, title: item.title });
    button.dataset.fixtureKind = item.kind;
    button.setAttribute('aria-pressed', String(item.kind === kind));
    // Another kind: the lamp of the room's style for it, the layout kept.
    button.onclick = () => { if (item.kind !== kind) send({ ...current, kind: item.kind, look: undefined }); };
    kinds.append(button);
  }
  root.append(kinds);
  if (kind !== 'ceiling' && kind !== 'pendant') {
    if (kind === 'glow') root.append(el('p', { className: 'hint' }, 'Le dessous du plafond brille en dalles LED, sans aucune lampe : rien de plus à calculer.'));
    return root;
  }

  const look = fixtureLook({ ...room, fixtures: current });
  const looks = el('div', { className: 'lamp-picker lamp-picker-large', role: 'group', ariaLabel: 'Lampe' });
  for (const value of fixtureLooks(kind)) {
    const button = el('button', { type: 'button', title: LAMP_LOOK_SPECS[value].label });
    button.setAttribute('aria-label', LAMP_LOOK_SPECS[value].label);
    button.dataset.fixtureLook = value;
    button.setAttribute('aria-pressed', String(value === look));
    button.append(kitImage(lampModel(value)));
    button.onclick = () => send({ ...current, look: value as LampLook });
    looks.append(button);
  }
  const count = planLamps({ ...plan, lamps: [] }).filter(lamp => lamp.room === room.id).length;
  root.append(looks, el('span', { className: 'ceiling-lights-count' }, `${LAMP_LOOK_SPECS[look].label} · ${count} lampe${count > 1 ? 's' : ''}`));

  const slider = (key: 'density' | 'margin' | 'drop', label: string, min: number, max: number, step: number, fallback: number, unit: string, title: string) => {
    const input = el('input', { type: 'range', min: String(min), max: String(max), step: String(step), value: String(current[key] ?? fallback), ariaLabel: label, title });
    input.dataset.fixtureSlider = key;
    const shown = el('output', {}, `${Number(input.value).toLocaleString('fr-FR')} ${unit}`);
    input.oninput = () => { shown.textContent = `${Number(input.value).toLocaleString('fr-FR')} ${unit}`; };
    input.onchange = () => send({ ...current, [key]: Number(input.value) });
    return el('label', { className: 'surface-finish-slider', title }, el('span', {}, label), input, shown);
  };
  const layout = el('select', { ariaLabel: 'Disposition des lampes' });
  layout.dataset.fixtureLayout = '';
  for (const [value, label] of LAYOUTS) layout.add(new Option(label, value, false, (current.layout ?? 'grid') === value));
  layout.onchange = () => send({ ...current, layout: layout.value as Fixtures['layout'] });
  root.append(
    slider('density', 'Densité', 4, 25, 1, 9, 'm²', 'Une lampe pour tant de m² (6 au plus par rectangle de la pièce)'),
    el('label', { className: 'surface-finish-slider' }, el('span', {}, 'Disposition'), layout),
    slider('margin', 'Marge', 0.3, 2, 0.1, 0.6, 'm', 'Distance des lampes du bord aux murs'));
  if (LAMP_LOOK_SPECS[look].pendant) root.append(slider('drop', 'Suspension', 0.2, 1.2, 0.05, LAMP_LOOK_SPECS[look].size[1], 'm', 'Longueur dont la lampe pend sous le plafond'));
  if (LAMP_LOOK_SPECS[look].long) {
    const across = el('input', { type: 'checkbox', checked: Boolean(current.across) });
    across.dataset.fixtureAcross = '';
    across.onchange = () => send({ ...current, across: across.checked || undefined });
    root.append(el('label', { className: 'floor-plan-check', title: 'Les lampes longues en travers de la pièce, au lieu de dans sa longueur' }, across, ' En travers'));
  }
  return root;
}
