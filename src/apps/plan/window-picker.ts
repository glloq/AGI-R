/**
 * The choice of a window in pictures (lot FENETRES-1, docs/259): what it is made of, what it shows when
 * nothing is behind, the colour of its glass. Used by the « Fenêtres » tool and by the inspector.
 */
import './door-tabs.css';
import './window-picker.css';
import { DEFAULT_VIEW, DEFAULT_WINDOW, WINDOW_LOOK_SPECS, WINDOW_LOOKS, WINDOW_VIEW_SPECS, WINDOW_VIEWS, type WindowLook, type WindowView } from '../../content/windows';

/** `tint`: the colour of the glass, '' for clear. */
export interface WindowChoice { readonly pane: WindowLook; readonly view: WindowView; readonly tint: string }

export const GLASS_TINTS: readonly (readonly [string, string])[] = [['', 'Claire'], ['#3a8fd8', 'Bleue'], ['#3fa05a', 'Verte'], ['#e2a03c', 'Ambre'], ['#d84a3a', 'Rouge'], ['#5a6268', 'Fumée']];

const svg = (body: string, kind = '') => `<svg viewBox="0 0 48 48" preserveAspectRatio="xMidYMax slice" aria-hidden="true" class="window-picture ${kind}">${body}</svg>`;
const sash = (x: number, y: number, w: number, h: number, bars = '') => `<rect x="${x}" y="${y}" width="${w}" height="${h}" class="glass"/>${bars}<path class="shine" d="M${x + w * 0.3} ${y + h * 0.8} L${x + w * 0.48} ${y + h * 0.2} M${x + w * 0.42} ${y + h * 0.8} L${x + w * 0.6} ${y + h * 0.2}"/><rect x="${x}" y="${y}" width="${w}" height="${h}" class="frame"/>`;
const lines = (path: string, kind = 'bar') => `<path class="${kind}" d="${path}"/>`;
const LOOK_PICTURES: Record<WindowLook, string> = {
  plain: sash(9, 12, 30, 24, lines('M24 12 V36')),
  panes: sash(7, 10, 34, 28, lines('M15.5 10 V38 M24 10 V38 M32.5 10 V38 M7 19.3 H41 M7 28.6 H41')),
  bay: sash(6, 7, 36, 35, lines('M24 7 V42')),
  band: sash(3, 17, 42, 13, lines('M17 17 V30 M31 17 V30')),
  porthole: '<circle cx="24" cy="24" r="13" class="glass"/><path class="shine" d="M19 31 L26 17 M23 32 L30 18"/><circle cx="24" cy="24" r="14" class="frame thick"/>',
  bars: '<rect x="11" y="13" width="26" height="22" class="hole"/>' + lines('M16 13 V35 M21.3 13 V35 M26.6 13 V35 M32 13 V35') + '<rect x="11" y="13" width="26" height="22" class="frame"/>',
  blinds: sash(9, 11, 30, 26, lines('M9 15 H39 M9 19 H39 M9 23 H39 M9 27 H39 M9 31 H39')),
  frosted: '<rect x="9" y="12" width="30" height="24" class="frosted"/><path class="bar" d="M24 12 V36"/><rect x="9" y="12" width="30" height="24" class="frame"/>',
};
const town = (fill: string, lamp = '') => `<path fill="${fill}" d="M0 48 V33 H6 V27 H13 V35 H18 V22 H21 V18 H23 V22 H29 V34 H35 V29 H42 V36 H48 V48 Z"/>${lamp ? `<path fill="${lamp}" d="M8 30h2v2h-2z M20 25h2v2h-2z M25 29h2v2h-2z M37 32h2v2h-2z"/>` : ''}`;
const sky = (top: string, low: string, id: string) => `<linearGradient id="window-sky-${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${top}"/><stop offset="0.75" stop-color="${low}"/></linearGradient><rect width="48" height="48" fill="url(#window-sky-${id})"/>`;
const VIEW_PICTURES: Record<WindowView, string> = {
  day: `${sky('#6fa0d2', '#cfe2ea', 'day')}<path d="M8 12h11 M14 9h9 M31 17h9" stroke="#fff" stroke-width="3" stroke-linecap="round"/>${town('#7d9097')}`,
  dusk: `${sky('#5d4a72', '#f2a25b', 'dusk')}${town('#452f3b', '#f8c65c')}`,
  night: `${sky('#0b1126', '#26304f', 'night')}<path d="M9 9h1.4v1.4H9z M20 6h1.4v1.4H20z M31 12h1.4v1.4H31z M41 7h1.4v1.4H41z" fill="#dfe8ff"/>${town('#0b0e18', '#f2b64a')}`,
  wall: `<rect width="48" height="48" fill="#5d372c"/><path d="M0 12H48 M0 24H48 M0 36H48 M12 0V12 M36 0V12 M24 12V24 M12 24V36 M36 24V36 M24 36V48" stroke="#3b2a24" stroke-width="2"/>`,
  fog: `${sky('#8f999d', '#b3bbbe', 'fog')}${town('#a3acaf')}`,
  dark: '<rect width="48" height="48" fill="#050607"/>',
};

