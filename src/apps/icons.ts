import { PLAY_PATHS, iconSvg } from './icons-play';

export { iconSvg };

/**
 * Interface icons as inline SVG (24 × 24, stroke = currentColor): no font or file to load, they
 * follow the button colour. A button keeps its name for screen readers (aria-label or text).
 */
const paths = {
  ...PLAY_PATHS,
  help: '<circle cx="12" cy="12" r="9"/><path d="M9.6 9.3a2.5 2.5 0 1 1 3.4 2.3c-.7.3-1 .9-1 1.6v.6"/><path d="M12 17h.01"/>',
  pointer: '<path d="M5 3l13 7-6 1.5L9.5 18z"/><path d="M12.5 12.5l5 5"/>',
  move: '<path d="M12 3v18M3 12h18"/><path d="M9 6l3-3 3 3M9 18l3 3 3-3M6 9l-3 3 3 3M18 9l3 3-3 3"/>',
  rotate: '<path d="M20 12a8 8 0 1 1-2.3-5.7"/><path d="M20 4v4.5h-4.5"/>',
  hand: '<path d="M8 12V5.5a1.5 1.5 0 0 1 3 0V11"/><path d="M11 10.5V4a1.5 1.5 0 0 1 3 0v7"/><path d="M14 10.5V5.5a1.5 1.5 0 0 1 3 0V13"/><path d="M8 11.5a1.5 1.5 0 0 0-3 0V14a7 7 0 0 0 14 0v-3.5a1.5 1.5 0 0 0-2-1.4"/>',
  play: '<path d="M7 4.5v15l12-7.5z"/>',
  pause: '<path d="M8 5v14M16 5v14"/>',
  stop: '<rect x="6" y="6" width="12" height="12" rx="1.5"/>',
  film: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M7 5v14M17 5v14M3 10h4M3 14h4M17 10h4M17 14h4"/>',
  toStart: '<path d="M6 5v14"/><path d="M19 5.5v13L9 12z"/>',
  toEnd: '<path d="M18 5v14"/><path d="M5 5.5v13L15 12z"/>',
  prevKey: '<path d="M14 6l-6 6 6 6"/><path d="M19 6l-6 6 6 6"/>',
  nextKey: '<path d="M10 6l6 6-6 6"/><path d="M5 6l6 6-6 6"/>',
  stepBack: '<path d="M16 6l-7 6 7 6z"/><path d="M7 6v12"/>',
  stepForward: '<path d="M8 6l7 6-7 6z"/><path d="M17 6v12"/>',
  loop: '<path d="M17 3l3 3-3 3"/><path d="M4 12V9a3 3 0 0 1 3-3h13"/><path d="M7 21l-3-3 3-3"/><path d="M20 12v3a3 3 0 0 1-3 3H4"/>',
  record: '<circle cx="12" cy="12" r="6" fill="currentColor"/>',
  key: '<path d="M12 4l7 8-7 8-7-8z"/>',
  fit: '<path d="M4 9V5h4M20 9V5h-4M4 15v4h4M20 15v4h-4"/>',
  edit: '<path d="M4 20h4L19 9l-4-4L4 16z"/><path d="M13.5 6.5l4 4"/>',
  folder: '<path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>',
  download: '<path d="M12 4v11"/><path d="M7 10l5 5 5-5"/><path d="M5 20h14"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  bulb: '<path d="M9 18h6M10 21h4"/><path d="M12 3a6 6 0 0 0-3.5 10.9c.6.5 1 1.2 1 2V16h5v-.1c0-.8.4-1.5 1-2A6 6 0 0 0 12 3z"/>',
  reset: '<path d="M4 12a8 8 0 1 0 2.3-5.7"/><path d="M4 4v4.5h4.5"/>',
  panelLeft: '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M9 4v16"/>',
  panelRight: '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M15 4v16"/>',
  close: '<path d="M6 6l12 12M18 6L6 18"/>',
  up: '<path d="M6 15l6-6 6 6"/>',
  down: '<path d="M6 9l6 6 6-6"/>',
  zoomOut: '<circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4M8 11h6"/>',
  loopcut: '<rect x="4" y="4" width="16" height="16" rx="2"/><path d="M12 2.5v19" stroke-dasharray="3 2"/>',
  knife: '<path d="M3.5 20.5 12 12"/><path d="M12 12 19.5 4.5c1.4 1.4 1.4 3.8 0 5.2L14.2 15z"/>',
  'circle-select': '<circle cx="12" cy="12" r="8" stroke-dasharray="3 2.5"/><circle cx="12" cy="12" r="1.6"/>',
  pivot: '<circle cx="12" cy="12" r="2.2"/><path d="M12 3v5.5M12 15.5V21M3 12h5.5M15.5 12H21"/><path d="M7 17.5a8 3 0 0 0 10 0" stroke-dasharray="2 2"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2.5v2.5M12 19v2.5M2.5 12H5M19 12h2.5M5.3 5.3l1.8 1.8M16.9 16.9l1.8 1.8M5.3 18.7l1.8-1.8M16.9 7.1l1.8-1.8"/>',
  sky: '<path d="M4 15a8 8 0 0 1 16 0z"/><path d="M2.5 19h19"/>',
  robot: '<rect x="5" y="8" width="14" height="9" rx="2"/><path d="M12 4v4M9 12h.01M15 12h.01M4 19h16"/>',
  overview: '<path d="M12 3l8 4.5v9L12 21l-8-4.5v-9z"/><path d="M12 12l8-4.5M12 12v9M12 12L4 7.5"/>',
  /** Crossed move arrows: an object the editor does not move (floor-plan structure). */
  moveOff: '<path d="M12 3v18M3 12h18"/><path d="M9 6l3-3 3 3M9 18l3 3 3-3M6 9l-3 3 3 3M18 9l3 3-3 3"/><path d="M4 4l16 16"/>',
  eye: '<path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
  /** Tracks of « Animer » (ANIMER-2b): locked, played alone. */
  lock: '<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>',
  solo: '<path d="M4 15v-3a8 8 0 0 1 16 0v3"/><rect x="3" y="14" width="4" height="6" rx="1"/><rect x="17" y="14" width="4" height="6" rx="1"/>',
  eyeOff: '<path d="M3 3l18 18"/><path d="M10.6 5.1A10.7 10.7 0 0 1 12 5c6.4 0 10 7 10 7a17 17 0 0 1-3.2 4.1M6.6 6.6C3.7 8.4 2 12 2 12s3.6 7 10 7a9.8 9.8 0 0 0 5.4-1.6"/><path d="M9.9 9.9a3 3 0 0 0 4.2 4.2"/>',
  /** Robot view: camera shutter, projector, lean the head left or right, keep a photo in memory. */
  leanLeft: '<path d="M7 7.5A7 7 0 1 1 5 12"/><path d="M3.5 6.5L7 7.5l-1 3.6"/><path d="M9 15.5l6-3.5"/>',
  leanRight: '<path d="M17 7.5A7 7 0 1 0 19 12"/><path d="M20.5 6.5L17 7.5l1 3.6"/><path d="M15 15.5l-6-3.5"/>',
  level: '<path d="M4 12h16"/><circle cx="12" cy="12" r="2"/>',
  gauge: '<path d="M3.5 17a8.5 8.5 0 1 1 17 0"/><path d="M12 17l4.5-5.5"/><path d="M6.5 12.5l1 .6M12 8.5v1.2M17.5 12.5l-1 .6"/>',
  sliders: '<path d="M4 7h9M17 7h3M4 17h3M11 17h9"/><circle cx="15" cy="7" r="2"/><circle cx="9" cy="17" r="2"/>',
  /** Projection corrections: keystone left or right side taller, top or bottom wider, mirrors. */
  keystoneLeft: '<path d="M4 4l16 4v8L4 20z"/>',
  keystoneRight: '<path d="M4 8l16-4v16L4 16z"/>',
  keystoneTop: '<path d="M3 5h18l-4 14H7z"/>',
  keystoneBottom: '<path d="M7 5h10l4 14H3z"/>',
  flipH: '<path d="M12 3v18"/><path d="M9 7L4 12l5 5z"/><path d="M15 7l5 5-5 5"/>',
  flipV: '<path d="M3 12h18"/><path d="M7 9l5-5 5 5z"/><path d="M7 15l5 5 5-5"/>',
  /** Plan tools: a rectangle room, walls corner by corner, a pillar, a door, the styles. */
  roomRect: '<rect x="4" y="6" width="16" height="12" rx="1"/><path d="M4 6l2-2M20 18l-2 2" opacity=".5"/>',
  portal: '<path d="M4 12h12"/><path d="M12 7l5 5-5 5"/><circle cx="19.5" cy="12" r="1.5"/><path d="M4 7v10"/>',
  duct: '<path d="M3 9h12v8h6M3 15h6V9"/><path d="M15 9v-2h6v10"/><path d="M5 12h2M11 12h2"/>',
  walls: '<path d="M4 20V8h7V4h9v16z"/><circle cx="4" cy="20" r="1.2"/><circle cx="4" cy="8" r="1.2"/><circle cx="11" cy="8" r="1.2"/><circle cx="11" cy="4" r="1.2"/>',
  pillar: '<rect x="9" y="4" width="6" height="16"/><path d="M6 4h12M6 20h12"/>',
  door: '<path d="M5 21h14"/><path d="M7 21V4h10v17"/><path d="M14 12h.01"/>',
  palette: '<path d="M12 3a9 9 0 1 0 0 18c1.1 0 1.6-.8 1.4-1.7-.3-1 .4-2 1.5-2H17a4 4 0 0 0 4-4c0-5.5-4-10.3-9-10.3z"/><circle cx="7.5" cy="11" r="1.2"/><circle cx="10" cy="7" r="1.2"/><circle cx="15" cy="7.5" r="1.2"/>',
  plan: '<rect x="4" y="4" width="16" height="16" rx="1"/><path d="M4 11h9v9M13 4v4"/>',
  /** Editor: history, actions on the selection (top bar of the view), scale and its proportions. */
  undo: '<path d="M9 14L4 9l5-5"/><path d="M4 9h11a5 5 0 0 1 0 10h-3"/>',
  redo: '<path d="M15 14l5-5-5-5"/><path d="M20 9H9a5 5 0 0 0 0 10h3"/>',
  trash: '<path d="M4 7h16"/><path d="M10 11v6M14 11v6"/><path d="M6 7l1 13h10l1-13"/><path d="M9 7V4h6v3"/>',
  paste: '<path d="M9 4h6v3H9z"/><path d="M15 5h3a1 1 0 0 1 1 1v14a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1h3"/><path d="M9 12h6M9 16h4"/>',
  copy: '<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2"/>',
  /** Uniform scale: the diagonal of a square, arrows at both corners. */
  ratio: '<rect x="4" y="4" width="16" height="16" rx="1.5" stroke-dasharray="3 2"/><path d="M7 17L17 7"/><path d="M12 7h5v5"/><path d="M7 12v5h5"/>',
  scale: '<rect x="4" y="11" width="9" height="9"/><path d="M13 11l7-7M15 4h5v5"/>',
  chain: '<path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1"/><path d="M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1"/>',
  chainOff: '<path d="M15 12l3-3a4 4 0 0 0-5.7-5.7L10 5.6"/><path d="M9 12l-3 3a4 4 0 0 0 5.7 5.7l2.3-2.3"/><path d="M4 4l16 16"/>',
  // Reactions (docs/45): what starts one, what it checks, what it does.
  bolt: '<path d="M13 3L5 13.5h6L10 21l8-10.5h-6z"/>',
  filter: '<path d="M4 5h16l-6 7.5V19l-4-2v-4.5z"/>',
  clock: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>',
  memory: '<rect x="5" y="4" width="14" height="16" rx="2"/><path d="M9 8h6M9 12h6M9 16h3"/>',
  message: '<path d="M4 6a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H10l-4 4v-4H6a2 2 0 0 1-2-2z"/>',
  send: '<path d="M4 12l16-8-6 16-3-6.5z"/><path d="M11 13.5L20 4"/>',
  branch: '<path d="M7 4v8a4 4 0 0 0 4 4h6"/><path d="M7 12h10"/><path d="M14 9l3 3-3 3M14 13l3 3-3 3"/>',
  grip: '<path d="M9 6h.01M15 6h.01M9 12h.01M15 12h.01M9 18h.01M15 18h.01" stroke-width="3"/>',
  flag: '<path d="M5 21V4"/><path d="M5 4h11l-2 4 2 4H5"/>',
  terminal: '<rect x="3" y="4" width="18" height="14" rx="2"/><path d="M7 9l3 2.5L7 14M12 14h5M8 21h8"/>',
  mesh: '<path d="M12 3l8 4.5v9L12 21l-8-4.5v-9z"/><path d="M12 12l8-4.5M12 12L4 7.5M12 12v9"/>',
  // Element modes of the Meshs atelier: a square face whose chosen part is drawn bold.
  'pick-vertex': '<path d="M5 19V5h14v14z" stroke-dasharray="2 2.6"/><circle cx="19" cy="5" r="2.6" fill="currentColor"/>',
  'pick-edge': '<path d="M5 19V5h14" stroke-dasharray="2 2.6"/><path d="M19 5v14H5" stroke-width="3"/>',
  'pick-face': '<path d="M5 19V5h14v14z" fill="currentColor" fill-opacity="0.45"/>',
  // View bar of the Meshs atelier: projection, grid, see-through, isolate, the four displays.
  projOrtho: '<path d="M4 9h11v11H4zM4 9l5-5h11v11l-5 5M15 9l5-5"/>',
  projPersp: '<path d="M3 8h12v12H3zM3 8l7-4h8v8l-3 8M15 8l3-4"/>',
  grid: '<path d="M8 5h8l5 14H3zM12 5v14M6.4 9.5h11.2M4.8 14h14.4"/>',
  xray: '<path d="M4 9h11v11H4z"/><path d="M9 15V4h11v11H9" stroke-dasharray="2.2 2.2"/>',
  isolate: '<path d="M4 8V4h4M16 4h4v4M20 16v4h-4M8 20H4v-4"/><rect x="8.5" y="8.5" width="7" height="7" rx="1" fill="currentColor"/>',
  group: '<rect x="3.5" y="3.5" width="17" height="17" rx="1.5" stroke-dasharray="3 2.4"/><rect x="7" y="7" width="5.5" height="5.5"/><rect x="12" y="12" width="5" height="5"/>',
  ungroup: '<rect x="3.5" y="3.5" width="8" height="8"/><rect x="12.5" y="12.5" width="8" height="8"/><path d="M15 4l5 5M20 4l-5 5"/>',
  ground: '<path d="M12 3v11M8 10.5l4 4 4-4"/><path d="M4 20h16"/>',
  slide: '<path d="M3 17h18"/><rect x="8" y="8" width="8" height="6"/><path d="M5.5 8.5L3 11l2.5 2.5M18.5 8.5L21 11l-2.5 2.5"/>',
  clean: '<path d="M10 4l1.7 5.3L17 11l-5.3 1.7L10 18l-1.7-5.3L3 11l5.3-1.7z"/><path d="M18.5 14.5v5M16 17h5"/>',
  unlock: '<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V8a4 4 0 0 1 7.6-1.7"/>',
  hitbox: '<path d="M12 3l8 4.5v9L12 21l-8-4.5v-9z" stroke-dasharray="3 2.2"/><path d="M12 9v6M9 12h6"/>',
  hitboxOnly: '<path d="M12 3l8 4.5v9L12 21l-8-4.5v-9z" stroke-dasharray="3 2.2"/><circle cx="12" cy="12" r="2.6" fill="currentColor"/>',
  viewGame: '<circle cx="12" cy="12" r="8.5"/><path d="M12 3.5a8.5 8.5 0 0 1 0 17c3-2.2 4.5-5 4.5-8.5S15 5.7 12 3.5z" fill="currentColor"/>',
  viewWire: '<circle cx="12" cy="12" r="8.5"/><ellipse cx="12" cy="12" rx="3.8" ry="8.5"/><path d="M3.5 12h17"/>',
  viewChecker: '<rect x="4" y="4" width="16" height="16" rx="1"/><path d="M4 4h8v8H4zM12 12h8v8h-8z" fill="currentColor"/>',
  viewNormals: '<path d="M3 17l7-4 11 3-7 4.5z"/><path d="M12 16V4M9 7l3-3 3 3"/>',
  brush: '<path d="M14.5 4.5l5 5-8.5 8.5-5-5z"/><path d="M6 13c-2 0-3 1.5-3 3.5V20h3.5c2 0 3.5-1 3.5-3"/>',
  bucket: '<path d="M4.5 11.5L11 5l7 7-6.5 6.5a2 2 0 0 1-2.8 0L4.5 14.3a2 2 0 0 1 0-2.8z"/><path d="M4 12h14"/><path d="M20.5 15.5c.8 1.2 1.2 2 1.2 2.7a1.2 1.2 0 0 1-2.4 0c0-.7.4-1.5 1.2-2.7z"/>',
  pipette: '<path d="M14.5 3.5l6 6-2.5 2.5-6-6z"/><path d="M13.5 8.5L5 17v3h3l8.5-8.5"/>',
} as const;

export type IconName = keyof typeof paths;

/** The inner markup of one icon (24 × 24, stroked), for a sprite symbol that shares it. */
export function iconPaths(name: IconName): string {
  return paths[name];
}

/** An icon as markup, hidden from screen readers (the button carries the name). */
export function icon(name: IconName) {
  return iconSvg(paths[name]);
}
