# ADR 0235 — La logique des machines est calculée, jamais recopiée

Date : 2026-12-23. Statut : accepté. Détail : docs/163.

## Contexte
Les machines d'une ligne se commandent par leur place et par quelques champs. Ni Orchestrer ni Animer ne montraient cet enchaînement.

## Décision
- La feuille « Ligne de production » et les cycles sont calculés depuis les objets, avec les mêmes règles que le moteur (tapis sous la machine, durées de `routeClip`, étapes `ARM_STEPS` partagées).
- Les réglages affichés écrivent dans les champs de l'objet. Aucun champ nouveau, pas de montée de schéma.

## Conséquences
Toute carte qui a des machines a sa feuille, sans travail de l'auteur. Si le moteur change sa façon de passer une pièce, `production-line.ts` doit suivre . Les tests vérifient les durées contre l'animation du moteur, et l'ordre attendu sur la carte Usine.
Écarté : convertir les machines en animations ou en réactions modifiables, qui auraient pu contredire le moteur.
