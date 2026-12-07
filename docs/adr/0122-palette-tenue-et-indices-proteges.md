# ADR 0122 — Palette fixée tenue partout ; les couleurs des objets à mécanisme ne sont jamais ramenées d'office

Date : 2026-12-07. Statut : accepté. Documents : docs/53 § 7.5 quater. Suite de l'ADR 0119 (palette fixée du niveau).

## Contexte

L'ADR 0119 donne à la salle une palette fixée, stricte dans Meshs. Partout ailleurs, la palette n'est qu'une proposition : une couleur de Construire, une clé « Couleur » d'Animer ou un mouvement « Changer la couleur » de Réagir peuvent en sortir sans que l'auteur le voie. Le niveau perd alors l'unité de couleurs qu'il avait demandée.

Ramener chaque couleur à la plus proche de la palette est facile, mais dangereux pour une énigme. Deux leviers de couleurs voisines (un rouge et un orange) peuvent devenir identiques, et un voyant animé peut changer de teinte. Les règles du dépôt interdisent de retirer un indice nécessaire.

## Décision

1. **Un seul parcours** de toutes les couleurs de surface de la salle (`recolorSurfaces`) sert à la fois à les signaler (`offPalette`) et à les ramener (`snapToPalette`). Ce parcours couvre :
   - les objets ;
   - les finitions du plan ;
   - les clés et comportements `material.color` ;
   - les actions et mouvements de Réagir.

   Les deux usages ne peuvent donc pas diverger. Les couleurs de lumière, les lampes et les zones ne sont pas des surfaces et restent hors du parcours.
2. **Signaler sans imposer** : « Vérification » avertit (jamais une erreur). Le niveau se joue tel quel, et l'auteur décide.
3. **Ramener en une étape**, et seulement sur demande : « Tout ramener à la palette » passe par `commit` de l'éditeur de salle. Le résultat est validé par le schéma et s'annule par Ctrl + Z.
4. **Indices protégés** : une couleur qui touche un objet à mécanisme (porte, levier, console, voyant…) n'est jamais réécrite automatiquement. C'est le cas de la couleur de l'objet lui-même, d'une piste qui le vise et d'un mouvement joué sur lui. Elle reste signalée avec la mention « à régler à la main ». Les couleurs de signal ne sont jamais hors palette.

## Conséquences

- Un objet décoratif peint d'une couleur d'indice peut être ramené, puisque seul le mécanisme protège la couleur. Il appartient à l'auteur de donner un mécanisme aux objets dont la couleur compte, ou de régler leur couleur à la main.
- « Fixer la palette » ne garde que les 12 couleurs les plus utilisées. Les couleurs plus rares deviennent aussitôt « hors palette » : c'est voulu, l'auteur les voit au lieu de les perdre de vue.
- La palette sous les champs d'Animer et de Réagir est posée par un observateur de DOM (`apps/palette-fields.ts`). Les ateliers ne font que marquer leurs champs `data-surface-color` : aucun n'a de code de palette propre.
