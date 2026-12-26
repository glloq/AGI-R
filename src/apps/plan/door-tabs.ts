/**
 * Doors in tabs (lot PORTES-1, docs/129): the doors of the plan sorted by how they open, so that a
 * look is only offered with the motions that fit it (an airlock never swings on hinges, a bulkhead
 * door never slides). Five tabs: « Battantes » (on hinges), « Coulissantes » (along the wall),
 * « Montantes » (up into the lintel or down into the floor), « Passages » (no leaf: passage, arch,
 * bricked doorway) and « Robot » (low passages: open, flap, grille, tilting hatch). Each tab shows the
 * variants of its motion (one or two leaves, up or down) and the other way, then its models in large
 * pictures. The kind of the opening follows the tab (a door that slides
 * is a sliding door). Used by the « Portes et trappes » tool and the inspector of a door of the plan;
 * same hooks as `doorPicker` (`data-door-look`, `data-door-motion`, `data-door-flip`, `data-door-tint`).
 */
import './door-tabs.css';
import { kitImage } from './kit-pictures';
import { motionPicture, openingPicture, type DoorPick } from './door-picker';
import { DOOR_LOOK_SPECS, DOOR_MOTION_LABELS, doorMotion, doorMotionsFor, ROBOT_HATCH_TINTS, type DoorLook, type DoorMotion } from '../../content/floor-plan-data';

export type DoorFamily = 'swing' | 'slide' | 'lift' | 'passage' | 'robot';

/** The tabs, in order: their name, a line on what they hold, the motions of their leaves. */
export const DOOR_FAMILIES: readonly { readonly id: DoorFamily; readonly label: string; readonly hint: string; readonly motions?: readonly DoorMotion[] }[] = [
  { id: 'swing', label: 'Battantes', hint: 'Sur gonds : le battant tourne vers une des deux pièces.', motions: ['swing', 'swing2'] },
  { id: 'slide', label: 'Coulissantes', hint: 'Le vantail glisse le long du mur, d’un côté ou des deux.', motions: ['slide', 'slide2'] },
  { id: 'lift', label: 'Montantes', hint: 'Le vantail monte dans le linteau, ou descend dans le sol.', motions: ['up', 'down'] },
  { id: 'passage', label: 'Passages', hint: 'Sans vantail : passage, arche, ou porte murée sur un mur extérieur.' },
  { id: 'robot', label: 'Robot', hint: 'Passages bas pour R-01 : ouverts, ou fermés par une trappe ou une grille.' },
];

/** Short names of the motions under their pictures (the full name is in the tooltip). */
const MOTION_NAMES: Record<DoorMotion, string> = { up: 'Monte', down: 'Descend', slide: '1 vantail', slide2: '2 vantaux', swing: '1 battant', swing2: '2 battants' };

/** The tab a door belongs to: its kind, and for a leaf, how it opens. */
export function doorFamilyOf(pick: DoorPick): DoorFamily {
  if (pick.kind === 'crawl') return 'robot';
  if (pick.kind === 'passage' || pick.kind === 'arch' || pick.look === 'bricked') return 'passage';
  const motion = doorMotion(pick, pick.look);
  return motion.startsWith('swing') ? 'swing' : motion.startsWith('slide') ? 'slide' : 'lift';
}

/** The looks of a door shown in a tab of leaves: those that open in one of its motions (the plain panel first). */
export function familyLooks(family: DoorFamily): (DoorLook | undefined)[] {
  const motions = DOOR_FAMILIES.find(item => item.id === family)?.motions;
  if (!motions) return [];
  const looks = (Object.keys(DOOR_LOOK_SPECS) as DoorLook[]).filter(look => DOOR_LOOK_SPECS[look].kinds.includes('door') && !DOOR_LOOK_SPECS[look].nowhere
    && doorMotionsFor(look).some(motion => motions.includes(motion)));
  return [undefined, ...looks];
}

/**
 * The choice made by a click on a look in a tab of leaves: the tab's motion that the look takes (the
 * one shown when it fits, else the look's own first one in the tab), the kind of the tab.
 */
export function familyPick(family: DoorFamily, look: DoorLook | undefined, current: DoorPick, nowhere: boolean | undefined): DoorPick {
  const motions = DOOR_FAMILIES.find(item => item.id === family)?.motions ?? [];
  const allowed = doorMotionsFor(look).filter(motion => motions.includes(motion));
  const motion = current.motion && allowed.includes(current.motion) ? current.motion : allowed[0];
  // An outside wall takes no sliding door (openingKindsFor): there the leaf stays shut anyway.
  const kind = family === 'slide' && nowhere !== true ? 'sliding' : 'door';
  return { kind, look, motion, flip: current.flip };
}

