import { PROFILES, type Generation } from './mini-game-generations';
/*
 * Lots MJ-1 and MJ-2 (docs/86): the mini-games played in the common 2D window. What the Studio
 * sheet, the window, the catalogue and the tests say of each game, and the window settings the
 * author chooses (type, size, colours). Pure data: imported by the schema, nothing heavy.
 */

/**
 * The historical catalogue, from the easiest to the hardest for the player. The first three are the grid
 * games of lots E-7a and E-7b; the others are small arcade games drawn on a canvas.
 */
export const MINI_GAME_IDS = ['target', 'pairs', 'lights', 'wheels', 'sliding', 'maze', 'sequence', 'pipes', 'crates', 'shooter', 'crossing', 'rhythm', 'detector', 'dodge', 'tunnel', 'paddle', 'snake', 'bricks'] as const;
export const ALL_MINI_GAME_IDS = [...MINI_GAME_IDS, 'classifier', 'black-box', 'fault-finder', 'microcode', 'synchronizer', 'factory-flow', 'beams', 'inspection-cms', 'relay-bench', 'interlock'] as const;
export type MiniGameId = typeof ALL_MINI_GAME_IDS[number];

export interface MiniGameInfo {
  readonly generation: Generation;
  /** Other generations whose cabinet also takes it (docs/198: the memory console on a G0 terminal). */
  readonly also?: readonly Generation[];
  readonly ready?: true;
  readonly label: string;
  /** « grid »: the size is the side of the grid (3 to 6); « arcade »: the size is the level (3 easy … 6 expert). */
  readonly kind: 'grid' | 'arcade';
  /** The family of the game in the sheet's list. */
  readonly group: 'Réflexes' | 'Mémoire' | 'Logique' | 'Grilles' | 'Arcade';
  /** A short title for the prefab of the catalogue and the screen in the room. */
  readonly prompt: string;
  /** MJ-3 (answer 566): what « lives » and « goal » mean for this game, when the author may set them. */
  readonly lives?: string;
  readonly goal?: string;
  /** What `from` means, when the first round may ask for more than one (docs/198). */
  readonly from?: string;
}

/**
 * MJ-12 (docs/86 § 11): the colour of the arcade cabinet for each game (sides, marquee, buttons),
 * chosen with the game in the sheet. Bright for arcade, cooler for logic and memory.
 */
export const CABINET_COLORS: Readonly<Record<MiniGameId, string>> = {
  interlock: '#cfa357',
  'black-box': '#8dffc0', 'fault-finder': '#ffbf63',
  'microcode': '#65ffda',
  'synchronizer': '#64e8ff',
  beams: '#91f7b7', 'relay-bench': '#85f5ce', 'inspection-cms': '#ffc661',
  'factory-flow': '#72fbd0',
  classifier: '#62f6cf', target: '#e5604f', pairs: '#b46cf0', lights: '#f2c230', wheels: '#3fb8a8', sliding: '#5a8de8', maze: '#4fc36a',
  sequence: '#e8508e', pipes: '#2fa4d8', crates: '#c08a3e', shooter: '#ff6a2a', crossing: '#8ad13c', rhythm: '#d14fd8',
  detector: '#3f7fd8', dodge: '#ff9a1f', tunnel: '#22c4c4', paddle: '#f08a24', snake: '#3ccf5a', bricks: '#e8483c',
};

