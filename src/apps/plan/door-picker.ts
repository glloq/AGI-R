import { kitImage } from './kit-pictures';
import { DOOR_LOOK_SPECS, DOOR_MOTION_LABELS, doorLooksFor, doorMotion, doorMotionsFor, OPENING_DEFAULTS, openingKindsFor, ROBOT_HATCH_TINTS, type DoorLook, type DoorMotion, type OpeningKind } from '../../content/floor-plan-data';

/** What the picker chooses: the kind of opening and, for a leaf or a shut low passage, its look. */
export interface DoorPick {
  readonly kind: OpeningKind; readonly look?: DoorLook | undefined;
  /** Lot AC-1 (docs/93): how the leaf opens, among those of its look; `flip` the other way. */
  readonly motion?: DoorMotion | undefined; readonly flip?: boolean | undefined;
  /** Lot AC-5: the colour of a robot flap or grille ('' for its own). */
  readonly tint?: string | undefined;
}

/** Short names under the tiles (the full name is in the tooltip). */
const KIND_NAMES: Record<OpeningKind, string> = { passage: 'Passage', door: 'Porte', sliding: 'Coulissante', arch: 'Arche', crawl: 'Passage bas', window: 'Fenêtre' };
const PLAIN = 'plain';
/** Lot AC-5: a low passage left open (no flap) with a room behind. */
const OPEN = 'open';

/**
 * Pictogram of a kind of opening, or of the plain panel: the wall seen from the front, the opening
 * dark, the leaf grey with the way it opens (ADR 0084). Drawn once per size, kept for the visit.
 */
const painted = new Map<string, string>();
export function openingPicture(kind: OpeningKind | typeof PLAIN, size = 48): string {
  const key = `${kind}:${size}`;
  const known = painted.get(key);
  if (known !== undefined) return known;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  // Read back at once: on the graphics card, the read would wait for the picture of the room.
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) return '';
  const u = size / 48;
  ctx.fillStyle = '#8d979c';
  ctx.fillRect(0, 0, size, size);
  ctx.fillStyle = '#6f797e';
  ctx.fillRect(0, 44 * u, size, 4 * u);
  const hole = (x: number, y: number, w: number, h: number) => {
    ctx.fillStyle = '#141a1e';
    ctx.fillRect(x * u, y * u, w * u, h * u);
  };
  const leaf = (x: number, y: number, w: number, h: number) => {
    ctx.fillStyle = '#b9c4ca';
    ctx.fillRect(x * u, y * u, w * u, h * u);
    ctx.strokeStyle = '#4c565b';
    ctx.lineWidth = u;
    ctx.strokeRect((x + 0.5) * u, (y + 0.5) * u, (w - 1) * u, (h - 1) * u);
  };
  const arrow = (from: [number, number], to: [number, number]) => {
    ctx.strokeStyle = '#f2a541';
    ctx.fillStyle = '#f2a541';
    ctx.lineWidth = 2.5 * u;
    ctx.beginPath();
    ctx.moveTo(from[0] * u, from[1] * u);
    ctx.lineTo(to[0] * u, to[1] * u);
    ctx.stroke();
    const angle = Math.atan2(to[1] - from[1], to[0] - from[0]);
    ctx.beginPath();
    ctx.moveTo((to[0] + Math.cos(angle) * 3) * u, (to[1] + Math.sin(angle) * 3) * u);
    ctx.lineTo((to[0] + Math.cos(angle + 2.4) * 6) * u, (to[1] + Math.sin(angle + 2.4) * 6) * u);
    ctx.lineTo((to[0] + Math.cos(angle - 2.4) * 6) * u, (to[1] + Math.sin(angle - 2.4) * 6) * u);
    ctx.fill();
  };
  if (kind === 'passage') hole(15, 14, 18, 30);
  else if (kind === 'arch') {
    // Up to the ceiling: no lintel.
    hole(10, 0, 28, 44);
  } else if (kind === 'crawl') hole(17, 32, 14, 12);
  else if (kind === 'door') {
    // AC-1: a door opens as its look says (row « Ouverture »): the leaf alone, its handle.
    hole(15, 14, 18, 30);
    leaf(15, 14, 18, 30);
    ctx.fillStyle = '#f2a541';
    ctx.fillRect(28 * u, 28 * u, 3 * u, 2 * u);
  } else if (kind === 'sliding') {
    hole(15, 14, 18, 30);
    leaf(24, 14, 18, 30);
    arrow([38, 29], [28, 29]);
  } else {
    hole(15, 14, 18, 30);
    leaf(15, 14, 18, 30);
  }
  const url = canvas.toDataURL('image/png');
  painted.set(key, url);
  return url;
}

