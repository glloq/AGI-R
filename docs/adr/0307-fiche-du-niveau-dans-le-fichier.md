# ADR 0307 · La fiche du niveau est écrite à l'export, dans le fichier

Date : 2026-12-29. docs/235.

## Contexte

Deux fichiers d'un même niveau ne se distinguaient que par leur nom. greg a refusé un outil de comparaison : l'auteur gère ses fichiers, avec les infos qu'ils portent.

## Décision

1. Un champ facultatif `identity` dans le niveau : auteurs, 20 dernières versions, empreinte. Aucune migration.
2. La version est un numéro qui monte à « Exporter le niveau », si l'empreinte du niveau a changé. L'auteur n'a rien à tenir à jour.
3. L'export est un fait, pas une modification : la fiche ne crée pas de pas d'annulation et vaut pour tout l'historique.
4. Les noms sont tapés par l'auteur. Rien n'est pris du compte, du navigateur ou du système : les fichiers sont publics.
5. Le jeu exporté ne contient pas la fiche.

## Écarté

- Un numéro tapé à la main : oublié, donc faux.
- Une montée à chaque export : deux fichiers identiques auraient deux numéros.
- La fiche dans un fichier à part : perdue dès le premier envoi.
