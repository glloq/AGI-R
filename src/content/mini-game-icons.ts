/*
 * MJ-12 (docs/86 § 11, greg 2026-12-13): one small icon per mini-game for the Lab's choices; the
 * name shows on hover only. Plain SVG drawn in a 24 × 24 box, in the game's cabinet colour.
 * Lab icons, and the attract picture of the cabinet's screen (lot BA-1).
 */
import { CABINET_COLORS, MINI_GAMES, type MiniGameId } from './mini-games';

/** The drawing of each icon (SVG children); `c` is the game's colour. */
const SHAPES: Readonly<Record<MiniGameId, (c: string) => string>> = {
  interlock: c => `<g fill="${c}" stroke="none"><path d="M2 3h7v7h6v4H5V9H2zM15 3h7v9h-5V8h-2zM2 16h8v6H2zM14 16h8v6h-8z"/><circle cx="7" cy="7" r="1.5" fill="#17252e"/><circle cx="18" cy="6" r="1.5" fill="#17252e"/><circle cx="6" cy="19" r="1.5" fill="#17252e"/><circle cx="18" cy="19" r="1.5" fill="#17252e"/></g>`,
  'black-box': c => `<g stroke="${c}" fill="none" stroke-width="2"><path d="M1 7h5M1 17h5M18 12h5M6 4h12v16H6zM10 9a2 2 0 1 1 2 2v2m0 2v2"/></g>`,
  'fault-finder': c => `<g stroke="${c}" fill="none" stroke-width="2"><path d="M1 7h6l3 6 3-8 3 5h7M1 18h7m8 0h7M12 14v4m0 2v2"/></g>`,
  'microcode': c => `<path d="M2 5h12v6H8v8h10m-4-4 5 4-5 4M18 3l4 4-4 4" fill="none" stroke="${c}" stroke-width="2"/>`,
  'synchronizer': c => `<path d="M2 8h4V3h5v5h11M2 19h4v-6h5v6h11M8 1v22" fill="none" stroke="${c}" stroke-width="2"/>`,
  beams: c => `<path d="M2 17h5V7h10v10h5M4 4l6 6m4 0 6-6M4 14l6 6m4 0 6-6" stroke="${c}" stroke-width="2" fill="none"/>`,
  'relay-bench': c => `<path d="M1 12h8m6 0h8M9 5v14m6-14v14M5 21L19 3" stroke="${c}" stroke-width="2" fill="none"/>`,
  'inspection-cms': c => `<path d="M6 3h12v18H6zM2 6h4m-4 6h4m-4 6h4M18 6h4m-4 6h4m-4 6h4M9 7h3" stroke="${c}" stroke-width="2" fill="none"/>`,
  'factory-flow': c => `<path d="M2 14h20v5H2zM5 14V6h6v8M14 14V3h6v11" fill="none" stroke="${c}" stroke-width="2"/>`,
  classifier: c => `<g stroke="${c}" stroke-width="2" fill="none"><circle cx="5" cy="6" r="3"/><path d="M2 20l4-7 4 7zM10 6h4l4 6-5 5M18 12h5"/></g>`,
  target: c => `<circle cx="12" cy="12" r="9" fill="none" stroke="${c}" stroke-width="2.5"/><circle cx="12" cy="12" r="4" fill="${c}"/>`,
  pairs: c => `<rect x="3" y="5" width="8" height="14" rx="2" fill="${c}"/><rect x="13" y="5" width="8" height="14" rx="2" fill="none" stroke="${c}" stroke-width="2"/><circle cx="7" cy="12" r="2" fill="#fff"/>`,
  lights: c => `<circle cx="7" cy="7" r="3.2" fill="${c}"/><circle cx="17" cy="7" r="3.2" fill="none" stroke="${c}" stroke-width="1.8"/><circle cx="7" cy="17" r="3.2" fill="none" stroke="${c}" stroke-width="1.8"/><circle cx="17" cy="17" r="3.2" fill="${c}"/>`,
  wheels: c => `<rect x="3" y="4" width="5" height="16" rx="1.5" fill="${c}"/><rect x="9.5" y="4" width="5" height="16" rx="1.5" fill="${c}" opacity=".7"/><rect x="16" y="4" width="5" height="16" rx="1.5" fill="${c}" opacity=".45"/>`,
  sliding: c => `<rect x="3" y="3" width="8" height="8" rx="1.5" fill="${c}"/><rect x="13" y="3" width="8" height="8" rx="1.5" fill="${c}"/><rect x="3" y="13" width="8" height="8" rx="1.5" fill="${c}"/><rect x="13" y="13" width="8" height="8" rx="1.5" fill="none" stroke="${c}" stroke-dasharray="2 2"/>`,
  maze: c => `<path d="M3 3h18v18H3zM3 9h12M9 15h12M9 9v6" fill="none" stroke="${c}" stroke-width="2"/>`,
  sequence: c => `<path d="M12 12V3a9 9 0 0 1 9 9z" fill="${c}"/><path d="M12 12h9a9 9 0 0 1-9 9z" fill="${c}" opacity=".55"/><path d="M12 12v9a9 9 0 0 1-9-9z" fill="${c}" opacity=".8"/><path d="M12 12H3a9 9 0 0 1 9-9z" fill="${c}" opacity=".35"/>`,
  pipes: c => `<path d="M2 8h8v8h12" fill="none" stroke="${c}" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>`,
  crates: c => `<rect x="5" y="6" width="12" height="12" rx="1.5" fill="${c}"/><path d="M5 6l12 12M17 6L5 18" stroke="#0006" stroke-width="1.5"/><path d="M19 12h3" stroke="${c}" stroke-width="2"/>`,
  shooter: c => `<path d="M12 3v5M12 16v5M3 12h5M16 12h5" stroke="${c}" stroke-width="2"/><circle cx="12" cy="12" r="5" fill="none" stroke="${c}" stroke-width="2"/>`,
  crossing: c => `<rect x="2" y="7" width="9" height="4" rx="1.5" fill="${c}" opacity=".6"/><rect x="13" y="14" width="9" height="4" rx="1.5" fill="${c}" opacity=".6"/><circle cx="12" cy="20" r="2.5" fill="${c}"/><path d="M12 16V3" stroke="${c}" stroke-width="1.5" stroke-dasharray="2 2"/>`,
  rhythm: c => `<path d="M4 3v18M12 3v18M20 3v18" stroke="${c}" stroke-width="1.2" opacity=".5"/><rect x="2" y="6" width="4" height="3" rx="1" fill="${c}"/><rect x="10" y="12" width="4" height="3" rx="1" fill="${c}"/><rect x="18" y="16" width="4" height="3" rx="1" fill="${c}"/>`,
  detector: c => `<rect x="3" y="3" width="18" height="18" rx="2" fill="none" stroke="${c}" stroke-width="1.5"/><path d="M9 3v18M15 3v18M3 9h18M3 15h18" stroke="${c}" stroke-width="1" opacity=".6"/><path d="M10.5 16.5v-6l4 2-4 2" fill="${c}"/>`,
  dodge: c => `<rect x="4" y="3" width="4" height="4" fill="${c}" opacity=".6"/><rect x="15" y="8" width="5" height="4" fill="${c}" opacity=".6"/><rect x="8" y="18" width="8" height="3" rx="1.5" fill="${c}"/>`,
  tunnel: c => `<path d="M2 4q5 6 10 2t10 0M2 20q5-6 10-2t10 0" fill="none" stroke="${c}" stroke-width="2"/><circle cx="8" cy="12" r="2.5" fill="${c}"/>`,
  paddle: c => `<rect x="3" y="6" width="3" height="10" rx="1" fill="${c}"/><rect x="18" y="9" width="3" height="10" rx="1" fill="${c}" opacity=".6"/><circle cx="12" cy="12" r="2.2" fill="${c}"/><path d="M12 3v3M12 18v3" stroke="${c}" opacity=".5"/>`,
  snake: c => `<path d="M4 18h7V8h9" fill="none" stroke="${c}" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/><circle cx="20" cy="17" r="2" fill="${c}"/>`,
  bricks: c => `<rect x="2" y="3" width="6" height="3" fill="${c}"/><rect x="9" y="3" width="6" height="3" fill="${c}"/><rect x="16" y="3" width="6" height="3" fill="${c}"/><rect x="5" y="7.5" width="6" height="3" fill="${c}" opacity=".7"/><rect x="13" y="7.5" width="6" height="3" fill="${c}" opacity=".7"/><circle cx="12" cy="15" r="1.8" fill="${c}"/><rect x="7" y="19" width="10" height="2.5" rx="1.2" fill="${c}"/>`,
};

/** The icon of `game` as an inline SVG, its name as the accessible label. */
export function miniGameIcon(game: MiniGameId, size = 24, color: string = CABINET_COLORS[game]) {
  return `<svg viewBox="0 0 24 24" width="${size}" height="${size}" role="img" aria-label="${MINI_GAMES[game].label}">${SHAPES[game](color)}</svg>`;
}
