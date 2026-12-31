# ADR 0317 · Les humeurs de R-01 debout sont écrites comme des gestes

Date : 2026-12-31. docs/245.

## Contexte

Les humeurs du tank sont des fonctions du temps, sur la coque et les chenilles. L'humanoïde a en plus des bras, des genoux et des pieds, et l'auteur doit pouvoir changer ses mouvements.

## Décision

1. Debout, chaque humeur est une liste d'étapes dans les canaux et les limites des gestes de l'auteur. La tête garde l'humeur du tank : elle se tourne vers ce qui l'a provoquée.
2. Durée, priorité et déclenchement restent ceux de l'humeur. Le monde du jeu ne sait rien de la forme de l'animation.
3. La table est chargée à la demande, avec les niveaux qui permettent l'humanoïde.
4. La version de l'auteur pour l'humanoïde est un champ à part, qui passe avant celle de toutes les formes.

## Écarté

- Rétablir seulement l'inclinaison du tank : les bras et les genoux resteraient immobiles.
- Des fonctions de plus dans `robot-mood.ts` : tous les niveaux les chargeraient, et l'atelier ne pourrait pas les ouvrir en étapes fidèles.
- Une seule version de l'auteur pour toutes les formes : un geste de bras n'a pas de sens en tank compact.
