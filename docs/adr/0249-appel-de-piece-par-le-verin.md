# ADR 0249 — L'appel de pièce est porté par le vérin

Date : 2026-12-24. Statut : accepté. Demande de greg. Détail : [docs/177](../177-equipements-industriels.md).

## Décision

Le vérin stoppeur nomme la machine qu'il sert (`feeds`). La simulation en déduit si elle est prête.

## Pourquoi

Un fil de la machine vers le vérin ne suffit pas : entre l'ouverture et l'arrivée de la pièce, la machine est encore vide et en appellerait une seconde. Avec les blocs existants, il fallait une zone, un « OU » et un « NON » par machine. Un seul choix dans une liste dit la même chose, et Orchestrer l'écrit en une phrase.

## Conséquences

Aucune montée de schéma. Les anciennes butées gardent leur comportement, avec le nouveau modèle.

## Retour arrière

Sans `feeds`, le vérin espace les pièces par sa durée ou obéit à son entrée.