/** Rules and controls (rules, hints, results) are in mini-game-rules.ts, loaded with the window. */
export const MINI_GAMES: Readonly<Record<MiniGameId, MiniGameInfo>> = {
  interlock: { generation: 'g2', ready: true, label: 'INTERLOCK', kind: 'arcade', group: 'Logique', prompt: 'Reconstituer le panneau mécanique' },
  'black-box': { generation: 'g0', ready: true, label: 'Black Box', kind: 'arcade', group: 'Logique', prompt: 'Identifier la règle cachée' },
  'fault-finder': { generation: 'g2', ready: true, label: 'Fault Finder', kind: 'arcade', group: 'Logique', prompt: 'Localiser le module défaillant' },
  'microcode': { generation: 'g3', ready: true, label: 'Microcode', kind: 'arcade', group: 'Logique', prompt: 'Programmer le robot' },
  'synchronizer': { generation: 'g2', ready: true, label: 'Synchronizer', kind: 'arcade', group: 'Logique', prompt: 'Synchroniser les impulsions' },
  beams: { generation: 'g0', ready: true, label: 'Faisceaux', kind: 'arcade', group: 'Logique', prompt: 'Rétablir la liaison optique' },
  'relay-bench': { generation: 'g2', ready: true, label: 'Banc de relais', kind: 'arcade', group: 'Logique', prompt: 'Régler les relais de R-01', lives: 'Essais de validation' },
  'inspection-cms': { generation: 'g2', ready: true, label: 'Inspection CMS', kind: 'arcade', group: 'Logique', prompt: 'Contrôler la carte de commande', lives: 'Erreurs permises' },
  'factory-flow': { generation: 'g2', ready: true, label: 'Factory Flow', kind: 'arcade', group: 'Logique', prompt: 'Régler les convoyeurs' },
  classifier: { generation: 'g3', ready: true, label: 'Classifier', kind: 'arcade', group: 'Logique', prompt: 'Qualifier le tri neuronal' },
  target: { generation: 'g1', ready: true, label: 'Cibles', kind: 'arcade', group: 'Réflexes', prompt: 'Calibrer le viseur', lives: 'Cibles manquées permises', goal: 'Cibles à toucher' },
  pairs: { generation: 'g1', ready: true, label: 'Paires', kind: 'arcade', group: 'Mémoire', prompt: 'Apparier les modules' },
  lights: { generation: 'g0', ready: true, label: 'Interrupteurs', kind: 'grid', group: 'Grilles', prompt: 'Rallumer le tableau de commande' },
  sliding: { generation: 'g0', ready: true, label: 'Taquin', kind: 'grid', group: 'Grilles', prompt: 'Remettre les fusibles dans l’ordre' },
  sequence: { generation: 'g1', also: ['g0'], ready: true, label: 'Séquence', kind: 'arcade', group: 'Mémoire', prompt: 'Rejouer le code lumineux', lives: 'Erreurs permises', goal: 'Longueur du code', from: 'Longueur au départ' },
  pipes: { generation: 'g2', ready: true, label: 'Tuyaux', kind: 'grid', group: 'Grilles', prompt: 'Rétablir le circuit de refroidissement' },
  dodge: { generation: 'g1', ready: true, label: 'Esquive', kind: 'arcade', group: 'Arcade', prompt: 'Traverser la pluie de débris', lives: 'Chocs permis', goal: 'Secondes à tenir' },
  paddle: { generation: 'g1', ready: true, label: 'Raquettes', kind: 'arcade', group: 'Arcade', prompt: 'Battre le processeur de garde', goal: 'Points pour gagner' },
  snake: { generation: 'g1', ready: true, label: 'Serpent', kind: 'arcade', group: 'Arcade', prompt: 'Guider la sonde jusqu’aux cellules', goal: 'Cellules à prendre' },
  wheels: { generation: 'g0', ready: true, label: 'Molettes', kind: 'arcade', group: 'Logique', prompt: 'Trouver la combinaison', lives: 'Essais' },
  maze: { generation: 'g0', ready: true, label: 'Labyrinthe', kind: 'arcade', group: 'Grilles', prompt: 'Sortir la sonde du réseau' },
  shooter: { generation: 'g1', ready: true, label: 'Tir', kind: 'arcade', group: 'Arcade', prompt: 'Abattre les drones parasites', lives: 'Drones qui passent', goal: 'Drones à abattre' },
  rhythm: { generation: 'g2', ready: true, label: 'Rythme', kind: 'arcade', group: 'Arcade', prompt: 'Synchroniser les impulsions', lives: 'Notes manquées permises', goal: 'Notes à jouer' },
  detector: { generation: 'g2', ready: true, label: 'Détecteur', kind: 'arcade', group: 'Logique', prompt: 'Localiser les fuites', lives: 'Fuites touchées permises' },
  crates: { generation: 'g2', ready: true, label: 'Caisses', kind: 'arcade', group: 'Logique', prompt: 'Ranger les conteneurs sur leurs repères' },
  crossing: { generation: 'g2', ready: true, label: 'Traversée', kind: 'arcade', group: 'Réflexes', prompt: 'Traverser la halle des chariots', lives: 'Chocs permis', goal: 'Traversées' },
  tunnel: { generation: 'g2', ready: true, label: 'Tunnel', kind: 'arcade', group: 'Arcade', prompt: 'Piloter la sonde dans le conduit', lives: 'Chocs permis', goal: 'Secondes à tenir' },
  bricks: { generation: 'g1', ready: true, label: 'Briques', kind: 'arcade', group: 'Arcade', prompt: 'Percer le pare-feu', lives: 'Balles' },
};

