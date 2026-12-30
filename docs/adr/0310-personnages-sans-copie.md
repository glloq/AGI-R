# ADR 0310 · Personnages : un atelier sur les données existantes

Date : 2026-12-29. Statut : proposé (à essayer par greg avant la fusion).

## Contexte

Les réglages d'un personnage étaient répartis entre Construire, Animer et Orchestrer. greg veut un atelier qui puisse grandir, avec plusieurs modes par personnage, comme R-01 ou un boss ([docs/238](../238-atelier-personnages.md)).

## Décision

- Personnages règle le personnage seul ; Construire, ses points et ses déclenchements ; Orchestrer les montre tous. L'atelier n'a ni données, ni historique, ni moteur à lui.
- **Un mode est une étape d'une mémoire du niveau.** Passages et animations de mode sont des réactions ordinaires, que les ateliers savent écrire et relire. Une machine à états séparée aurait doublé Orchestrer et caché de la logique.
- La liste des personnages se déduit des registres du moteur.
- **Un mouvement d'origine se remplace par une animation du niveau** (`entity.moves`, ou `entity.modeTraits[mode].moves` pour une humeur) : le jeu garde son mouvement, la version de l'auteur le recouvre pièce par pièce. Copier les mouvements du jeu dans chaque niveau les aurait figés.
- Personnages ne déplace rien dans le niveau (greg, 2026-12-30) : les trajets sont à Construire et à Animer.
- Champs facultatifs ajoutés : `entity.moves`, `entity.limits`, `entity.modes`, `entity.modeTraits`, `clip.role`, `clip.mode`, `clip.owner`, `route.move`, `route.play`, `route.legs[].play`, `settings.robotDrive` (la conduite de R-01, en parts de sa conduite habituelle).

## Conséquences

Un mode se lit comme toute mémoire : une porte, un dialogue ou un objectif peut en dépendre. Une réaction trop particulière sort des choix simples et se règle dans Orchestrer. Un niveau sans ces champs se lit comme avant.
