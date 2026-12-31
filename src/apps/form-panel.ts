import { slimeSection } from './slime-panel';
import type { Entity, Room } from '../content/room';
import { formAxis, formParams, formSize, paramChoices, paramToggle, withFormChange, withNaturalSize } from '../content/forms';
import { localSize } from '../content/room-edit';
import { el } from './dom';
import { platformSection, robotSection, springSection } from './platform-panel';
import { beltSection, pitSection, rampSection, type RoomEdit } from './ramp-panel';
import { isDuctBelt } from '../content/duct-belt';
import { isFloorBelt } from '../content/belt-chain';
import { isIndustrialConveyor } from '../content/conveyor-size';
import { fixedPorts } from '../content/fittings';
import { fittingsSection } from './fittings-panel';
import { conveyorSection, lineSection } from './conveyor-panel';
import { hasPartsSection, partsSection } from './parts-panel';
import { lineOfPiece } from '../content/conveyor-line';
import { dressingKeyFor, garnishOf, regarnish } from '../content/dressed-prefabs';

type Update = (id: string, change: (entity: Entity) => Entity, live?: boolean) => void;

const AXES = [['y', 'Axe vertical'], ['x', 'Axe gauche-droite'], ['z', 'Axe avant-arrière']] as const;
const cm = (metres: number) => metres >= 1 ? `${Math.round(metres * 100) / 100} m` : `${Math.round(metres * 1000) / 10} cm`;

/**
 * « Forme » of the inspector (lot FP-1, docs/61): the parameters of a parametric form, always
 * editable. A slider previews live (one undo step per gesture); the box follows the shape. The
 * colour sits here too: a form has no kit model to open in Meshs.
 */
