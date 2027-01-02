import type { ToolEntry } from './route-tool';

/*
 * What the tool open in « Outils » is for and how it is used, in the inspector as long as nothing is
 * chosen (CONTROLE-1, greg 2026-12-31: every tool can be chosen, with its information there): how to
 * pose, how to take back what is posed, where it is set. The same three lines for every tool.
 */
type Use = readonly [pose: string, choose: string, set: string];

const EQUIPMENT_USE: Use = [
  'cliquez un modèle, il suit la souris ; la molette le tourne, un clic le pose (sol, mur ou plafond), autant de fois que voulu ; Échap arrête. Ou glissez-le dans la vue.',
  'un clic sur l’objet dans la vue, ou sur son nom dans la liste de l’outil.',
  'ses réglages prennent la place de ce texte. Glissez l’objet pour le déplacer, Suppr le retire.',
];
const LINE_USE: Use = [
  'choisissez un modèle, puis cliquez point après point dans la vue ; Entrée finit le tracé, Échap l’abandonne. « Relier » joint deux points d’un coup.',
  'un clic sur le tracé dans la vue, ou sur son nom dans la liste de l’outil.',
  'ses points se glissent dans la vue ; modèle, taille et options prennent la place de ce texte.',
];
const USES: Readonly<Record<string, Use>> = {
  rooms: [
    'choisissez ce que vous tracez (pièce, cloison, pilier, zone…), puis glissez ou cliquez sur le sol de la vue.',
    'avec « Choisir et modifier », un clic sur une pièce, un mur, une cloison ou un pilier ; un double-clic cadre la pièce.',
    'sa fiche prend la place de ce texte. Glissez un mur pour l’avancer (Maj : toute la ligne), « + » l’ouvre ; Ctrl+D duplique la pièce, Suppr retire ce qui est choisi.',
  ],
  ducts: [
    'glissez d’un point à un autre dans la vue, ou cliquez point après point ; Entrée finit le conduit.',
    'un clic sur le conduit dans la vue, ou sur son nom dans la liste de l’outil.',
    'forme, ouvertures et tapis roulant prennent la place de ce texte. Ses points se glissent dans la vue.',
  ],
  doors: [
    'choisissez un modèle, puis cliquez un mur dans la vue ; sur un mur extérieur, la porte reste fermée tant qu’aucune pièce n’est derrière.',
    'un clic sur la porte dans la vue.',
    'taille, encadrement, ouverture et modèle prennent la place de ce texte. Glissez la porte le long du mur.',
  ],
  windows: [
    'choisissez un modèle, puis cliquez un mur dans la vue, à la hauteur voulue ; entre deux pièces, on voit l’autre ; sur un mur extérieur, la fenêtre montre la vue choisie (jour, nuit, mur d’en face…).',
    'un clic sur la fenêtre dans la vue, ou sur son nom dans la liste de l’outil.',
    'taille, hauteur du bas, modèle, vitre et vue prennent la place de ce texte. Glissez la fenêtre sur le mur, Suppr la retire.',
  ],
  stairs: [
    'entre deux étages, choisissez une cage ou un ascenseur, puis cliquez près d’un mur : il se colle dehors, son entrée vers la pièce (l’étage du dessus s’ajoute s’il manque). Un escalier simple ou un modèle se pose d’un clic dans la pièce.',
    'un clic sur l’escalier ou l’ascenseur dans la vue.',
    'type, sens et étages desservis prennent la place de ce texte. L’entrée d’une cage se glisse comme une porte, l’escalier la suit ; « Dessous » ferme un escalier droit en placard.',
  ],
  notes: [
    'cliquez un objet, un mur ou le sol dans la vue, puis écrivez.',
    'un clic sur la note dans la vue, ou dans la liste de l’outil.',
    'son texte prend la place de celui-ci ; « C’est fait » la range.',
  ],
  teleport: [
    'cliquez une porte ou un passage dans la vue, puis le sol où R-01 ressort.',
    'un clic sur son nom dans la liste de l’outil.',
    'son arrivée, le sens et le demi-tour prennent la place de ce texte.',
  ],
};

const sentence = (text: string) => `${text.charAt(0).toUpperCase()}${text.slice(1)}${/[.!?]$/.test(text) ? '' : '.'}`;

export const toolUse = (tool: ToolEntry): Use => USES[tool.key] ?? (tool.kind === 'route' ? LINE_USE : EQUIPMENT_USE);

export function toolAbout(tool: ToolEntry): HTMLElement[] {
  const title = document.createElement('h2');
  title.textContent = tool.name;
  const help = document.createElement('p');
  help.className = 'hint';
  help.textContent = sentence(tool.help);
  const list = document.createElement('dl');
  for (const [index, text] of toolUse(tool).entries()) {
    const name = document.createElement('dt'), said = document.createElement('dd');
    name.textContent = ['Poser', 'Choisir', 'Régler'][index]!;
    said.textContent = sentence(text);
    list.append(name, said);
  }
  return [title, help, list];
}
