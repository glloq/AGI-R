import type { TableKind } from './kinds';
import { TABLE_LABELS } from './labels';

/*
 * Lot TABLES-1: what the Lab, the catalogue and the game window say of each puzzle table. Loaded
 * with them, never with the first room; the game window only reads labels.ts.
 */
export interface TableWords {
  readonly label: string;
  /** The title of its window by default, and the screen's prompt. */
  readonly prompt: string;
  /** Two or three words in the catalogue, then a line of help. */
  readonly detail: string;
  readonly hint: string;
  /** What the player does, for the author's sheet. */
  readonly rule: string;
}
const WORDS: Readonly<Record<TableKind, Omit<TableWords, 'label'>>> = {
  optics: { prompt: 'Amener la lumière aux capteurs', detail: 'Miroirs, filtres, prisme', hint: 'Le joueur pose miroirs, séparateurs, filtres et prisme pour amener la bonne couleur à chaque capteur',
    rule: 'Un rayon blanc entre par le bord. Chaque capteur veut exactement sa couleur : un filtre ne garde que les siennes, un séparateur fait deux rayons, le prisme écarte rouge, vert et bleu.' },
  'mirror-box': { prompt: 'Retrouver les miroirs cachés', detail: 'Rayons et déduction', hint: 'Des miroirs sont cachés dans la boîte : le joueur tire des rayons, regarde où ils sortent et refait le même montage',
    rule: 'Une lettre du bord tire un rayon dans la boîte fermée et montre sa sortie. Les miroirs du tiroir doivent envoyer chaque rayon à la même sortie ; tout montage qui se comporte comme la boîte gagne.' },
  shadows: { prompt: 'Projeter les deux ombres', detail: 'Cubes, lampes, silhouettes', hint: 'Le joueur empile des cubes entre deux lampes : leurs ombres doivent dessiner les deux silhouettes demandées',
    rule: 'L’ombre du mur du fond montre la plus haute pile de chaque colonne, celle du mur de côté la plus haute de chaque rangée. Le tiroir a juste assez de cubes : une pile doit souvent servir aux deux murs.' },
  colors: { prompt: 'Donner sa couleur à chaque capteur', detail: 'Lampes, filtres, mélangeurs', hint: 'Le joueur filtre et mélange la lumière de lampes rouge, verte et bleue pour donner sa couleur à chaque capteur',
    rule: 'La lumière va de la lampe au capteur de sa ligne. Un filtre ne garde que ses couleurs ; un mélangeur relie sa ligne à celle du dessous, qui portent alors toutes deux la somme des deux lumières.' },
  'light-table': { prompt: 'Faire apparaître le motif', detail: 'Plaques perforées', hint: 'Le joueur empile des plaques perforées, tournées comme il faut, pour ne laisser passer que le motif demandé',
    rule: 'La lumière ne passe que là où toutes les plaques empilées ont un trou. Une plaque reposée sur sa place tourne d’un quart de tour.' },
  electric: { prompt: 'Allumer les lampes comme demandé', detail: 'Pile, lampes, interrupteurs', hint: 'Le joueur pose lampes, interrupteurs et fils sur un circuit : chaque lampe doit briller comme demandé pour chaque état des interrupteurs',
    rule: 'Une lampe seule brille fort, deux à la suite brillent faiblement, un fil à côté d’une lampe l’éteint. Rien que des fils entre les bornes de la pile : le fusible saute.' },
  relay: { prompt: 'Câbler le schéma à contacts', detail: 'Contacts, relais, tempo', hint: 'Le joueur pose des contacts sur un schéma à relais pour que la sortie suive le chronogramme demandé',
    rule: 'Chaque ligne : deux contacts côte à côte, puis un en série, puis sa bobine. Un contact lit A, B, le relais K, la tempo T ou la sortie Q elle-même : de quoi faire un auto-maintien ou une minuterie.' },
  grafcet: { prompt: 'Écrire le cycle de la machine', detail: 'Étapes, actions, transitions', hint: 'Le joueur pose actions et conditions sur un Grafcet pour que les vérins fassent le cycle demandé',
    rule: 'Une action par étape, une condition par transition. Le cycle part au bouton dcy, passe d’étape en étape quand la condition devient vraie, et doit revenir à l’attente.' },
  program: { prompt: 'Programmer le petit robot', detail: 'Ordres et répétitions', hint: 'Le joueur aligne des tuiles d’ordres, avec des répétitions, pour mener le petit robot jusqu’au but',
    rule: 'Les ordres se lisent de haut en bas. « × 2 » et « × 3 » refont l’ordre posé juste avant. La rangée est trop courte sans les répétitions.' },
  gears: { prompt: 'Obtenir la vitesse demandée', detail: 'Roues dentées, rapports', hint: 'Le joueur pose des roues dentées sur les axes pour que la sortie tourne à la vitesse et dans le sens demandés',
    rule: 'Deux roues engrènent quand leurs dents font juste l’écart entre leurs axes. Deux roues du même axe, devant et derrière, tournent ensemble.' },
  neural: { prompt: 'Régler les neurones', detail: 'Poids et seuils', hint: 'Le joueur pose poids et seuils sur un petit réseau de neurones pour qu’il donne le résultat demandé',
    rule: 'Un neurone additionne ses entrées à 1, chacune multipliée par le poids de sa liaison, et donne 1 quand la somme atteint son seuil.' },
};

export const TABLE_WORDS = Object.fromEntries(Object.entries(WORDS).map(([kind, words]) => [kind, { label: TABLE_LABELS[kind as TableKind], ...words }])) as Readonly<Record<TableKind, TableWords>>;