export function formSection(entity: Entity, update: Update, room?: Room, edit?: RoomEdit, animate?: (clip: string) => void, openBelt?: (line: string) => void): HTMLElement | undefined {
  const form = entity.form;
  // A ramp (lot PF-4): rise, steepness, width, way, surface, colour.
  if (!form && entity.shape === 'ramp' && entity.slope && !entity.mechanism) return rampSection(entity, update, room, edit);
  // A hole into the dark (lot PF-2b): its own fall time or the level's.
  if (!form && entity.mechanism?.type === 'zone' && entity.mechanism.pit) return pitSection(entity, update, room);
  // A piece of a conveyor line laid by points (lot CONVOYEURS-1): the line's dressing, width, speed.
  if (!form && room && entity.mechanism?.type === 'conveyor' && lineOfPiece(room, entity)) return lineSection(entity, room, edit, openBelt);
  // A floor belt (lot PF-6): laid on by pieces, its line's speed and way.
  // A duct's belt is drawn by its plan: way, speed and look are in « Conduit » (lot CONDUITS-27).
  if (isDuctBelt(entity)) return undefined;
  if (!form && isFloorBelt(entity)) return beltSection(entity, update, room, edit);
  // An industrial conveyor (lot TAPIS-1): ready sizes, length, width, height in metres.
  if (!form && isIndustrialConveyor(entity)) return conveyorSection(entity, update, room, edit);
  // A machine of a production line (lot USINE-1, docs/161): shapes, colours, vehicles, pallets.
  if (!form && hasPartsSection(entity)) return partsSection(entity, update, room, edit);
  // SLIME-1 (docs/147): a slime, its temper and its sight.
  if (!form && entity.slime) return slimeSection(entity, update);
  // A mobile robot of the kit (lot ROBOTS-1): how it travels.
  const robot = form ? undefined : robotSection(entity, update, room, animate);
  if (robot) return robot;
  // What a line is plugged to, and its furniture that is plugged in (docs/172).
  if (!form && room && edit && fixedPorts(entity.model ?? '').length) {
    const section = el('section', { className: 'form-settings platform-settings' }, fittingsSection(entity, room, edit));
    section.dataset.formSettings = 'plugs';
    return section;
  }
  // A springboard of the catalogue (lot P-4): a plain block, its sheet « Tremplin » alone.
  if (!form) return entity.spring ? springSection(entity, update) : undefined;
  // A platform (lot P-0): its own sheet, in pictures.
  if (form.shape === 'platform') return platformSection(entity, update, room, edit, animate);
  const section = el('section', { className: 'form-settings' }, el('h3', {}, 'Forme'));
  section.dataset.formSettings = form.shape;
  const params = formParams(form.shape);
  if (!params.length) {
    section.append(el('p', { className: 'hint' }, 'Forme inconnue de cette version du Studio : la boîte grise la remplace.'));
    return section;
  }
  // Lot MEUBLES-1 (docs/134): a parametric furniture's garnish follows its size and boards, in the
  // same undo step, when a value is let go (the slider previews the furniture alone).
  const garnish = room && edit && dressingKeyFor(entity) ? garnishOf(room, entity) : undefined;
  const follow = garnish && garnish.garnish !== 'none' && garnish.garnish !== 'custom' ? garnish : undefined;
  const save = (key: string, next: number, live: boolean) => {
    if (!live && follow && edit) {
      edit(current => regarnish({ ...current, entities: current.entities.map(item => (item.id === entity.id ? withFormChange(item, { param: [key, next] }) : item)) },
        entity.id, follow.garnish as Exclude<typeof follow.garnish, 'custom'>, follow.arrangement), entity.id);
      return;
    }
    update(entity.id, item => withFormChange(item, { param: [key, next] }), live);
  };
  for (const param of params) {
    const value = form.params[param.key] ?? param.value;
    const counted = param.step === 1;
    // Words to choose from, or yes / no: no slider to guess a number on.
    const choices = paramChoices(param);
    if (choices) {
      const select = el('select', {}, ...choices.words.map((word, index) => el('option', { value: String(param.min + index), selected: Math.round(value) === param.min + index }, word)));
      select.dataset.formParam = param.key;
      select.onchange = () => save(param.key, Number(select.value), false);
      section.append(el('label', { className: 'form-choice' }, choices.label, select));
      continue;
    }
    if (paramToggle(form.shape, param)) {
      const box = el('input', { type: 'checkbox', checked: value >= 0.5 });
      box.dataset.formParam = param.key;
      box.onchange = () => save(param.key, box.checked ? 1 : 0, false);
      section.append(el('label', { className: 'inline' }, box, ` ${param.label}`));
      continue;
    }
    // Lengths in centimetres on the slider when the range is small: a 5 mm step stays reachable.
    const range = el('input', { type: 'range', min: String(param.min), max: String(Math.min(param.max, counted ? param.max : Math.max(2, value * 3))), step: String(param.step), value: String(value) });
    const number = el('input', { type: 'number', min: String(param.min), max: String(param.max), step: String(param.step), value: String(value) });
    number.setAttribute('aria-label', `${param.label} (${counted ? 'nombre' : 'mètres'})`);
    range.setAttribute('aria-label', param.label);
    range.dataset.formParam = param.key;
    const change = (next: number, live: boolean) => { if (Number.isFinite(next)) save(param.key, next, live); };
    range.oninput = () => { number.value = range.value; change(range.valueAsNumber, true); };
    if (follow) range.onchange = () => change(range.valueAsNumber, false);
    number.onchange = () => { range.value = number.value; change(number.valueAsNumber, false); };
    section.append(el('label', { className: 'settings-slider form-param form-size' }, el('span', {}, param.label, ...(counted ? [] : [el('small', {}, ' (m)')])), range, number));
  }
  const axis = el('select', {}, ...AXES.map(([value, label]) => el('option', { value, selected: formAxis(form) === value }, label)));
  axis.dataset.formAxis = '';
  axis.onchange = () => update(entity.id, item => withFormChange(item, { axis: axis.value as 'x' | 'y' | 'z' }));
  section.append(el('label', { className: 'form-choice' }, 'Orientation ', axis));
  const color = el('input', { type: 'color', value: entity.color });
  color.dataset.formColor = '';
  color.oninput = () => update(entity.id, item => ({ ...item, color: color.value }), true);
  section.append(el('label', {}, 'Couleur ', color));
  // Stretched by « Place et taille » (or the gizmo): one click gives the shape its own proportions back.
  const natural = formSize(form);
  const local = localSize(entity);
  if (local.some((value, k) => Math.abs(value - natural[k]!) > 0.002)) {
    const reset = el('button', { type: 'button', title: 'La boîte reprend les cotes de la forme (ses paramètres), sans étirement' }, 'Retirer l’étirement');
    reset.dataset.formNatural = '';
    reset.onclick = () => update(entity.id, withNaturalSize);
    section.append(el('p', { className: 'hint' }, `Boîte étirée : ${local.map(cm).join(' × ')} au lieu de ${natural.map(cm).join(' × ')}.`), reset);
  }
  return section;
}
