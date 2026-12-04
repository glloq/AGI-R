# ADR 0068 — Haut-parleur et interphone : annonces sous-titrées (schéma v30)

Date : 2026-12-04. Statut : accepté, implémenté et testé (rendu logiciel) ; non qualifié matériel. Détail : [docs/engine/30](../engine/30-haut-parleurs.md).

## Contexte

La liste du concepteur demande un interphone ou un haut-parleur mural (« audio à créer », docs/38 et docs/21). Le moteur ne joue que de brefs signaux de mécanismes ; rien ne permettait à une salle de dire quelque chose au joueur.

## Décision

1. **Un mécanisme générique `speaker`** dans les registres partagés (Player, Studio, Lab) : message, mélodie de chiffres facultative, durée. Front montant de l’entrée ou E : il annonce ; sa sortie dit qu’il parle.
2. **Le monde ne connaît que le temps de l’annonce** (trois nombres par haut-parleur, dans l’instantané) ; la session affiche le sous-titre, joue le carillon et les notes, et note l’annonce dans le carnet.
3. **Sons synthétisés** (Web Audio), comme les autres signaux : aucun fichier à télécharger, rien sur un ancien PC.
4. **Le texte d’abord** : le sous-titre et le carnet écrivent le message et les notes. Le son ne porte jamais seul un indice nécessaire (AGENTS.md).

## Écarté

- **Voix enregistrées ou synthèse vocale** : fichiers lourds ou dépendance au navigateur ; à reconsidérer pour la campagne, en plus du sous-titre.
- **Atténuation avec la distance** : rendrait une annonce manquée selon la place du robot ; le carnet suffit à la retrouver.
- **Mécanisme distinct pour l’interphone** : même comportement ; l’interphone est un modèle qui porte `speaker`.

## Conséquences

- Annonces d’accueil, codes donnés à l’interphone, mélodies à reproduire et consignes d’ordre se construisent avec les blocs existants (zone, bouton, clavier, séquence).
- Coût mesuré : 1,1 µs par tick pour quatre haut-parleurs.