const PLAIN = 'plain';
const OPEN = 'open';

function tile(label: string, title: string, picture: string | HTMLImageElement) {
  const button = document.createElement('button');
  button.type = 'button';
  button.title = title;
  button.setAttribute('aria-label', title);
  let image = picture;
  if (typeof image === 'string') {
    const src = image;
    image = document.createElement('img');
    image.alt = '';
    if (src) image.src = src;
  }
  button.append(image, Object.assign(document.createElement('span'), { textContent: label }));
  return button;
}

/**
 * The tabbed door picker. `set` gives the current choice and where the opening is: `nowhere` true
 * on an outside wall (only what stays shut, no motion), false with a room behind (only what opens),
 * undefined for the tool before the click (everything).
 */
export function doorTabs(choose: (pick: DoorPick) => void, options: { readonly label?: string } = {}) {
  const element = document.createElement('div');
  element.className = 'door-tabs';
  const bar = document.createElement('div');
  bar.className = 'door-tabs-bar';
  bar.setAttribute('role', 'tablist');
  bar.setAttribute('aria-label', options.label ?? 'Familles de portes');
  const hint = document.createElement('p');
  hint.className = 'door-tabs-hint';
  const looks = document.createElement('div');
  looks.className = 'door-tabs-grid';
  looks.setAttribute('role', 'group');
  looks.setAttribute('aria-label', 'Modèle');
  const motionTitle = Object.assign(document.createElement('h5'), { className: 'door-tabs-title', textContent: 'Ouverture' });
  const motions = document.createElement('div');
  motions.className = 'door-tabs-motions';
  motions.setAttribute('role', 'group');
  motions.setAttribute('aria-label', 'Ouverture');
  const tints = document.createElement('div');
  tints.className = 'door-picker-row door-picker-tints';
  tints.setAttribute('role', 'group');
  tints.setAttribute('aria-label', 'Couleur');
  // How it opens stands between the tab and its models, in one low row (docs/190): under the pictures it was out of sight.
  const opening = document.createElement('div');
  opening.className = 'door-tabs-opening';
  opening.append(motionTitle, motions);
  element.append(bar, hint, opening, tints, looks);
  let pick: DoorPick = { kind: 'door' };
  let where: boolean | undefined;
  /** The tab shown: the door's own, or another one the author looks through (nothing changes yet). */
  let shown: DoorFamily = 'swing';

  const commit = (next: DoorPick) => {
    pick = next;
    shown = doorFamilyOf(pick);
    build();
    choose(pick);
  };

  function lookTile(value: DoorLook | typeof PLAIN | typeof OPEN, label: string, title: string, picture: string | HTMLImageElement, pressed: boolean, onclick: () => void) {
    const button = tile(label, title, picture);
    button.dataset.doorLook = value;
    button.setAttribute('aria-pressed', String(pressed));
    button.onclick = onclick;
    looks.append(button);
  }

  function build() {
    const own = doorFamilyOf(pick);
    element.dataset.value = pick.kind;
    element.dataset.look = pick.look ?? '';
    element.dataset.family = shown;
    bar.replaceChildren();
    for (const family of DOOR_FAMILIES) {
      const button = document.createElement('button');
      button.type = 'button';
      button.setAttribute('role', 'tab');
      button.dataset.doorFamily = family.id;
      button.textContent = family.label;
      button.title = family.hint;
      button.setAttribute('aria-selected', String(family.id === shown));
      button.classList.toggle('door-tabs-own', family.id === own);
      button.onclick = () => {
        shown = family.id;
        build();
      };
      bar.append(button);
    }
    const spec = DOOR_FAMILIES.find(family => family.id === shown)!;
    hint.textContent = where === true && spec.motions ? `${spec.hint} Ici, aucune pièce derrière : la porte reste fermée.` : spec.hint;
    looks.replaceChildren();
    if (spec.motions) {
      for (const look of familyLooks(shown)) {
        const name = look ? DOOR_LOOK_SPECS[look].label : 'Panneau lisse';
        const allowed = doorMotionsFor(look).filter(motion => spec.motions!.includes(motion)).map(motion => DOOR_MOTION_LABELS[motion].toLowerCase());
        lookTile(look ?? PLAIN, name, `${name} : ${allowed.join(', ')}`, look ? kitImage(DOOR_LOOK_SPECS[look].model) : openingPicture(PLAIN), own === shown && pick.look === look,
          () => commit(familyPick(shown, look, pick, where)));
      }
    } else if (shown === 'passage') {
      if (where !== true) {
        lookTile(PLAIN, 'Passage', 'Passage : une ouverture sous un linteau, sans porte', openingPicture('passage'), pick.kind === 'passage', () => commit({ kind: 'passage' }));
        lookTile(OPEN, 'Arche', 'Arche : une ouverture jusqu’au plafond, sans linteau', openingPicture('arch'), pick.kind === 'arch', () => commit({ kind: 'arch' }));
      }
      if (where !== false) {
        lookTile('bricked', DOOR_LOOK_SPECS.bricked.label, `Porte ${DOOR_LOOK_SPECS.bricked.label.toLowerCase()} : sur un mur extérieur seulement (aucune pièce derrière)`, kitImage(DOOR_LOOK_SPECS.bricked.model),
          pick.look === 'bricked', () => commit({ kind: 'door', look: 'bricked' }));
      }
    } else {
      if (where !== true) lookTile(OPEN, 'Ouvert', 'Passage bas ouvert : R-01 passe à quatre pattes', openingPicture('crawl'), pick.kind === 'crawl' && !pick.look, () => commit({ kind: 'crawl' }));
      for (const look of ['flap', 'vent', 'hatch'] as const) {
        const spec = DOOR_LOOK_SPECS[look];
        if (spec.nowhere && where === false) continue;
        const note = spec.nowhere ? ' (sur un mur extérieur seulement)' : '';
        lookTile(look, spec.label, `${spec.label}${note}`, kitImage(spec.model), pick.kind === 'crawl' && pick.look === look,
          () => commit({ kind: 'crawl', look, motion: pick.motion && doorMotionsFor(look).includes(pick.motion) ? pick.motion : undefined, tint: pick.tint }));
      }
    }
    // The variants of the tab's motion for the model chosen, and the other way.
    motions.replaceChildren();
    const leaf = (pick.kind === 'door' || pick.kind === 'sliding') && pick.look !== 'bricked';
    const robotLeaf = pick.kind === 'crawl' && (pick.look === 'flap' || pick.look === 'vent');
    // Another tab of leaves looked through: its motions too, for the model kept when it takes one (else the plain
    // panel), so that the row never comes and goes above the pictures.
    const kept = own === shown || familyLooks(shown).includes(pick.look) ? pick.look : undefined;
    const offered = where === true ? [] : own === shown && (leaf || robotLeaf)
      ? doorMotionsFor(pick.look).filter(motion => robotLeaf || spec.motions?.includes(motion))
      : spec.motions ? doorMotionsFor(kept).filter(motion => spec.motions!.includes(motion)) : [];
    opening.hidden = !offered.length;
    if (offered.length) {
      const current = own === shown ? doorMotion(pick, pick.look) : undefined;
      for (const motion of offered) {
        const button = tile(MOTION_NAMES[motion], `Ouverture : ${DOOR_MOTION_LABELS[motion]}`, motionPicture(motion));
        button.dataset.doorMotion = motion;
        button.setAttribute('aria-pressed', String(motion === current));
        button.onclick = () => commit(own === shown ? { ...pick, motion } : familyPick(shown, kept, { ...pick, motion }, where));
        motions.append(button);
      }
      if (current && current !== 'up' && current !== 'down' && current !== 'slide2') {
        const flip = tile('Autre sens', current.startsWith('swing') ? 'S’ouvrir vers l’autre pièce' : 'Coulisser de l’autre côté', motionPicture('flip'));
        flip.dataset.doorFlip = '';
        flip.setAttribute('aria-pressed', String(Boolean(pick.flip)));
        flip.onclick = () => commit({ ...pick, flip: !pick.flip });
        motions.append(flip);
      }
    }
    // AC-5 (question 747): the colour of a robot flap or grille, five colours and its own.
    tints.replaceChildren();
    tints.hidden = !(robotLeaf && own === shown);
    if (!tints.hidden) {
      for (const [value, name] of [['', 'D’origine'] as const, ...ROBOT_HATCH_TINTS]) {
        const button = document.createElement('button');
        button.type = 'button';
        button.title = `Couleur : ${name}`;
        button.setAttribute('aria-label', button.title);
        button.dataset.doorTint = value;
        button.className = 'door-picker-tint';
        button.style.background = value || 'linear-gradient(135deg, #d8822e 50%, #b9c2c7 50%)';
        button.setAttribute('aria-pressed', String((pick.tint ?? '') === value));
        button.onclick = () => commit({ ...pick, tint: value });
        tints.append(button);
      }
    }
  }

  function set(next: DoorPick, nowhere: boolean | undefined) {
    pick = next;
    where = nowhere;
    shown = doorFamilyOf(pick);
    build();
  }
  build();
  return { element, set, value: () => pick, show(family: DoorFamily) { shown = family; build(); } };
}