export function windowPicker(choose: (next: WindowChoice, changed: keyof WindowChoice) => void) {
  const element = document.createElement('div');
  element.className = 'door-tabs window-picker';
  let now: WindowChoice = { pane: DEFAULT_WINDOW, view: DEFAULT_VIEW, tint: '' };
  let behind: boolean | undefined;
  const title = (text: string) => Object.assign(document.createElement('h5'), { className: 'door-tabs-title', textContent: text });
  const group = (label: string, kind: string) => {
    const node = document.createElement('div');
    node.className = kind;
    node.setAttribute('role', 'group');
    node.setAttribute('aria-label', label);
    return node;
  };
  const tile = (label: string, hint: string, picture: string, pressed: boolean, data: Record<string, string>, next: Partial<WindowChoice>) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.title = hint;
    button.setAttribute('aria-pressed', String(pressed));
    Object.assign(button.dataset, data);
    button.innerHTML = picture;
    button.append(Object.assign(document.createElement('span'), { textContent: label }));
    button.onclick = () => {
      now = { ...now, ...next };
      build();
      choose(now, Object.keys(next)[0] as keyof WindowChoice);
    };
    return button;
  };
  function build() {
    const looks = group('Modèle de fenêtre', 'door-tabs-grid');
    for (const look of WINDOW_LOOKS) {
      const { label, hint } = WINDOW_LOOK_SPECS[look];
      looks.append(tile(label, `${label} : ${hint.charAt(0).toLowerCase()}${hint.slice(1)}`, svg(LOOK_PICTURES[look]), now.pane === look, { windowLook: look }, { pane: look }));
    }
    const views = group('Vue quand rien n’est derrière', 'door-tabs-grid window-views');
    for (const view of WINDOW_VIEWS) {
      const { label } = WINDOW_VIEW_SPECS[view];
      views.append(tile(label, `${label} : ce que la fenêtre montre quand aucune pièce n’est derrière`, svg(VIEW_PICTURES[view], 'window-view'), now.view === view, { windowView: view }, { view }));
    }
    const tints = group('Couleur de la vitre', 'door-picker-row door-picker-tints');
    for (const [value, name] of GLASS_TINTS) {
      const button = tile('', `Vitre ${name.toLowerCase()}`, '', now.tint === value, { windowTint: value }, { tint: value });
      button.className = 'door-picker-tint';
      button.setAttribute('aria-label', button.title);
      button.style.background = value || 'linear-gradient(135deg, #d8ecf2 45%, #9fb9c2 55%)';
      tints.append(button);
    }
    element.dataset.look = now.pane;
    element.replaceChildren(looks,
      // With a room behind, the window shows it: there is no view to choose.
      ...(behind ? [] : [title(behind === false ? 'Vue dehors' : 'Vue dehors (si aucune pièce n’est derrière)'), views]),
      ...(now.pane === 'bars' ? [] : [title('Vitre'), tints]));
  }
  build();
  return {
    element, value: () => now,
    /** `room`: whether a room is behind (undefined: not known yet, the tool before the click). */
    set(next: WindowChoice, room: boolean | undefined) { now = next; behind = room; build(); },
  };
}
