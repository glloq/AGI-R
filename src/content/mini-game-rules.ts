/*
 * Lots MJ-1, MJ-2 (docs/86): what each mini-game asks, its controls and its result, in words.
 * Loaded with the window and the Studio sheet, not in the game's first download.
 */
import type { MiniGameId } from './mini-games';

export interface MiniGameRule {
  /** One sentence for the sheet and the start screen (« Tourner les tuiles… »). */
  readonly rule: string;
  /** The controls. */
  readonly hint: string;
  /** Shown once won. */
  readonly done: string;
}

export const MINI_GAME_RULES: Readonly<Record<MiniGameId, MiniGameRule>> = {
  'black-box': { rule: 'Sonder les entrées et identifier la règle qui donne toujours la sortie Q.',
    hint: 'A à E changent les bits. Entrée sonde. ↑ ↓ sélectionnent une règle, Espace valide. ET exige deux 1, OU au moins un, XOR un seul.', done: 'Règle identifiée.' },
  'fault-finder': { rule: 'Trouver le premier module dont la sortie diffère du signal attendu.',
    hint: 'Flèches ou toucher pour sélectionner. Entrée mesure, Espace accuse. Le défaut inverse toutes les sorties à partir du module en panne.', done: 'Défaut isolé.' },
  'microcode': { rule: 'Programmer le robot pour atteindre le losange sans collision.',
    hint: '↑ avance, ← et → tournent. B avance au mur si disponible. Retour arrière retire, S lit un pas, Entrée exécute. Trois essais.', done: 'Trajet validé.' },
  'synchronizer': { rule: 'Aligner les impulsions des lignes au top marqué puis tester.',
    hint: '↑ ↓ choisissent une ligne. ← → ou − et + décalent sa phase. Entrée teste. P indique la période. Trois essais.', done: 'Signaux synchronisés.' },
  beams: { rule: 'Orienter les miroirs pour relier la source de gauche au capteur creux de droite.',
    hint: 'Toucher un miroir pour le retourner, ou le viser avec les flèches et valider par Entrée. Suivre le trait lumineux.', done: 'Liaison optique rétablie.' },
  'relay-bench': { rule: 'Régler les contacts de R-01 pour faire coïncider les deux chiffres de chaque sortie sur les quatre tests.',
    hint: 'Toucher un contact ou utiliser ← → et Espace. NO passe sur 1, NF sur 0. A ET B exige les deux, A OU B au moins un. Entrée valide.', done: 'Relais de R-01 calibrés.' },
  'inspection-cms': { rule: 'Réparer les puces. Repères blancs alignés et trois pattes séparées de chaque côté.',
    hint: 'Toucher une puce ou utiliser les flèches et Entrée. Choisir une puce conforme coûte un essai.', done: 'Carte de commande conforme.' },
  'factory-flow': { rule: 'Livrer chaque colis au quai indiqué, un seul par colonne de temps, sans dépasser le budget.',
    hint: '↑ ↓ changent de ligne. Q change le quai, D décale le colis en boucle. Chaque unité de délai coûte un crédit. Entrée lance les lots. Trois essais.', done: 'Lots livrés.' },
  classifier: { rule: 'Déduire la règle des exemples puis trier six pièces sans erreur.',
    hint: 'A accepte, R refuse. Entrée continue. XOR signifie un seul des deux critères.', done: 'Les six pièces sont bien classées.' },
  target: { rule: 'Toucher les cibles avant qu’elles ne s’éteignent',
    hint: 'Clic ou toucher sur chaque cible allumée. Trois cibles manquées : perdu.',
    done: 'Réussi : viseur calibré.' },
  pairs: { rule: 'Retourner les cartes deux par deux pour retrouver toutes les paires',
    hint: 'Clic, ou flèches puis Espace, pour retourner une carte.',
    done: 'Réussi : toutes les paires sont trouvées.' },
  lights: { rule: 'Basculer les interrupteurs (chacun change aussi ses voisins) pour tout allumer',
    hint: 'Basculer : clic, ou flèches puis Espace. Chaque interrupteur change aussi ses voisins. Tout allumer.',
    done: 'Réussi : tout est allumé.' },
  sliding: { rule: 'Faire glisser les tuiles pour remettre les nombres dans l’ordre',
    hint: 'Glisser : clic sur une tuile voisine de la case vide, ou flèches puis Espace. Remettre les nombres dans l’ordre.',
    done: 'Réussi : tout est en ordre.' },
  sequence: { rule: 'Regarder les voyants s’allumer puis rejouer la même suite',
    hint: 'Clic sur un voyant, ou touches 1 2 3 4. Trois erreurs : perdu.',
    done: 'Réussi : code accepté.' },
  pipes: { rule: 'Tourner les tuiles pour relier l’entrée à la sortie',
    hint: 'Tourner : clic, ou flèches puis Espace. Relier l’entrée bleue à la sortie.',
    done: 'Réussi : l’eau passe.' },
  crates: { rule: 'Pousser chaque caisse sur un repère, sans jamais pouvoir la tirer',
    hint: 'Flèches ou ZQSD, ou clic du côté où aller. U annule un coup ; « Recommencer » remet tout.',
    done: 'Réussi : conteneurs rangés.' },
  crossing: { rule: 'Traverser la halle jusqu’en haut sans se faire toucher par un chariot',
    hint: 'Flèches ou ZQSD, ou clic du côté où aller : une case par appui. Un choc ramène en bas.',
    done: 'Réussi : halle traversée.' },
  tunnel: { rule: 'Tenir dans le conduit jusqu’à la fin du compte à rebours sans toucher les parois',
    hint: 'La sonde tombe toute seule : clic, Espace ou ↑ la fait remonter.',
    done: 'Réussi : sonde sortie du conduit.' },
  dodge: { rule: 'Tenir jusqu’à la fin du compte à rebours sans être touché trois fois',
    hint: 'Flèches ou Q D, ou glisser le doigt. Trois chocs : perdu.',
    done: 'Réussi : passage tenu.' },
  paddle: { rule: 'Renvoyer la balle et marquer avant la machine',
    hint: 'Flèches haut et bas, Z S, ou souris. Le premier qui atteint le score gagne.',
    done: 'Réussi : la machine est battue.' },
  snake: { rule: 'Guider le serpent vers les cellules sans toucher les bords ni sa queue',
    hint: 'Flèches ou Z Q S D, ou toucher le côté où tourner.',
    done: 'Réussi : toutes les cellules sont prises.' },
  wheels: { rule: 'Tourner les molettes puis valider : chaque flèche dit s’il faut monter ou descendre',
    hint: 'Clic en haut ou en bas d’une molette, ou flèches ; Entrée valide.',
    done: 'Réussi : la combinaison est trouvée.' },
  maze: { rule: 'Mener la sonde jusqu’à la sortie du labyrinthe',
    hint: 'Flèches ou Z Q S D, ou toucher le côté où aller.',
    done: 'Réussi : la sonde est sortie.' },
  shooter: { rule: 'Abattre les drones avant qu’ils ne traversent l’écran',
    hint: 'Clic ou toucher sur un drone. Trop de drones passés : perdu.',
    done: 'Réussi : plus aucun drone parasite.' },
  rhythm: { rule: 'Jouer chaque note quand elle touche la ligne',
    hint: 'Touches 1 2 3 (ou J K L), ou toucher la colonne. Trop de notes manquées : perdu.',
    done: 'Réussi : les impulsions sont synchronisées.' },
  detector: { rule: 'Ouvrir toutes les cases sans fuite ; chaque chiffre compte les fuites voisines',
    hint: 'Clic pour ouvrir, clic droit (ou appui long, ou F) pour marquer une fuite.',
    done: 'Réussi : toutes les fuites sont localisées.' },
  bricks: { rule: 'Casser toutes les briques avec la balle sans la laisser tomber',
    hint: 'Flèches ou Q D, ou souris. Espace lance la balle. Trois balles.',
    done: 'Réussi : le pare-feu est percé.' },
};
