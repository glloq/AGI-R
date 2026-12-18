import type { Entity, Mechanism } from '../content/room';
import { prefabLibrary } from '../content/prefabs';

/*
 * « Assemblage » in the inspector (lot OU-3, réponses 305, 309 and 310): when a click in the view
 * chose a whole catalogue assembly, its name, the action of each moving piece with its own course
 * and duration as sliders (this object only), a way to choose one piece, and « Meshs » for the
 * model of a piece. The engine moves them as usual: nothing is converted.
 */

type Patch = Partial<Record<'seconds' | 'speed' | 'course', number>>;

export interface AssemblyPanelHost {
  /** Changes a moving piece (one step of undo), from the value of a slider let go. */
  set(id: string, mechanism: Mechanism): void;
  /** Chooses one piece of the assembly alone. */
  choose(id: string): void;
  /** Draws a piece at `share` (0..1) of its action in the view, the document unchanged (« Essayer », lot OU-3b). */
  trial?(id: string, share: number): void;
  /** Opens the model of a piece in the atelier Meshs. */
  meshes?(entity: Entity): void;
  /** Opens the whole assembly in the atelier Meshs, as one mechanism asset (lot MA-1). */
  meshesAssembly?(instance: string, members: readonly Entity[]): void;
}

/** The name of an assembly placed from the catalogue (`door-office-1` → « Porte de bureau »). */
export function assemblyLabel(instance: string) {
  const key = instance.replace(/-\d+$/, '');
  return prefabLibrary[key]?.label.replace(/\s*\(.*\)\s*$/, '') ?? instance;
}

const length = (vector: readonly number[]) => Math.hypot(...vector);
const round = (value: number, step: number) => Math.round(value / step) * step;
const format = (value: number, unit: string) => `${String(Number(value.toFixed(2))).replace('.', ',')} ${unit}`;

interface Slider { readonly key: keyof Patch; readonly label: string; readonly min: number; readonly max: number; readonly step: number; readonly unit: string; readonly value: number }

/** The sliders of a moving piece: what makes its action, for this object only. */
export function actionSliders(mechanism: Mechanism | undefined): readonly Slider[] {
  switch (mechanism?.type) {
    case 'door': return [
      ...(mechanism.swing ? [] : [{ key: 'course' as const, label: 'Course', min: 0.1, max: 4, step: 0.05, unit: 'm', value: length(mechanism.travel) }]),
      { key: 'seconds', label: 'Durée', min: 0, max: 4, step: 0.1, unit: 's', value: mechanism.seconds ?? 0.8 },
    ];
    case 'slider': return [{ key: 'course', label: 'Course', min: 0.1, max: 4, step: 0.05, unit: 'm', value: length(mechanism.travel) }];
    case 'elevator': return [
      { key: 'course', label: 'Hauteur', min: 0.1, max: 10, step: 0.05, unit: 'm', value: mechanism.travel },
      { key: 'speed', label: 'Vitesse', min: 0.1, max: 5, step: 0.1, unit: 'm/s', value: mechanism.speed },
    ];
    case 'conveyor': return [{ key: 'speed', label: 'Vitesse', min: -3, max: 3, step: 0.1, unit: 'm/s', value: mechanism.speed }];
    default: return [];
  }
}

/** The mechanism with one slider's value: a course scales the travel, keeping its direction. */
export function withAction(mechanism: Mechanism, key: keyof Patch, value: number): Mechanism {
  if (key === 'course' && mechanism.type === 'elevator') return { ...mechanism, travel: value };
  if (key === 'course' && (mechanism.type === 'door' || mechanism.type === 'slider')) {
    const travel = mechanism.travel;
    const before = length(travel);
    const scaled = before > 0 ? travel.map(part => Number((part * value / before).toFixed(4))) : [value, 0, 0];
    return { ...mechanism, travel: scaled as typeof travel };
  }
  return { ...mechanism, [key]: value } as Mechanism;
}

const MOVING_NAMES: Partial<Record<Mechanism['type'], string>> = {
  door: 'Ouverture', slider: 'Glissement', elevator: 'Montée', conveyor: 'Tapis', articulated: 'Pièces mobiles', animation: 'Animation',
};

/** Pieces the view can draw part-way through their action (« Essayer »). */
const TRIED: ReadonlySet<Mechanism['type']> = new Set(['door', 'slider', 'elevator']);

