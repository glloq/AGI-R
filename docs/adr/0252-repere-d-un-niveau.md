# ADR 0252 — Un repère de quatre nombres, calé sur un niveau qui tient sa cadence

Date : 2026-12-24. Statut : accepté. Valeurs acceptées par greg. Détail : [docs/180](../180-limites-d-un-niveau.md).

## Décision

Le Lab affiche quatre limites : 800 objets par niveau ; par vue, 250 objets, 70 000 triangles et 4 vraies lampes. Elles deviennent les budgets de « PC modeste » (`RESOURCE_BUDGETS_VERSION` 3). Un compte sans rapport avec le coût mesuré perd sa limite ou la voit relevée.

## Pourquoi

La jauge disait 245 % sur un niveau fluide : un auteur ne pouvait plus s'y fier. Une seconde jauge à côté aurait donné deux réponses à la même question.

## Conséquences

Les pourcentages des niveaux existants baissent. Aucun niveau, schéma ni poids du jeu ne change : le moniteur ne vit que dans le Lab. La table des budgets de docs/51 § 4 est remplacée par `budgets.ts` et docs/180 pour ces comptes.

## Complément du 2026-12-31

Le 0 % de la jauge est la pièce vide avec R-01 (demande de greg), les limites restent à 100 % (`RESOURCE_BUDGETS_VERSION` 4). Soustraire la même part à la valeur et à la limite évite de cacher un dépassement. Mesure : [docs/180](../180-limites-d-un-niveau.md).

## Retour arrière

Remettre les anciens seuils dans `budgets.ts`.
