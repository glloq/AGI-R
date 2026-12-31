import type { Entity, Room } from '../content/room';
import { PHYSICS_HELP, PHYSICS_LABELS, physicsSettings, withPhysics } from '../content/physics-authoring';
import {
  PHYSICS_MATERIALS, PHYSICS_RANGES, physicsMaterialIds, SURFACE_KEYS, type PhysicsConfig, type PhysicsMaterialId, type SurfaceKey,
} from '../content/physics-materials';
import { el, hint } from './dom';

type Apply = (change: (entity: Entity, room: Room) => Entity | undefined, what: string) => void;

const SURFACE_LABELS: Record<SurfaceKey, string> = { grip: 'Adhérence', friction: 'Friction', drag: 'Résistance', damping: 'Amortissement', rough: 'Rugosité mécanique' };
/** Open state of the section and of its advanced part, kept while the panel is rebuilt. */
const opened = { section: false, advanced: false };

const format = (value: number) => String(Math.round(value * 1000) / 1000);

/**
 * « Propriétés physiques » of « Config Mesh » (ADR 0132): the physical material of the selected
 * surfaces and, for pushed blocks, their mass and dynamics. Only what the engine uses for these
 * objects is shown; a value equal to its preset or default is not stored. Every change is one
 * validated change of the room (one undo step), applied to every selected object that accepts it.
 * Returns undefined when nothing applies (a purely visual object, a trigger volume).
 */
