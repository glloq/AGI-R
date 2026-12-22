# PIECES-21 et PIECES-22 : ouvertures et lampes créées avec une pièce (2026-12-22)

Demandes de greg (2026-12-22) : une pièce ajoutée créait une ouverture qu'il ne pouvait pas modifier ; pareil pour les lumières de la pièce, à rendre modifiables et supprimables.

## Fait
- « Nouvelle pièce » : murs pleins par défaut (« Pièce collée à une autre » : Murs pleins, Passage ou Porte). Les cages d'escalier et ascenseurs gardent leur ouverture par défaut, réglée à part.
- Outil Pièces : un clic sur une ouverture (encadrement, linteau, vantail ou trou) la choisit ; carte « Ouverture choisie » (type, largeur, tous ses réglages, supprimer ; Suppr aussi).
- Outil Portes : un clic sur une ouverture existante la choisit au lieu d'en poser une autre ; la liste choisit aussi les passages et les arches, et chaque ligne a sa croix de suppression.
- Vue 3D sans outil : Suppr sur une partie d'une ouverture retire l'ouverture entière. Une porte automatique ou à deux vantaux n'est plus prise pour une porte commandée dans Orchestrer.
- Lampes du plan (posées avec la pièce ou à la main) : déplacées, réglées et supprimées dans la vue comme les autres. Le changement est écrit dans le plan ; il se perdait dès que la pièce était redessinée. Les autres lampes de la pièce restent où elles sont.
- À l'étage, les lampes d'une pièce passées en lampes posées restent à leur étage ; une suspension garde sa hauteur.

## Schéma
Champs facultatifs de `floorPlan.lamps[]` : `drop`, `lower`, `color`, `intensity`, `range`, `on`, `shadows` ; 192 lampes au plus au lieu de 48. Pas de migration.

## Où tester
Lab › Construire › Outils › Pièces, dans Complexe ou une salle vide. Rien de nouveau en jeu : Complexe n'est pas changée.

## Tests
- En entier : typecheck, lint, tests unitaires.
- Ciblés : `tests/plan-openings.test.ts`, `tests/e2e/pieces-etages.spec.ts` et les tests navigateur des portes et des lampes du plan ; suite complète par la CI de la PR.

## Limites
- Une arche n'a aucune pièce à cliquer hors des outils Pièces et Portes : elle se choisit dans l'un des deux.
- La taille d'une lampe vient de son modèle : l'échelle est refusée, avec la raison.