/**
 * JEUX-3 (docs/115): the sizes an author can choose, from the simplest to the hardest. A grid
 * game takes it as the side of its grid (2 × 2 … 7 × 7); an arcade game as its level.
 */
export const MINI_GAME_SIZES = [2, 3, 4, 5, 6, 7] as const;

/** Words of the size of a game: « 4 × 4 » for a grid, a level for an arcade game. */
export const LEVEL_WORDS = ['Découverte', 'Facile', 'Moyen', 'Difficile', 'Expert', 'Maître'] as const;

/**
 * The level an arcade game is built at: -1 (« Découverte ») … 4 (« Maître »). Facile stays 0 and
 * Expert 3, as before JEUX-3: a screen saved then plays the same game.
 */
export const levelOf = (size: number) => Math.min(4, Math.max(-1, Math.round(size) - 3));

export const sizeWords = (game: MiniGameId, size: number) =>
  MINI_GAMES[game].kind === 'grid' ? `${size} × ${size}` : LEVEL_WORDS[levelOf(size) + 1]!;

/** The look of the window's frame (« type de fenêtre »). */
export const WINDOW_FRAMES = ['console', 'arcade', 'tablet', 'plain'] as const;
export const WINDOW_FRAME_WORDS: Record<typeof WINDOW_FRAMES[number], string> = { console: 'Console', arcade: 'Borne d’arcade', tablet: 'Tablette', plain: 'Sobre' };
export const WINDOW_SIZES = ['small', 'medium', 'large', 'full'] as const;
export const WINDOW_SIZE_WORDS: Record<typeof WINDOW_SIZES[number], string> = { small: 'Petite', medium: 'Moyenne', large: 'Grande', full: 'Plein écran' };

export interface MiniGameWindow {
  readonly frame?: typeof WINDOW_FRAMES[number];
  readonly size?: typeof WINDOW_SIZES[number];
  /** Behind the game. */
  readonly background?: string;
  /** The frame and the title bar. */
  readonly frameColor?: string;
  /** The colour of what the player acts on (water, paddle, lit switch…). */
  readonly accent?: string;
}

export const WINDOW_DEFAULTS = { frame: 'console', size: 'large', background: '#10181d', frameColor: '#1c2b34', accent: '#4fb3e8' } as const;

/** The window of a game with every setting filled. */
export const windowOf = (window?: MiniGameWindow) => ({ ...WINDOW_DEFAULTS, ...window });

/** Black or white text, whichever reads best on `hex`. */
export function inkOn(hex: string) {
  const value = Number.parseInt(hex.slice(1), 16);
  const r = (value >> 16) & 255, g = (value >> 8) & 255, b = value & 255;
  return (r * 299 + g * 587 + b * 114) / 1000 > 140 ? '#11181c' : '#e8eef1';
}

/** Readiness is independent of a title's permanent home. No generation means the original 18. */
export const catalogue = (generation?: Generation): readonly MiniGameId[] => generation === undefined
  ? MINI_GAME_IDS : ALL_MINI_GAME_IDS.filter(id => (MINI_GAMES[id].generation === generation || MINI_GAMES[id].also?.includes(generation)) && MINI_GAMES[id].ready);

export const defaultGame = (id: Generation) => id === 'g1' ? 'paddle' : catalogue(id)[0]!;

export function validCatalogue(grid: { generation?: Generation; game: MiniGameId; choice?: readonly MiniGameId[]; window?: MiniGameWindow }) {
  const ids = catalogue(grid.generation);
  const choices = grid.choice;
  if (grid.generation !== undefined && grid.window) {
    if (!ids.length) return false;
    const look = gameLook(grid);
    for (const key of ['frame', 'background', 'accent', 'frameColor'] as const) {
      if (grid.window[key] !== undefined && grid.window[key] !== look[key]) return false;
    }
  }
  return ids.includes(grid.game) && (!choices || (choices.length >= 2 && choices.length <= MINI_GAME_IDS.length && choices.every(id => ids.includes(id))
    && (grid.generation === undefined || (new Set(choices).size === choices.length && choices.includes(grid.game)))));
}

export function gameLook(grid: { generation?: Generation; window?: MiniGameWindow }) {
  const { generation, window } = grid;
  if (!generation) return windowOf(window);
  const { frame, background, frameColor, accent } = PROFILES[generation];
  return { frame, background, frameColor, accent: generation === 'g0' && window?.accent === '#ffb000' ? '#ffb000' : accent,
    size: window?.size ?? WINDOW_DEFAULTS.size };
}
