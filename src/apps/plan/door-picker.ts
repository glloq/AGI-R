import { DOOR_LOOK_SPECS, doorLooksFor, OPENING_DEFAULTS, openingKindsFor, type DoorLook, type OpeningKind } from '../../content/floor-plan-data';

/** What the picker chooses: the kind of opening and, for a leaf or a shut low passage, its look. */
export interface DoorPick { readonly kind: OpeningKind; readonly look?: DoorLook | undefined }

/** Short names under the tiles (the full name is in the tooltip). */
const KIND_NAMES: Record<OpeningKind, string> = { passage: 'Passage', door: 'Porte', sliding: 'Coulissante', arch: 'Arche', crawl: 'Passage bas' };
const PLAIN = 'plain';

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
  const ctx = canvas.getContext('2d');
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
    hole(15, 14, 18, 30);
    leaf(15, 24, 18, 20);
    arrow([24, 40], [24, 28]);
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

/** Pictures of the looks (kit models), rendered once for the visit with the catalogue's renderer. */
const lookPictures = new Map<DoorLook, string>();
let rendering: Promise<void> | undefined;
function renderLooks() {
  rendering ??= (async () => {
    const { renderThumbnails, pictureOf } = await import('../../rendering/thumbnails');
    const ids = Object.keys(DOOR_LOOK_SPECS) as DoorLook[];
    const byValue = new Map(ids.map(id => [`kit:${DOOR_LOOK_SPECS[id].model}`, id]));
    const show = (value: string, url: string) => {
      const id = byValue.get(value);
      if (!id) return;
      lookPictures.set(id, url);
      // Every picker on screen shows it at once (they are rebuilt often: no listener to keep).
      for (const image of document.querySelectorAll<HTMLImageElement>(`[data-door-look="${id}"] img`)) image.src = url;
    };
    // Pictures the catalogue already rendered are reused (the renderer skips them silently).
    for (const value of byValue.keys()) {
      const known = pictureOf(value);
      if (known) show(value, known);
    }
    await renderThumbnails([...byValue.keys()], show, new AbortController().signal);
  })().catch(() => undefined);
  return rendering;
}

function tile(label: string, title: string, picture: string, captions: boolean) {
  const button = document.createElement('button');
  button.type = 'button';
  button.title = title;
  button.setAttribute('aria-label', title);
  const image = document.createElement('img');
  image.alt = '';
  if (picture) image.src = picture;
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
  element.append(kinds, looks);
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
        const look = pick.look && DOOR_LOOK_SPECS[pick.look].kinds.includes(kind) ? pick.look : undefined;
        set({ kind, look }, where);
        choose(pick);
      };
      kinds.append(button);
    });
    // Looks: a leaf (a plain panel, or a kit model); a low passage only when shut (or not yet placed).
    const offered = doorLooksFor(pick.kind, where);
    const leaf = pick.kind === 'door' || pick.kind === 'sliding';
    const values: (DoorLook | typeof PLAIN)[] = leaf ? [PLAIN, ...offered] : pick.kind === 'crawl' && where !== false ? offered : [];
    const chosen = pick.look ?? (leaf ? PLAIN : 'flap');
    looks.replaceChildren();
    looks.hidden = !values.length;
    for (const value of values) {
      const spec = value === PLAIN ? undefined : DOOR_LOOK_SPECS[value];
      const label = spec?.label ?? 'Panneau lisse';
      const note = spec?.nowhere && where === undefined ? ' (sur un mur extérieur seulement)' : '';
      const button = tile(label, `Aspect : ${label}${note}`, value === PLAIN ? openingPicture(PLAIN) : lookPictures.get(value) ?? '', captions);
      button.dataset.doorLook = value;
      button.setAttribute('aria-pressed', String(value === chosen));
      button.onclick = () => {
        set({ kind: pick.kind, look: value === PLAIN ? undefined : value }, where);
        choose(pick);
      };
      looks.append(button);
    }
    if (values.some(value => value !== PLAIN && !lookPictures.has(value))) void renderLooks();
  }

  function set(next: DoorPick, nowhere: boolean | undefined) {
    pick = next;
    where = nowhere;
    build();
  }
  build();
  return { element, set, value: () => pick };
}