/**
 * Pictogram of how a leaf opens (AC-1): the opening seen from the front, the leaf or leaves and an
 * orange arrow (up, down, along the wall), or seen from above for a swinging leaf (a quarter circle).
 */
export function motionPicture(motion: DoorMotion | 'flip', size = 40): string {
  const key = `motion:${motion}:${size}`;
  const known = painted.get(key);
  if (known !== undefined) return known;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  // Read back at once: on the graphics card, the read would wait for the picture of the room.
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) return '';
  ctx.scale(size / 40, size / 40);
  ctx.fillStyle = '#8d979c';
  ctx.fillRect(0, 0, 40, 40);
  ctx.lineWidth = 2.5;
  ctx.strokeStyle = '#f2a541';
  ctx.fillStyle = '#f2a541';
  const arrow = (x0: number, y0: number, x1: number, y1: number) => {
    ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke();
    const a = Math.atan2(y1 - y0, x1 - x0);
    ctx.beginPath(); ctx.moveTo(x1 + Math.cos(a) * 3, y1 + Math.sin(a) * 3);
    ctx.lineTo(x1 + Math.cos(a + 2.4) * 5, y1 + Math.sin(a + 2.4) * 5);
    ctx.lineTo(x1 + Math.cos(a - 2.4) * 5, y1 + Math.sin(a - 2.4) * 5); ctx.fill();
  };
  const leaf = (x: number, y: number, w: number, h: number) => {
    ctx.fillStyle = '#b9c4ca'; ctx.fillRect(x, y, w, h);
    ctx.strokeStyle = '#4c565b'; ctx.lineWidth = 1; ctx.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1);
    ctx.strokeStyle = '#f2a541'; ctx.fillStyle = '#f2a541'; ctx.lineWidth = 2.5;
  };
  const hole = () => { ctx.fillStyle = '#141a1e'; ctx.fillRect(11, 6, 18, 30); };
  if (motion === 'swing' || motion === 'swing2' || motion === 'flip') {
    // Seen from above: the wall, the open leaf and its arc.
    ctx.fillStyle = '#4c565b'; ctx.fillRect(2, 24, 8, 4); ctx.fillRect(30, 24, 8, 4);
    const arc = (cx: number, from: number, to: number, r: number) => {
      ctx.strokeStyle = '#b9c4ca'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(cx, 26); ctx.lineTo(cx + r * Math.cos(to), 26 + r * Math.sin(to)); ctx.stroke();
      ctx.strokeStyle = '#f2a541'; ctx.lineWidth = 1.5; ctx.setLineDash([2, 2]); ctx.beginPath(); ctx.arc(cx, 26, r, Math.min(from, to), Math.max(from, to)); ctx.stroke(); ctx.setLineDash([]);
    };
    if (motion === 'swing2') { arc(10, 0, -Math.PI / 2, 10); arc(30, Math.PI, -Math.PI / 2, 10); } else if (motion === 'swing') arc(10, 0, -Math.PI / 2, 20);
    else { arc(10, 0, -Math.PI / 2, 20); arc(10, 0, Math.PI / 2, 12); }
  } else {
    hole();
    if (motion === 'up') { leaf(11, 6, 18, 14); arrow(20, 32, 20, 18); }
    else if (motion === 'down') { leaf(11, 24, 18, 12); arrow(20, 8, 20, 22); }
    else if (motion === 'slide') { leaf(20, 6, 18, 30); arrow(30, 21, 16, 21); }
    else { leaf(2, 6, 12, 30); leaf(26, 6, 12, 30); arrow(17, 21, 12, 21); arrow(23, 21, 28, 21); }
  }
  const url = canvas.toDataURL('image/png');
  painted.set(key, url);
  return url;
}

