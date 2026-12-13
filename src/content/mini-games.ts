/*
 * Lots MJ-1 and MJ-2 (docs/86): the mini-games played in the common 2D window. What the Studio
 * sheet, the window, the catalogue and the tests say of each game, and the window settings the
 * author chooses (type, size, colours). Pure data: imported by the schema, nothing heavy.
 */

/**
 * Every mini-game, from the easiest to the hardest for the player. The first three are the grid
 * games of lots E-7a and E-7b; the others are small arcade games drawn on a canvas.
 */
export const MINI_GAME_IDS = ['target', 'pairs', 'lights', 'sliding', 'sequence', 'pipes', 'dodge', 'paddle', 'snake', 'bricks'] as const;
export type MiniGameId = typeof MINI_GAME_IDS[number];

export interface MiniGameInfo {
  readonly label: string;
  /** « grid »: the size is the side of the grid (3 to 6); « arcade »: the size is the level (3 easy … 6 expert). */
  readonly kind: 'grid' | 'arcade';
  /** One sentence for the sheet (« Tourner les tuiles… »). */
  readonly rule: string;
  /** The controls, shown on the start screen of the window. */
  readonly hint: string;
  /** Shown once won. */
  readonly done: string;
  /** The family of the game in the sheet's list. */
  readonly group: 'Réflexes' | 'Mémoire' | 'Grilles' | 'Arcade';
  /** A short title for the prefab of the catalogue and the screen in the room. */
  readonly prompt: string;
}

export const MINI_GAMES: Readonly<Record<MiniGameId, MiniGameInfo>> = {
  target: { label: 'Cibles', kind: 'arcade', group: 'Réflexes', prompt: 'Calibrer le viseur',
    rule: 'Toucher les cibles avant qu’elles ne s’éteignent', hint: 'Clic ou toucher sur chaque cible allumée. Trois cibles manquées : perdu.', done: 'Réussi : viseur calibré.' },
  pairs: { label: 'Paires', kind: 'arcade', group: 'Mémoire', prompt: 'Apparier les modules',
    rule: 'Retourner les cartes deux par deux pour retrouver toutes les paires', hint: 'Clic, ou flèches puis Espace, pour retourner une carte.', done: 'Réussi : toutes les paires sont trouvées.' },
  lights: { label: 'Interrupteurs', kind: 'grid', group: 'Grilles', prompt: 'Rallumer le tableau de commande',
    rule: 'Basculer les interrupteurs (chacun change aussi ses voisins) pour tout allumer', hint: 'Basculer : clic, ou flèches puis Espace. Chaque interrupteur change aussi ses voisins. Tout allumer.', done: 'Réussi : tout est allumé.' },
  sliding: { label: 'Taquin', kind: 'grid', group: 'Grilles', prompt: 'Remettre les fusibles dans l’ordre',
    rule: 'Faire glisser les tuiles pour remettre les nombres dans l’ordre', hint: 'Glisser : clic sur une tuile voisine de la case vide, ou flèches puis Espace. Remettre les nombres dans l’ordre.', done: 'Réussi : tout est en ordre.' },
  sequence: { label: 'Séquence', kind: 'arcade', group: 'Mémoire', prompt: 'Rejouer le code lumineux',
    rule: 'Regarder les voyants s’allumer puis rejouer la même suite', hint: 'Clic sur un voyant, ou touches 1 2 3 4. Trois erreurs : perdu.', done: 'Réussi : code accepté.' },
  pipes: { label: 'Tuyaux', kind: 'grid', group: 'Grilles', prompt: 'Rétablir le circuit de refroidissement',
    rule: 'Tourner les tuiles pour relier l’entrée à la sortie', hint: 'Tourner : clic, ou flèches puis Espace. Relier l’entrée bleue à la sortie.', done: 'Réussi : l’eau passe.' },
  dodge: { label: 'Esquive', kind: 'arcade', group: 'Arcade', prompt: 'Traverser la pluie de débris',
    rule: 'Tenir jusqu’à la fin du compte à rebours sans être touché trois fois', hint: 'Flèches ou Q D, ou glisser le doigt. Trois chocs : perdu.', done: 'Réussi : passage tenu.' },
  paddle: { label: 'Raquettes', kind: 'arcade', group: 'Arcade', prompt: 'Battre le processeur de garde',
    rule: 'Renvoyer la balle et marquer avant la machine', hint: 'Flèches haut et bas, Z S, ou souris. Le premier qui atteint le score gagne.', done: 'Réussi : la machine est battue.' },
  snake: { label: 'Serpent', kind: 'arcade', group: 'Arcade', prompt: 'Guider la sonde jusqu’aux cellules',
    rule: 'Guider le serpent vers les cellules sans toucher les bords ni sa queue', hint: 'Flèches ou Z Q S D, ou toucher le côté où tourner.', done: 'Réussi : toutes les cellules sont prises.' },
  bricks: { label: 'Briques', kind: 'arcade', group: 'Arcade', prompt: 'Percer le pare-feu',
    rule: 'Casser toutes les briques avec la balle sans la laisser tomber', hint: 'Flèches ou Q D, ou souris. Espace lance la balle. Trois balles.', done: 'Réussi : le pare-feu est percé.' },
};

/** Words of the size of a game: « 4 × 4 » for a grid, a level for an arcade game. */
export const LEVEL_WORDS = ['Facile', 'Moyen', 'Difficile', 'Expert'] as const;
export const sizeWords = (game: MiniGameId, size: number) =>
  MINI_GAMES[game].kind === 'grid' ? `${size} × ${size}` : LEVEL_WORDS[Math.min(3, Math.max(0, size - 3))]!;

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

export const WINDOW_DEFAULTS = { frame: 'console', size: 'medium', background: '#10181d', frameColor: '#1c2b34', accent: '#4fb3e8' } as const;

/** The window of a game with every setting filled. */
export const windowOf = (window?: MiniGameWindow) => ({ ...WINDOW_DEFAULTS, ...window });

/** Black or white text, whichever reads best on `hex`. */
export function inkOn(hex: string) {
  const value = Number.parseInt(hex.slice(1), 16);
  const r = (value >> 16) & 255, g = (value >> 8) & 255, b = value & 255;
  return (r * 299 + g * 587 + b * 114) / 1000 > 140 ? '#11181c' : '#e8eef1';
}
