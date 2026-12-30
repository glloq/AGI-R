import { SLIME_TRAVELS, type SlimeJoint } from './slime-joints';

/**
 * Objects of the kit whose joints an animation drives (lot CLERK-2, docs/197 § 6): the same
 * « Pièce articulée » tracks as an articulated model (docs/105), a share of the travel from 0 to 1.
 * What a clip leaves alone goes on by itself.
 */
export interface KitJoint {
  readonly id: string;
  /** Name in « Animer ». */
  readonly label: string;
  /** The part of the body it is listed under. */
  readonly group: string;
  readonly axis: 'x' | 'y' | 'z';
  readonly from: number;
  readonly to: number;
  readonly unit: '°' | 'm' | '%';
  /** The value it has when nothing moves it. */
  readonly rest: number;
}

type Row = readonly [id: string, label: string, axis: KitJoint['axis'], from: number, to: number, unit: KitJoint['unit'], rest: number];
const joints = (group: string, rows: readonly Row[]): KitJoint[] => rows.map(([id, label, axis, from, to, unit, rest]) => ({ id, label, group, axis, from, to, unit, rest }));
/** The robot's own right and left; it rests with its hands on the keyboard, its eye on the sheet. */
const arm = (side: 'droit' | 'gauche', [turn, raise, elbow, bend]: readonly [number, number, number, number]) => joints(`Bras ${side}`, [
  [`epaule-${side}-tourne`, 'Épaule, tourne', 'y', -180, 180, '°', turn],
  [`epaule-${side}-leve`, 'Épaule, lève', 'x', -60, 180, '°', raise],
  [`coude-${side}`, 'Coude', 'x', 0, 170, '°', elbow],
  [`poignet-${side}-plie`, 'Poignet, plie', 'x', -180, 180, '°', bend],
  [`poignet-${side}-cote`, 'Poignet, de côté', 'z', -90, 90, '°', 0],
  [`poignet-${side}-tourne`, 'Poignet, tourne', 'y', -180, 180, '°', -turn],
  [`pince-${side}`, 'Pince, s’ouvre', 'z', 5, 34, '°', 8],
]);

export const CLERK_JOINTS: readonly KitJoint[] = [
  ...joints('Buste et tête', [
    ['buste-monte', 'Buste, monte', 'y', 0, 0.6, 'm', 0],
    ['buste-tourne', 'Buste, tourne', 'y', -180, 180, '°', 0],
    ['tete-tourne', 'Tête, tourne', 'y', -180, 180, '°', 62],
    ['tete-incline', 'Tête, s’incline', 'x', -45, 45, '°', 35],
  ]),
  ...arm('droit', [9, 26, 101, 128]),
  ...arm('gauche', [-6, 33, 90, 123]),
  ...joints('Objets', [
    ['bouton', 'Bouton rouge', 'y', 0, 0.024, 'm', 0],
    ['feuille', 'Feuille, en main droite', 'y', 0, 100, '%', 0],
    ['classeur', 'Classeur, en main droite', 'y', 0, 100, '%', 0],
    ['classeur-pose', 'Classeur, sur le comptoir', 'y', 0, 100, '%', 0],
  ]),
];

