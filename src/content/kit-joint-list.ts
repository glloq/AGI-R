import { CLERK_JOINTS, QUADRUPED_JOINTS, SLIME_JOINTS, Z_PET_JOINTS, jointTitle, type KitJoint } from './kit-joints';
import { BODY_TRAVELS, hasBodyJoints } from './body-joints';
import { MACHINE_JOINTS, type JointedMachine } from './machine-joints';

/* The joints of every model of the kit with their names, for the ateliers (lots CLERK-2, CHIEN-1, JOINTS-1). */

/** Their names, one per id: the same id is the same thing on every machine. */
const WORDS: Readonly<Record<string, string>> = {
  tourelle: 'Tourelle', bras: 'Bras', 'avant-bras': 'Avant-bras', main: 'Main', poignet: 'Poignet', pince: 'Pince', doigt: 'Doigt', roue: 'Roue', helice: 'Hélice', brosse: 'Brosse',
  volet: 'Volet', ventilateur: 'Ventilateur', meule: 'Meule', tambour: 'Tambour', verin: 'Vérin', machoire: 'Mâchoire', porte: 'Porte', barre: 'Barre de lecture', tete: 'Tête', foret: 'Foret',
  chariot: 'Chariot', bobine: 'Bobine', bobines: 'Bobines de feuillard', rouleau: 'Rouleau', cloche: 'Cloche', ruban: 'Rouleau de ruban', coulisse: 'Coulisse', 'moule-fixe': 'Demi-moule côté buse', 'moule-mobile': 'Demi-moule côté vérin',
  vis: 'Vis d’injection', lame: 'Lame', tampon: 'Tampon', tige: 'Tige', poussoir: 'Poussoir', plaque: 'Plaque', pied: 'Pied', torche: 'Torche', aiguille: 'Aiguille', poutre: 'Poutre', patin: 'Patin',
  'bras-gauche': 'Bras de pliage gauche', 'bras-droit': 'Bras de pliage droit', 'bobine-pleine': 'Bobine d’étiquettes', 'bobine-vide': 'Bobine du ruban',
  'porte-entree': 'Porte d’entrée', 'meule-entree': 'Meule d’entrée', 'ventilateur-entree': 'Ventilateur d’entrée', 'ventilateur-milieu': 'Ventilateur du milieu', 'ventilateur-sortie': 'Ventilateur de sortie', 'meule-sortie': 'Meule de sortie', 'porte-sortie': 'Porte de sortie',
  'tourelle-plafond': 'Tourelle du plafond', 'bras-plafond': 'Bras du plafond', 'roue-milieu-gauche': 'Roue du milieu gauche', 'roue-milieu-droite': 'Roue du milieu droite',
};
/** « bras-arriere » is « Bras arrière »: its own words, or those of its start, then where it is. */
export function machineJointLabel(id: string): string {
  if (WORDS[id]) return WORDS[id];
  const cut = id.lastIndexOf('-');
  return cut < 0 ? id : `${machineJointLabel(id.slice(0, cut))} ${id.slice(cut + 1).replace('arriere', 'arrière')}`;
}
const machineJoints = (model: JointedMachine): KitJoint[] => MACHINE_JOINTS[model].map(({ id, kind, axis, from, to }) => ({
  id, label: machineJointLabel(id), group: 'Pièces mobiles', axis, from, to, unit: kind === 'turn' ? '°' : 'm', rest: 0,
}));

/** The body of a mobile robot, moved whole over its wheels (docs/238 § 10). */
export const BODY_JOINTS: readonly KitJoint[] = ([['corps-monte', 'Corps, monte', 'y', 'm'], ['corps-cabre', 'Corps, se cabre', 'x', '°'], ['corps-penche', 'Corps, penche', 'z', '°'], ['corps-tourne', 'Corps, tourne', 'y', '°']] as const)
  .map(([id, label, axis, unit]) => ({ id, label, group: 'Corps', axis, from: BODY_TRAVELS[id][0], to: BODY_TRAVELS[id][1], unit, rest: 0 }));

/** The name of the track of one of them. */
export const bodyTitle = (id: string) => jointTitle(BODY_JOINTS.find(joint => joint.id === id)!);

const kitJointsOf = new Map<string, readonly KitJoint[]>([
  ['clerk-station', CLERK_JOINTS], ['quadruped', QUADRUPED_JOINTS], ['z-pet', Z_PET_JOINTS], ['slime', SLIME_JOINTS], ...(Object.keys(MACHINE_JOINTS) as JointedMachine[]).map(model => [model, hasBodyJoints(model) ? [...BODY_JOINTS, ...machineJoints(model)] : machineJoints(model)] as const),
]);
/** The joints of a model of the kit; undefined when an animation can only move it whole. */
export const kitJoints = (model: string | undefined): readonly KitJoint[] | undefined => (model === undefined ? undefined : kitJointsOf.get(model));