export function physicsSection(entities: readonly Entity[], apply: Apply): HTMLElement | undefined {
  const active = entities[0];
  if (!active) return undefined;
  const settings = physicsSettings(active);
  if (!settings.surface) return undefined;
  const physics: PhysicsConfig = active.physics ?? {};
  const material: PhysicsMaterialId = physics.material ?? 'concrete';
  const preset = PHYSICS_MATERIALS[material];
  const write = (patch: Partial<Record<keyof PhysicsConfig, unknown>>, what: string, only?: (entity: Entity) => boolean) =>
    apply(entity => (physicsSettings(entity).surface && (!only || only(entity)) ? withPhysics(entity, patch) : undefined), what);
  const mixed = (read: (entity: Entity) => unknown) => new Set(entities.map(read)).size > 1;

  /** A number of the material or of the block: empty or equal to the default, it is not stored. */
  const number = (key: keyof typeof PHYSICS_RANGES, label: string, value: number | undefined, fallback: number | undefined, unit: string, only?: (entity: Entity) => boolean) => {
    const [min, max] = PHYSICS_RANGES[key];
    // `step: any`: a stepped field whose value is off the grid (1 from a minimum of 0.02) is
    // invalid for the browser, and one invalid field blocks every validated edit of the inspector.
    const input = el('input', { type: 'number', min: String(min), max: String(max), step: 'any' });
    const several = mixed(entity => entity.physics?.[key]);
    input.value = several || (value === undefined && fallback === undefined) ? '' : format(value ?? fallback!);
    input.placeholder = several ? 'mixte' : fallback === undefined ? '—' : format(fallback);
    input.dataset.physicsSetting = key;
    input.classList.toggle('is-default', value === undefined);
    input.onchange = () => {
      const typed = input.value.trim() === '' ? undefined : Number(input.value);
      if (typed !== undefined && !Number.isFinite(typed)) return;
      write({ [key]: typed === undefined ? undefined : Math.max(min, Math.min(max, typed)) }, label, only);
    };
    return el('label', { title: PHYSICS_HELP[key] }, `${label}${unit ? ` (${unit})` : ''}`, input);
  };
  const check = (key: 'gravity' | 'slide' | 'carry' | 'support', label: string, on: boolean, stored: (on: boolean) => unknown, only?: (entity: Entity) => boolean) => {
    const box = el('input', { type: 'checkbox' });
    box.checked = on;
    box.indeterminate = mixed(entity => entity.physics?.[key]);
    box.dataset.physicsSetting = key;
    box.onchange = () => write({ [key]: stored(box.checked) }, label, only);
    return el('label', { className: 'inline', title: PHYSICS_HELP[key] }, box, ` ${label}`);
  };

  const select = el('select', { title: PHYSICS_HELP.material });
  if (mixed(entity => entity.physics?.material ?? 'concrete')) select.add(new Option('— valeurs mixtes —', ''));
  for (const id of physicsMaterialIds) select.add(new Option(PHYSICS_LABELS[id], id));
  select.value = mixed(entity => entity.physics?.material ?? 'concrete') ? '' : material;
  select.dataset.physicsSetting = 'material';
  // Another preset: its values replace the overrides of the surface (the block's own settings stay).
  select.onchange = () => { if (select.value) write({ material: select.value, grip: undefined, friction: undefined, drag: undefined, damping: undefined, rough: undefined }, 'Matériau physique'); };
  const overridden = entities.some(entity => SURFACE_KEYS.some(key => entity.physics?.[key] !== undefined));
  const reset = el('button', { type: 'button', className: 'mesh-debug', title: 'Revient aux valeurs du preset choisi (adhérence, friction, résistance, amortissement, rugosité).' }, 'Valeurs du preset');
  reset.disabled = !overridden;
  reset.dataset.physicsSetting = 'reset';
  reset.onclick = () => write({ grip: undefined, friction: undefined, drag: undefined, damping: undefined, rough: undefined }, 'Valeurs du preset');

  const nodes: HTMLElement[] = [
    el('label', { title: PHYSICS_HELP.material }, 'Matériau physique', select),
    ...(['grip', 'friction', 'drag'] as const).map(key => number(key, SURFACE_LABELS[key], physics[key], preset[key], '')),
    reset,
  ];
  const isBlock = (entity: Entity) => physicsSettings(entity).block;
  if (settings.block) {
    nodes.push(el('fieldset', { className: 'mesh-group' }, el('legend', {}, 'Bloc poussé'),
      number('mass', 'Masse physique', physics.mass, undefined, 'kg', isBlock),
      number('resistance', 'Résistance à la poussée', physics.resistance, 0, '', isBlock),
      number('threshold', 'Seuil de déplacement', physics.threshold, 0, 'kg', isBlock),
      number('inertia', 'Inertie', physics.inertia, 0, '', isBlock),
      check('gravity', 'Gravité (bascule et chute progressive)', physics.gravity === true, on => (on ? true : undefined), isBlock),
      check('slide', 'Glissement sur les pentes', physics.slide === true, on => (on ? true : undefined), isBlock),
      hint('Le poids sur une plaque et le pas de la touche E sont dans « Porter, traîner, pousser ».')));
  }
  if (settings.moving) nodes.push(hint(settings.moving === 'elevator'
    ? 'Support mobile : sa course et sa vitesse se règlent dans « Fonctionnement » (ascenseur). Ici, seulement sa surface.'
    : 'Support mobile : son sens et sa vitesse se règlent dans « Fonctionnement » (convoyeur). Ici, seulement sa surface.'));

  const advancedNodes: HTMLElement[] = (['damping', 'rough'] as const).map(key => number(key, SURFACE_LABELS[key], physics[key], preset[key], ''));
  if (settings.support) advancedNodes.push(check('support', 'Sert de support (franchissable)', physics.support !== false, on => (on ? undefined : false), entity => physicsSettings(entity).support));
  if (settings.block) advancedNodes.push(check('carry', 'Emporte ce qui est posé dessus', physics.carry !== false, on => (on ? undefined : false), isBlock));
  const advanced = el('details', { className: 'mesh-physics-advanced' }, el('summary', {}, 'Réglages avancés'), ...advancedNodes);
  advanced.open = opened.advanced;
  advanced.ontoggle = () => { opened.advanced = advanced.open; };
  nodes.push(advanced);

  const state = active.physics ? `· ${PHYSICS_LABELS[material]}${overridden ? ' (modifié)' : ''}` : '· Béton (par défaut)';
  const section = el('details', { className: 'mesh-physics' }, el('summary', {}, 'Propriétés physiques ', el('span', { className: 'summary-detail' }, state)), ...nodes);
  section.dataset.physics = '';
  section.open = opened.section;
  section.ontoggle = () => { opened.section = section.open; };
  return section;
}