/** The legs of the quadruped, in the order of its parts: its own right is on −x, it faces +z. */
export const QUADRUPED_LEGS = [['avant-droite', 'avant droite'], ['avant-gauche', 'avant gauche'], ['arriere-droite', 'arrière droite'], ['arriere-gauche', 'arrière gauche']] as const;
/** At rest it stands: its feet follow its body until an animation takes a leg (lot CHIEN-1, docs/201). */
export const QUADRUPED_JOINTS: readonly KitJoint[] = [
  ...joints('Corps', [
    ['corps-monte', 'Corps, monte', 'y', -0.2, 0.3, 'm', 0],
    ['corps-cabre', 'Corps, se cabre', 'x', -40, 40, '°', 0],
    ['corps-penche', 'Corps, penche', 'z', -20, 20, '°', 0],
    ['corps-tourne', 'Corps, tourne', 'y', -30, 30, '°', 0],
    ['corps-bascule', 'Corps, bascule sur le côté', 'z', -90, 90, '°', 0],
  ]),
  ...joints('Tête et antenne', [
    ['tete-tourne', 'Tête, tourne', 'y', -80, 80, '°', 0],
    ['tete-leve', 'Tête, se lève', 'x', -45, 45, '°', 0],
    ['tete-penche', 'Tête, penche', 'z', -30, 30, '°', 0],
    ['antenne', 'Antenne, remue', 'z', -45, 45, '°', 0],
  ]),
  ...QUADRUPED_LEGS.flatMap(([id, label]) => joints(`Patte ${label}`, [
    [`cuisse-${id}`, 'Cuisse', 'x', -120, 120, '°', 29],
    [`patte-${id}`, 'Genou', 'x', -165, 0, '°', -58],
    [`ecart-${id}`, 'Cuisse, vers sa gauche', 'z', -40, 40, '°', 0],
  ])),
];


/** The Z-PET (lot Z-PET-1, docs/199): its own right and left; it rests with its eyes wide open. */
export const Z_PET_JOINTS: readonly KitJoint[] = [
  ...joints('Tête', [
    ['oreille-droite', 'Oreille droite, se lève', 'z', -27.5, 27.5, '°', 0],
    ['oreille-gauche', 'Oreille gauche, se lève', 'z', -27.5, 27.5, '°', 0],
    ['paupiere-droite', 'Paupière droite, se ferme', 'x', 0, 100, '%', 0],
    ['paupiere-gauche', 'Paupière gauche, se ferme', 'x', 0, 100, '%', 0],
    ['regard-cote', 'Regard, vers sa gauche', 'x', -100, 100, '%', 0],
    ['regard-haut', 'Regard, vers le haut', 'y', -100, 100, '%', 0],
    ['bec', 'Bec, s’ouvre', 'x', 0, 36.7, '°', 0],
  ]),
  ...joints('Corps', [['bascule', 'Bascule en avant', 'x', -9.2, 9.2, '°', 0]]),
];

const slime = (id: SlimeJoint, label: string, axis: KitJoint['axis'], unit: KitJoint['unit']): Row => { const [from, to, rest] = SLIME_TRAVELS[id]; return [id, label, axis, from, to, unit, rest]; };
/** A slime (docs/238 § 6): a ball that squashes, its lids, its eyes, its track, and its cannons when it has them. */
export const SLIME_JOINTS: readonly KitJoint[] = [
  ...joints('Corps', [
    slime('corps-hauteur', 'Hauteur', 'y', '%'), slime('corps-largeur', 'Largeur', 'x', '%'), slime('corps-monte', 'Décolle du sol', 'y', 'm'),
    slime('corps-bascule', 'Bascule en avant', 'x', '°'), slime('corps-penche', 'Penche', 'z', '°'), slime('corps-tourne', 'Tourne', 'y', '°'),
  ]),
  ...joints('Yeux', [slime('paupieres', 'Paupières, se ferment', 'y', '%'), slime('regard-cote', 'Regard, vers sa gauche', 'x', '%'), slime('regard-haut', 'Regard, vers le haut', 'y', '%')]),
  ...joints('Chenille et canons', [slime('chenille', 'Chenille, tourne', 'x', '°'), slime('canons', 'Canons, sortent', 'x', '%')]),
];

/** Where a value stands in the travel of its joint. */
export const jointShare = (joint: Pick<KitJoint, 'from' | 'to'>, value: number) => (value - joint.from) / (joint.to - joint.from);
export const jointValue = (joint: Pick<KitJoint, 'from' | 'to'>, share: number) => joint.from + (joint.to - joint.from) * share;
/** The name of its track in « Animer »: a joint alone does not say which arm. */
export const jointTitle = (joint: Pick<KitJoint, 'label' | 'group'>) => (/^(Bras|Patte)/.test(joint.group) ? `${joint.group} : ${joint.label.toLowerCase()}` : joint.label);