function tile(label: string, title: string, picture: string | HTMLImageElement, captions: boolean) {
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
  button.append(image);
  if (captions) button.append(Object.assign(document.createElement('span'), { textContent: label }));
  return button;
}

/**
 * Picture tiles for the doors of the plan (ADR 0084): one row of kinds (pictograms), one row of
 * looks (the kit models) for a leaf or a shut low passage. `set` gives the current choice and
 * where the opening is: `nowhere` true on an outside wall (only what stays shut), false with a room
 * behind (only what opens), undefined for the tool before the click (everything).
 */
export function doorPicker(choose: (pick: DoorPick) => void, options: { readonly captions?: boolean; readonly label?: string } = {}) {
  const captions = Boolean(options.captions);
  const element = document.createElement('div');
  element.className = captions ? 'door-picker door-picker-large' : 'door-picker';
  const kinds = document.createElement('div');
  kinds.className = 'door-picker-row';
  kinds.setAttribute('role', 'group');
  kinds.setAttribute('aria-label', options.label ?? 'Type d’ouverture');
  const looks = document.createElement('div');
  looks.className = 'door-picker-row';
  looks.setAttribute('role', 'group');
  looks.setAttribute('aria-label', 'Aspect');
  const motions = document.createElement('div');
  motions.className = 'door-picker-row';
  motions.setAttribute('role', 'group');
  motions.setAttribute('aria-label', 'Ouverture');
  const tints = document.createElement('div');
  tints.className = 'door-picker-row door-picker-tints';
  tints.setAttribute('role', 'group');
  tints.setAttribute('aria-label', 'Couleur');
  element.append(kinds, looks, motions, tints);
  let pick: DoorPick = { kind: 'passage' };
  let where: boolean | undefined;

  function build() {
    element.dataset.value = pick.kind;
    element.dataset.look = pick.look ?? '';
    kinds.replaceChildren();
    openingKindsFor(where, pick.kind).forEach((kind, index) => {
      const shut = where && kind !== 'crawl' ? ' (fermée : aucune pièce derrière)' : where ? ' (fermé par une chatière : aucune pièce derrière)' : '';
      const button = tile(KIND_NAMES[kind], `${OPENING_DEFAULTS[kind].label}${shut}${where === undefined ? ` (${index + 1})` : ''}`, openingPicture(kind), captions);
      button.dataset.openingKind = kind;
      button.setAttribute('aria-pressed', String(kind === pick.kind));
      button.onclick = () => {
        // A look kept when it fits the new kind (a wooden door that rises, then slides).
        const fits = pick.look && DOOR_LOOK_SPECS[pick.look].kinds.includes(kind) && (kind !== 'sliding' || doorMotionsFor(pick.look).some(motion => motion.startsWith('slide')));
        const look = fits ? pick.look : undefined;
        // PORTES-1: a sliding door slides, a door takes its look's own motion.
        set({ kind, look, motion: kind === 'sliding' ? 'slide' : undefined, flip: pick.flip }, where);
        choose(pick);
      };
      kinds.append(button);
    });
    // Looks: a leaf (a plain panel, or a kit model); a low passage only when shut (or not yet placed).
    // PORTES-1 (docs/129): a sliding door only in a look that slides (never a bulkhead door).
    const offered = doorLooksFor(pick.kind, where).filter(look => pick.kind !== 'sliding' || doorMotionsFor(look).some(motion => motion.startsWith('slide')));
    const leaf = pick.kind === 'door' || pick.kind === 'sliding';
    // AC-5: with a room behind, a low passage is open, or shut by a robot flap or a grille that opens.
    const crawl = pick.kind === 'crawl';
    const values: (DoorLook | typeof PLAIN | typeof OPEN)[] = leaf ? [PLAIN, ...offered] : crawl && where === false ? [OPEN, ...offered] : crawl ? offered : [];
    const chosen = pick.look ?? (leaf ? PLAIN : crawl && where === false ? OPEN : 'flap');
    looks.replaceChildren();
    looks.hidden = !values.length;
    for (const value of values) {
      const spec = value === PLAIN || value === OPEN ? undefined : DOOR_LOOK_SPECS[value];
      const label = spec?.label ?? (value === OPEN ? 'Ouvert' : 'Panneau lisse');
      const note = spec?.nowhere && where === undefined ? ' (sur un mur extérieur seulement)' : '';
      const button = tile(label, `Aspect : ${label}${note}`, spec ? kitImage(spec.model) : openingPicture(value === OPEN ? 'crawl' : PLAIN), captions);
      button.dataset.doorLook = value;
      button.setAttribute('aria-pressed', String(value === chosen));
      button.onclick = () => {
        // A motion kept when the new look allows it (AC-1).
        const look = value === PLAIN || value === OPEN ? undefined : value;
        const motion = pick.motion && doorMotionsFor(look).includes(pick.motion) ? pick.motion : undefined;
        // PORTES-1: the kind follows how the leaf now opens (a look that only swings is no sliding door).
        const opens = leaf ? doorMotion({ kind: pick.kind, motion }, look) : undefined;
        const kind = leaf && where !== true && opens ? (opens.startsWith('slide') ? 'sliding' : 'door') : pick.kind;
        set({ kind, look, motion: motion ?? (kind !== pick.kind ? opens : undefined), flip: pick.flip }, where);
        choose(pick);
      };
      looks.append(button);
    }
    // AC-1: how the leaf opens, the look's own motions only (a barn door never rises), and the other way.
    motions.replaceChildren();
    const robotLeaf = crawl && (pick.look === 'flap' || pick.look === 'vent');
    motions.hidden = !(leaf || robotLeaf) || where === true;
    if (!motions.hidden) {
      const current = doorMotion(pick, pick.look);
      for (const motion of doorMotionsFor(pick.look)) {
        const button = tile(DOOR_MOTION_LABELS[motion], `Ouverture : ${DOOR_MOTION_LABELS[motion]}`, motionPicture(motion), captions);
        button.dataset.doorMotion = motion;
        button.setAttribute('aria-pressed', String(motion === current));
        button.onclick = () => {
          // PORTES-1: the kind follows the motion (a door that slides is a sliding door), but on an outside wall.
          const kind = leaf && where !== true ? (motion.startsWith('slide') ? 'sliding' : 'door') : pick.kind;
          set({ ...pick, kind, motion }, where);
          choose(pick);
        };
        motions.append(button);
      }
      const flip = tile('Autre sens', 'Ouvrir dans l’autre sens (vers l’autre pièce, ou coulisser de l’autre côté)', motionPicture('flip'), captions);
      flip.dataset.doorFlip = '';
      flip.setAttribute('aria-pressed', String(Boolean(pick.flip)));
      flip.hidden = current === 'up' || current === 'down' || current === 'slide2';
      flip.onclick = () => {
        set({ ...pick, flip: !pick.flip }, where);
        choose(pick);
      };
      motions.append(flip);
    }
    // AC-5 (question 747): the colour of a robot flap or grille, five colours and its own.
    tints.replaceChildren();
    tints.hidden = !robotLeaf;
    if (robotLeaf) {
      for (const [value, name] of [['', 'D’origine'] as const, ...ROBOT_HATCH_TINTS]) {
        const button = document.createElement('button');
        button.type = 'button';
        button.title = `Couleur : ${name}`;
        button.setAttribute('aria-label', button.title);
        button.dataset.doorTint = value;
        button.className = 'door-picker-tint';
        button.style.background = value || 'linear-gradient(135deg, #d8822e 50%, #b9c2c7 50%)';
        button.setAttribute('aria-pressed', String((pick.tint ?? '') === value));
        button.onclick = () => {
          set({ ...pick, tint: value }, where);
          choose(pick);
        };
        tints.append(button);
      }
    }
  }

  function set(next: DoorPick, nowhere: boolean | undefined) {
    pick = next;
    where = nowhere;
    build();
  }
  build();
  return { element, set, value: () => pick };
}
