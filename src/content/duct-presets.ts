/*
 * Kinds of duct offered by the « Conduits » tool (lot CD-1, docs/81; greg 2026-12-12: « pour
 * l'instant on a qu'un mode et on va le garder le temps de tout valider »). Only « Conduit simple »
 * is ready; the others are shown greyed (« bientôt ») so that the tool's shape is seen now. Each one
 * says what it will lay: `fields` the duct fields that the engine already plays (PL-10 to PL-29),
 * `missing` what the engine still lacks. A preset becomes ready by setting `ready` once greg has
 * validated it, with the code that lays it in duct-tool.ts.
 */

export type DuctPresetId = 'simple' | 'hatch' | 'auto' | 'locked' | 'cross' | 'climb' | 'fall' | 'teleport' | 'dead-end';

export interface DuctPreset {
  readonly id: DuctPresetId;
  readonly name: string;
  readonly help: string;
  readonly ready: boolean;
  /** Fields of `floorPlan.ducts` / `portals` that it sets, already played by the engine. */
  readonly fields: readonly string[];
  /** What the engine lacks for it (empty: only the tool's gestures are missing). */
  readonly missing?: string;
  /** A small drawing (SVG body in a 72 × 44 box). */
  readonly picture: string;
}

export const DUCT_PRESETS: readonly DuctPreset[] = [
  { id: 'simple', name: 'Conduit simple', help: 'ouvert aux deux bouts, R-01 replié y passe', ready: true, fields: ['points', 'height', 'look', 'light'],
    picture: '<path d="M6 30 H40 V12 H66" fill="none" stroke="#a7b0b5" stroke-width="9" stroke-linejoin="round"/>' },
  { id: 'hatch', name: 'Trappe commandée', help: 'un bout fermé par une trappe qui s’ouvre sur un signal (reliez-la dans Automatiser)', ready: true, fields: ['hatch'],
    picture: '<path d="M6 22 H50" stroke="#a7b0b5" stroke-width="9"/><rect x="50" y="12" width="6" height="20" fill="#f2c230"/>' },
  { id: 'auto', name: 'Ouverture automatique', help: 'la trappe s’ouvre quand R-01 approche, se referme derrière', ready: false, fields: ['hatch'], missing: 'ouverture à l’approche (champ optionnel + moteur)',
    picture: '<path d="M6 22 H44" stroke="#a7b0b5" stroke-width="9"/><path d="M50 12 L58 6 M50 32 L58 38" stroke="#f2c230" stroke-width="4"/><circle cx="30" cy="22" r="3" fill="#4fb36c"/>' },
  { id: 'locked', name: 'Clé ou disquette', help: 'la trappe ne s’ouvre qu’avec une clé ou une disquette, prise de l’autre côté', ready: false, fields: ['hatch'], missing: 'serrure de trappe liée à un objet (champ optionnel + logique)',
    picture: '<path d="M6 22 H46" stroke="#a7b0b5" stroke-width="9"/><rect x="48" y="12" width="6" height="20" fill="#f2c230"/><rect x="58" y="16" width="10" height="12" rx="1" fill="#7fd3ff"/>' },
  { id: 'cross', name: 'Croisement', help: 'finissez le conduit sur un autre : il s’y raccorde par le côté (embranchement)', ready: true, fields: ['points'],
    picture: '<path d="M6 22 H66 M36 4 V40" stroke="#a7b0b5" stroke-width="9"/>' },
  { id: 'climb', name: 'Montée, descente', help: 'l’arrivée plus haut ou plus bas que le départ : rampe ou marches sur le dernier côté', ready: true, fields: ['levels'],
    picture: '<path d="M6 34 H26 L46 12 H66" fill="none" stroke="#a7b0b5" stroke-width="8" stroke-linejoin="round"/>' },
  { id: 'fall', name: 'Chute', help: 'un trou au fond, posé d’un clic : R-01 tombe dans la pièce, un conduit dessous ou le noir', ready: true, fields: ['openings', 'portals'],
    picture: '<path d="M6 14 H66" stroke="#a7b0b5" stroke-width="8"/><rect x="30" y="10" width="12" height="8" fill="#0f1a20"/><path d="M36 22 V40 M30 34 L36 40 L42 34" fill="none" stroke="#c8473d" stroke-width="3"/>' },
  { id: 'teleport', name: 'Téléportation', help: 'un bout fermé qui envoie R-01 au point cliqué d’un autre conduit', ready: true, fields: ['capped', 'portals'],
    picture: '<path d="M6 30 H30" stroke="#a7b0b5" stroke-width="8"/><path d="M42 14 H66" stroke="#a7b0b5" stroke-width="8"/><path d="M30 30 Q36 8 42 14" fill="none" stroke="#7fd3ff" stroke-width="2.5" stroke-dasharray="3 3"/>' },
  { id: 'dead-end', name: 'Cul-de-sac', help: 'un bout fermé par un mur, il peut finir hors des pièces (plus tard : pente trop raide où R-01 glisse)', ready: true, fields: ['capped'], missing: 'pente trop raide (PL-22)',
    picture: '<path d="M6 22 H52" stroke="#a7b0b5" stroke-width="9"/><path d="M56 10 V34" stroke="#c9d1d6" stroke-width="5"/>' },
];
