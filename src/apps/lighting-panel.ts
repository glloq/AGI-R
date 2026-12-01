import { planLights, plannedLights, type LightProfile } from '../content/light-budget';
import type { Entity, Mechanism, Room } from '../content/room';
import type { mountSandboxEditor } from './sandbox-editor';
import type { EditLight } from '../rendering/view';

type Editor = ReturnType<typeof mountSandboxEditor>;
type LightMechanism = Extract<Mechanism, { type: 'light' }>;

export const lightingPanelMarkup = `
      <dialog class="studio-floating" data-lighting aria-label="Éclairage">
        <header><h2>Éclairage</h2><button type="button" data-lighting-close aria-label="Fermer l’éclairage">Fermer</button></header>
        <div data-lighting-body></div>
      </dialog>`;

const el = <K extends keyof HTMLElementTagNameMap>(tag: K, props: Record<string, unknown> = {}, ...children: (Node | string)[]): HTMLElementTagNameMap[K] => {
  const node: HTMLElementTagNameMap[K] = document.createElement(tag);
  Object.assign(node, props);
  node.append(...children);
  return node;
};
const field = (label: string, control: HTMLElement) => el('label', {}, label, control);
const range = (min: number, max: number, step: number, value: number, label: string) =>
  el('input', { type: 'range', min: String(min), max: String(max), step: String(step), value: String(value), title: label, ariaLabel: label });

/** Default fill light when the author switches it on (faint, cool, three suns at 35°). */
export const DEFAULT_FILL = { intensity: 0.25, color: '#dfe8ff', azimuth: 0, elevation: 35 } as const;

/** The global light parts, in the scene tree and the inspector (`data-light-part`). */
export type LightPart = 'ambient' | 'fill' | 'sun' | 'shadows';

export const LIGHT_PARTS: readonly { part: LightPart; label: string; kind: string }[] = [
  { part: 'ambient', label: 'Ciel et sol (ambiance)', kind: 'Ambiance' },
  { part: 'fill', label: 'Soleils d’ambiance · 3 × 120°', kind: 'Sans ombre' },
  { part: 'sun', label: 'Soleil à ombre portée', kind: 'Soleil' },
];

/**
 * The global light of the room, one section per part: ambience (sky and ground colours), fill
 * light (three faint suns 120° apart, no shadow, ADR 0018), the single shadow-casting sun with its
 * orientation, then contact shadows and reflections. Every control previews live (no rebuild) and
 * records one undo step when released. Shared by the room panel of the inspector and the
 * « Éclairage » panel.
 */
