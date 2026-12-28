import { entityFamily, knockable, objectImpact, SOUND_FAMILY_LABELS } from '../../content/material-sounds';
import type { Room } from '../../content/room';
import type { CueAssignment } from '../../content/sound-cues';
import { button, el } from '../dom';
import { icon } from '../icons';
import { soundBrowser, type SoundBrowserHost } from './sound-browser';
import type { AvailableSound, SoundGroup } from './catalogue/available';
import { slotId, slotLoops, slotSound, slotTakesSilence, slotValue, type SoundSlot } from './sound-slots';

/**
 * The inspector of one place that plays a sound (lot SONS-8, docs/148): what it plays now, back to
 * the sound of origin, silence, and the whole library to choose another. For the sounds of R-01,
 * of the materials, of an object R-01 knocks into, and of an event of a source.
 */
export interface SlotPanelHost extends Pick<SoundBrowserHost, 'room' | 'labels' | 'listen' | 'favourites'> {
  slot(): SoundSlot | undefined;
  value(room: Room, slot: SoundSlot): string | undefined;
  play(slot: SoundSlot): void;
  /** Opens the editor of the sound played there. */
  edit(slot: SoundSlot): void;
  /** A sound of the library, silence, or undefined: the sound of origin. */
  set(slot: SoundSlot, sound: AvailableSound | 'silent' | undefined): void;
  select(slot: SoundSlot): void;
  locate(id: string): void;
  /** Back to the settings of the source, for an event of a source. */
  close(): void;
}

const SUITED: Readonly<Record<'impact' | 'roll' | 'push', readonly SoundGroup[]>> = { impact: ['IMP', 'knocks'], roll: ['machines', 'MAT'], push: ['MAT', 'machines'] };

export function slotPanel(host: SlotPanelHost) {
  const named = <T extends HTMLElement>(control: T, data: string) => { control.dataset[data] = ''; return control; };
  const withSlot = (action: (slot: SoundSlot) => void) => () => { const slot = host.slot(); if (slot) action(slot); };
  const now = el('strong', {});
  const listen = named(button('Écouter', withSlot(host.play)), 'slotPlay');
  listen.insertAdjacentHTML('afterbegin', icon('play'));
  const edit = named(button('Modifier', withSlot(host.edit), 'Régler ce son pour ce niveau'), 'slotEdit');
  edit.insertAdjacentHTML('afterbegin', icon('sliders'));
  const origin = named(button('Son d’origine', withSlot(slot => host.set(slot, undefined))), 'slotOrigin');
  const silent = named(button('Aucun son', withSlot(slot => host.set(slot, 'silent'))), 'slotSilent');
  const locate = named(button('Voir sur le plan', withSlot(slot => { if (slot.at === 'object') host.locate(slot.id); })), 'slotLocate');
  const back = named(button('← Réglages de la source', () => host.close()), 'slotClose');
  const family = named(button('', withSlot(slot => {
    const entity = slot.at === 'object' ? host.room()?.entities.find(item => item.id === slot.id) : undefined;
    if (entity) host.select({ at: 'family', family: entityFamily(entity), use: 'impact' });
  })), 'slotFamily');
  const help = el('p', { className: 'sound-source-type' });
  const objects = named(el('details', { className: 'sound-library-section' }), 'slotObjects');
  const browser = soundBrowser({
    room: host.room, labels: host.labels, listen: host.listen, favourites: host.favourites,
    choose: {
      pick: sound => withSlot(slot => { host.set(slot, sound); host.listen(sound); })(),
      current: () => { const room = host.room(); const slot = host.slot(); return room && slot ? slotSound(room, slot) : undefined; },
      suited: () => { const slot = host.slot(); return !slot ? [] : slot.at === 'family' ? SUITED[slot.use] : slot.at === 'object' || (slot.at === 'action' && (slot.key === 'bump' || slot.key === 'landing')) ? SUITED.impact : []; },
      loops: () => { const slot = host.slot(); return !!slot && slotLoops(slot); },
    },
  });
  const element = named(el('div', { className: 'sound-slot', hidden: true },
    back, family,
    el('div', { className: 'sound-slot-now' }, el('span', { className: 'sound-source-type' }, 'Joue maintenant'), now),
    el('div', { className: 'sound-slot-actions' }, listen, edit, origin, silent, locate), help, objects,
    el('h3', {}, 'Choisir un autre son'), browser.element), 'soundSlot');

  function refresh() {
    const room = host.room();
    const slot = host.slot();
    element.hidden = !room || !slot;
    if (!room || !slot) return;
    if (element.dataset.soundSlot !== slotId(slot)) objects.open = false;
    element.dataset.soundSlot = slotId(slot);
    const value: CueAssignment | undefined = slotValue(room, slot);
    now.textContent = host.value(room, slot) ?? (slot.at === 'object' ? 'Son de la matière' : 'Son d’origine');
    listen.disabled = value === 'silent';
    edit.hidden = !slotSound(room, slot);
    origin.textContent = slot.at === 'object' ? 'Son de la matière' : 'Son d’origine';
    origin.setAttribute('aria-pressed', String(value === undefined));
    silent.hidden = !slotTakesSilence(slot);
    silent.setAttribute('aria-pressed', String(value === 'silent'));
    locate.hidden = slot.at !== 'object';
    back.hidden = slot.at !== 'cue';
    family.hidden = slot.at !== 'object';
    if (slot.at === 'object') family.textContent = `← Tous les objets : ${SOUND_FAMILY_LABELS[entityFamily(room.entities.find(entity => entity.id === slot.id))]}`;
    help.textContent = slot.at === 'family' && slot.use === 'push' ? 'Entendu quand R-01 pousse ou traîne un objet sur ce sol, et quand l’objet glisse. Il tourne en boucle et suit la vitesse : seuls les sons faits d’échantillons sont proposés.'
      : slotLoops(slot) ? 'Le roulement tourne en boucle et suit la vitesse : seuls les sons faits d’échantillons sont proposés (les sons « Marche » se raccordent sans à-coup).'
      : slot.at === 'action' && (slot.key === 'bump' || slot.key === 'landing') ? 'D’origine : le choc de la matière touchée. Un son choisi ici le remplace partout ; un bruitage de R-01 ne s’y ajoute que pour une vraie chute ou un choc très vif.' : '';
    help.hidden = !help.textContent;
    // The objects R-01 can knock into, each with its own choc if wanted (SONS-2, note 65).
    const list = slot.at === 'family' && slot.use === 'impact' ? room.entities.filter(entity => knockable(entity) && entityFamily(entity) === slot.family) : [];
    objects.hidden = !list.length;
    objects.replaceChildren(el('summary', {}, el('h3', {}, 'Un objet en particulier'), el('small', {}, String(list.length))), ...list.map(entity => {
      const target: SoundSlot = { at: 'object', id: entity.id };
      const own = objectImpact(entity);
      const name = el('button', { type: 'button', className: 'robot-sound-name' }, el('span', {}, entity.label ?? entity.id), el('small', {}, own ? host.value(room, target) ?? '' : 'Son de la matière'));
      name.dataset.objectSlot = entity.id;
      name.onclick = () => host.select(target);
      return el('div', { className: own ? 'robot-sound changed' : 'robot-sound' }, name);
    }));
    browser.refresh();
  }
  return { element, refresh };
}