/** The panel of the assembly whose members are `members` (the active piece first). */
export function renderAssemblyPanel(element: HTMLElement, instance: string, members: readonly Entity[], host: AssemblyPanelHost) {
  element.replaceChildren();
  const title = document.createElement('h3');
  title.className = 'assembly-title';
  title.textContent = `Assemblage « ${assemblyLabel(instance)} »`;
  const hint = document.createElement('p');
  hint.className = 'hint';
  hint.textContent = `${members.length} pièces choisies ensemble. Double-clic sur une pièce dans la vue pour la choisir seule.`;
  element.append(title, hint);
  if (host.meshesAssembly) {
    // Lot MA-1 (greg 2026-12-18): the whole assembly, its moving pieces as moving parts, in Meshs.
    const whole = document.createElement('button');
    whole.type = 'button';
    whole.className = 'assembly-meshes-all';
    whole.dataset.assemblyMeshesAll = instance;
    whole.textContent = 'Ouvrir l’assemblage dans Meshs ›';
    whole.title = 'Un mécanisme éditable : chaque pièce en copie de son modèle, ce qui bouge en pièce mobile (le niveau ne change pas)';
    whole.onclick = () => host.meshesAssembly!(instance, members);
    element.append(whole);
  }

  const moving = members.filter(item => item.mechanism && MOVING_NAMES[item.mechanism.type]);
  for (const item of moving) {
    const mechanism = item.mechanism!;
    const row = document.createElement('section');
    row.className = 'assembly-action';
    row.dataset.assemblyAction = item.id;
    const head = document.createElement('header');
    const name = document.createElement('strong');
    name.textContent = `${MOVING_NAMES[mechanism.type]} : ${item.label}`;
    head.append(name);
    if (host.meshes) {
      const meshes = document.createElement('button');
      meshes.type = 'button';
      meshes.className = 'assembly-meshes';
      meshes.dataset.assemblyMeshes = item.id;
      meshes.textContent = 'Meshs ›';
      meshes.title = `Ouvrir le modèle de « ${item.label} » dans l’atelier Meshs`;
      meshes.onclick = () => host.meshes!(item);
      head.append(meshes);
    }
    row.append(head);
    const sliders = actionSliders(mechanism);
    for (const slider of sliders) {
      const label = document.createElement('label');
      label.className = 'assembly-slider';
      const text = document.createElement('span');
      text.textContent = slider.label;
      const input = document.createElement('input');
      input.type = 'range';
      input.min = String(slider.min);
      input.max = String(slider.max);
      input.step = String(slider.step);
      input.value = String(round(slider.value, slider.step));
      input.dataset.assemblySlider = `${item.id}:${slider.key}`;
      const value = document.createElement('output');
      value.textContent = format(slider.value, slider.unit);
      input.oninput = () => { value.textContent = format(Number(input.value), slider.unit); };
      // One step of undo when the slider is let go.
      input.onchange = () => host.set(item.id, withAction(mechanism, slider.key, Number(input.value)));
      label.append(text, input, value);
      row.append(label);
    }
    if (host.trial && TRIED.has(mechanism.type)) {
      // « Essayer » (réponse 310): the piece follows the slider in the view; nothing is saved.
      const label = document.createElement('label');
      label.className = 'assembly-slider assembly-trial';
      const text = document.createElement('span');
      text.textContent = 'Essayer';
      const input = document.createElement('input');
      input.type = 'range';
      input.min = '0';
      input.max = '1';
      input.step = '0.01';
      input.value = '0';
      input.dataset.assemblyTrial = item.id;
      input.title = 'Montre la pièce en mouvement dans la vue, sans rien changer au niveau';
      const value = document.createElement('output');
      value.textContent = '0 %';
      input.oninput = () => {
        value.textContent = `${Math.round(Number(input.value) * 100)} %`;
        host.trial!(item.id, Number(input.value));
      };
      label.append(text, input, value);
      row.append(label);
    }
    if (!sliders.length) {
      const note = document.createElement('p');
      note.className = 'hint';
      note.textContent = mechanism.type === 'articulated' ? 'Course et durée de ses pièces : dans son modèle (Meshs).' : 'Réglée dans « Animer ».';
      row.append(note);
    }
    element.append(row);
  }

  const list = document.createElement('div');
  list.className = 'assembly-members';
  list.setAttribute('role', 'group');
  list.setAttribute('aria-label', 'Pièces de l’assemblage');
  for (const item of members) {
    const button = document.createElement('button');
    button.type = 'button';
    button.dataset.assemblyMember = item.id;
    button.textContent = item.label;
    button.title = `Choisir « ${item.label} » seule`;
    button.onclick = () => host.choose(item.id);
    list.append(button);
  }
  element.append(list);
}