export function ambienceControls(room: Room, editor: Editor) {
  const light = room.lighting;
  const ambient = range(0, 4, 0.02, light?.ambient ?? 2, 'Lumière ambiante');
  const ambientColor = el('input', { type: 'color', value: light?.ambientColor ?? '#e8f8ff' });
  const ground = el('input', { type: 'color', value: light?.ground ?? '#445260' });
  const fillValue = light?.fill ?? DEFAULT_FILL;
  const fill = el('input', { type: 'checkbox', checked: Boolean(light?.fill) });
  fill.dataset.field = 'fill';
  const fillIntensity = range(0, 2, 0.01, fillValue.intensity, 'Intensité des soleils d’ambiance');
  const fillColor = el('input', { type: 'color', value: fillValue.color });
  const fillAzimuth = range(-180, 180, 5, fillValue.azimuth, 'Rotation des soleils d’ambiance');
  const fillElevation = range(5, 85, 1, fillValue.elevation, 'Hauteur des soleils d’ambiance');
  const sun = el('input', { type: 'checkbox', checked: light?.sun ?? true });
  sun.dataset.field = 'sun';
  const keyIntensity = range(0, 8, 0.1, light?.key?.intensity ?? 2.4, 'Intensité du soleil');
  const keyColor = el('input', { type: 'color', value: light?.key?.color ?? '#fff1db' });
  const azimuth = range(-180, 180, 5, light?.key?.azimuth ?? -38.7, 'Direction du soleil (azimut)');
  const elevation = range(10, 90, 1, light?.key?.elevation ?? 51.3, 'Hauteur du soleil');
  const contact = el('input', { type: 'checkbox', checked: light?.contact ?? true });
  const reflections = range(0, 1, 0.05, light?.reflections ?? 0, 'Reflets');
  const fillControls = [fillIntensity, fillColor, fillAzimuth, fillElevation];
  const sunControls = [keyIntensity, keyColor, azimuth, elevation];
  const enable = () => {
    for (const control of fillControls) control.disabled = !fill.checked;
    for (const control of sunControls) control.disabled = !sun.checked;
  };
  enable();
  const read = () => ({
    ambient: ambient.valueAsNumber, ambientColor: ambientColor.value, ground: ground.value, sun: sun.checked,
    key: { intensity: keyIntensity.valueAsNumber, color: keyColor.value, azimuth: azimuth.valueAsNumber, elevation: elevation.valueAsNumber },
    ...(fill.checked ? { fill: { intensity: fillIntensity.valueAsNumber, color: fillColor.value, azimuth: fillAzimuth.valueAsNumber, elevation: fillElevation.valueAsNumber } } : {}),
    contact: contact.checked, reflections: reflections.valueAsNumber || undefined,
  });
  for (const control of [ambient, ambientColor, ground, fill, ...fillControls, sun, ...sunControls, contact, reflections]) {
    control.oninput = () => { enable(); editor.previewLighting(read()); };
    control.onchange = () => { enable(); editor.commit({ ...editor.document!, lighting: read() }); };
  }
  const part = (name: LightPart, title: string, ...children: (Node | string)[]) => {
    const section = el('div', { className: 'light-part' }, el('h4', {}, title), ...children);
    section.dataset.lightPart = name;
    return section;
  };
  return [
    part('ambient', 'Ambiance (ciel et sol)', field('Lumière ambiante', ambient), field('Couleur du ciel', ambientColor), field('Couleur renvoyée par le sol', ground)),
    part('fill', 'Soleils d’ambiance · 3 × 120°',
      el('label', { className: 'inline' }, fill, ' Allumés : trois soleils très faibles, sans ombre, éclairent chaque face selon son orientation'),
      field('Intensité (faible)', fillIntensity), field('Couleur', fillColor), field('Rotation de l’ensemble (°)', fillAzimuth), field('Hauteur dans le ciel (°)', fillElevation),
      el('p', { className: 'hint' }, 'Calculés en une seule sonde de lumière : le coût d’une ambiance, pas de trois lumières.')),
    part('sun', 'Soleil à ombre portée',
      el('label', { className: 'inline' }, sun, ' Allumé, avec ombres portées (calculées une fois, mises à jour quand un objet bouge)'),
      field('Intensité', keyIntensity), field('Couleur', keyColor), field('Orientation (azimut, °)', azimuth), field('Hauteur dans le ciel (°)', elevation)),
    part('shadows', 'Ombres et reflets',
      el('label', { className: 'inline' }, contact, ' Ombres de contact sous les objets et le robot (très léger)'),
      field('Reflets de l’environnement (faces brillantes, métal, profil Fluidité)', reflections)),
  ];
}

const PROFILE_LABELS: Record<LightProfile, string> = { eco: 'Économique', normal: 'Normal', fluid: 'Fluidité' };

/** Who casts a shadow in each profile, in words (budget of docs/03, ADR 0016). */
export function shadowSummary(room: Room) {
  const lights = plannedLights(room.entities);
  const sunOn = room.lighting?.sun ?? true;
  return (['eco', 'normal', 'fluid'] as const).map(profile => {
    const plan = planLights(lights, profile, sunOn);
    const names = lights.flatMap((item, index) => (plan.casting[index] ? [item.entity.label] : []));
    if (plan.sun) names.push('lumière principale');
    if (plan.robotLamp) names.push('lampe du robot');
    const culled = plan.culled ? ` · ${plan.culled} lampe(s) sans éclairage dynamique` : '';
    return { profile, text: `${PROFILE_LABELS[profile]} : ${names.length ? names.join(', ') : 'aucune ombre portée'}${culled}` };
  });
}

/**
 * « Éclairage » : the room ambience and every light of the room in one floating panel, each light
 * with its own controls (on at start, intensity, reach, colour, kind, shadow, beam). Every change
 * goes through the editor (validated, undoable) and shows at once in the 3D view; the summary
 * tells who casts a shadow in each graphics profile.
 */
export function mountLightingPanel(host: HTMLElement, editor: Editor, open: HTMLButtonElement, view: { get(): EditLight; set(mode: EditLight): void }) {
  const dialog = host.querySelector<HTMLDialogElement>('[data-lighting]')!;
  const body = dialog.querySelector<HTMLElement>('[data-lighting-body]')!;
  let shown = '';
  let timer: ReturnType<typeof setTimeout> | undefined;

  /** A slider's change waiting to be recorded (one undo step per gesture, not per pixel). */
  let pending: (() => void) | undefined;
  const flush = () => {
    if (timer) clearTimeout(timer);
    timer = undefined;
    const run = pending;
    pending = undefined;
    run?.();
  };
  const update = (id: string, patch: Partial<LightMechanism>, extra: Partial<Entity> = {}, live = false) => {
    const apply = () => {
      const room = editor.document;
      if (!room) return;
      editor.commit({
        ...room,
        entities: room.entities.map(entity => entity.id === id && entity.mechanism?.type === 'light'
          ? { ...entity, ...extra, mechanism: { ...entity.mechanism, ...patch } } : entity),
      }, id);
    };
    if (live) {
      // A newer value of the same gesture replaces the waiting one.
      if (timer) clearTimeout(timer);
      pending = apply;
      timer = setTimeout(flush, 200);
      return;
    }
    // Any other change first records the waiting slider value: nothing is lost.
    flush();
    apply();
  };

  function lightRow(entity: Entity, mechanism: LightMechanism) {
    const row = el('section', { className: 'lighting-light' });
    row.dataset.light = entity.id;
    const name = el('button', { type: 'button', className: 'lighting-name', title: 'Sélectionner cette lumière dans la vue' }, entity.label);
    name.onclick = () => editor.select(entity.id);
    const on = el('input', { type: 'checkbox', checked: mechanism.on, ariaLabel: `${entity.label} : allumée au départ` });
    on.onchange = () => update(entity.id, { on: on.checked });
    const intensity = range(0, 20, 0.5, mechanism.intensity, `${entity.label} : intensité`);
    const intensityOut = el('output', {}, String(mechanism.intensity));
    intensity.oninput = () => {
      intensityOut.textContent = String(intensity.valueAsNumber);
      update(entity.id, { intensity: intensity.valueAsNumber }, {}, true);
    };
    const reach = range(1, 20, 0.5, mechanism.range, `${entity.label} : portée`);
    const reachOut = el('output', {}, `${mechanism.range} m`);
    reach.oninput = () => {
      reachOut.textContent = `${reach.valueAsNumber} m`;
      update(entity.id, { range: reach.valueAsNumber }, {}, true);
    };
    const color = el('input', { type: 'color', value: entity.color, ariaLabel: `${entity.label} : couleur` });
    color.onchange = () => update(entity.id, {}, { color: color.value });
    const kind = el('select', { ariaLabel: `${entity.label} : type` },
      el('option', { value: 'point', selected: mechanism.kind === 'point' }, 'Ponctuelle'),
      el('option', { value: 'spot', selected: mechanism.kind === 'spot' }, 'Spot'));
    kind.onchange = () => update(entity.id, { kind: kind.value as LightMechanism['kind'] });
    const shadows = el('input', { type: 'checkbox', checked: mechanism.shadows, ariaLabel: `${entity.label} : ombre portée` });
    shadows.onchange = () => update(entity.id, { shadows: shadows.checked });
    const shadowHint = mechanism.kind === 'spot'
      ? ' Ombre portée (spot : indice garanti dans tous les profils, un par salle)'
      : ' Ombre portée (selon le budget du profil, recalculée quand un objet bouge)';
    row.append(
      el('div', { className: 'lighting-head' }, name, el('label', { className: 'inline' }, on, ' Allumée au départ')),
      el('label', { className: 'settings-slider' }, 'Intensité', intensity, intensityOut),
      el('label', { className: 'settings-slider' }, 'Portée', reach, reachOut),
      el('div', { className: 'lighting-line' }, field('Couleur', color), field('Type', kind)),
      el('label', { className: 'inline' }, shadows, shadowHint),
    );
    if (mechanism.kind === 'spot') {
      const angle = range(0.05, 1.5, 0.05, mechanism.angle, `${entity.label} : angle du faisceau`);
      const angleOut = el('output', {}, `${Math.round(mechanism.angle * 2 * 180 / Math.PI)}°`);
      angle.oninput = () => {
        angleOut.textContent = `${Math.round(angle.valueAsNumber * 2 * 180 / Math.PI)}°`;
        update(entity.id, { angle: angle.valueAsNumber }, {}, true);
      };
      row.append(el('label', { className: 'settings-slider' }, 'Faisceau', angle, angleOut));
    }
    return row;
  }

  function render() {
    const room = editor.document;
    if (!room) {
      body.replaceChildren(el('p', { className: 'hint' }, 'Ouvrez une salle en édition pour régler ses lumières.'));
      shown = '';
      return;
    }
    const lights = room.entities.filter(entity => entity.mechanism?.type === 'light');
    // Rebuilt only when the lighting changed elsewhere: a slider being dragged keeps its focus.
    const key = JSON.stringify([room.id, room.lighting, lights]);
    if (key === shown) return;
    shown = key;
    const summary = el('ul', { className: 'lighting-summary' }, ...shadowSummary(room).map(({ profile, text }) => {
      const item = el('li', {}, text);
      item.dataset.shadowProfile = profile;
      return item;
    }));
    const mode = el('select', {},
      el('option', { value: 'work' }, 'Lumière de travail (salle lisible)'),
      el('option', { value: 'lit' }, 'Éclairage du jeu, toutes les lampes allumées'),
      el('option', { value: 'start' }, 'Éclairage du jeu, comme au départ'));
    mode.value = view.get();
    mode.onchange = () => view.set(mode.value as EditLight);
    body.replaceChildren(
      el('p', { className: 'hint' }, `${lights.length} lumière(s) dans la salle. Chaque réglage s’applique aussitôt et s’annule avec Ctrl+Z.`),
      field('Vue en édition', mode),
      el('h3', {}, 'Ombres portées par profil'), summary,
      el('h3', {}, 'Lumières de la salle'),
      ...(lights.length ? lights.map(entity => lightRow(entity, entity.mechanism as LightMechanism))
        : [el('p', { className: 'hint' }, 'Aucune lumière : ajoutez-en une depuis le catalogue (Éclairage).')]),
      el('h3', {}, 'Ambiance de la salle'), ...ambienceControls(room, editor),
    );
  }

  open.onclick = async () => {
    if (dialog.open) {
      dialog.close();
      return;
    }
    // The panel edits the document: enter edit mode on the running room first.
    if (!editor.editing) await editor.edit();
    shown = '';
    render();
    dialog.show();
  };
  dialog.querySelector<HTMLButtonElement>('[data-lighting-close]')!.onclick = () => {
    flush();
    dialog.close();
  };
  const unsubscribe = editor.onChange(() => { if (dialog.open) render(); });
  return {
    /** Closes the panel (back to play: the header no longer shows « Éclairage »). */
    close() {
      if (!dialog.open) return;
      flush();
      dialog.close();
    },
    dispose() {
      flush();
      unsubscribe();
      dialog.close();
    },
  };
}
