# ADR 0310 · Personnages : un atelier sur les données existantes

Date : 2026-12-29. Statut : proposé (étape 1 à essayer par greg).

## Contexte

Les réglages d'un personnage étaient répartis entre Construire, Animer et Orchestrer. greg veut un atelier spécialisé qui puisse grandir ([docs/238](../238-atelier-personnages.md)).

## Décision

- L'atelier réemploie les sections de réglage existantes sur le document du niveau. Il n'a ni données, ni historique, ni moteur à lui.
- Il garde la vue 3D et la sélection de Construire au lieu d'ouvrir une seconde vue.
- La liste des personnages se déduit des registres du moteur. Aucun champ n'est ajouté au niveau.

## Conséquences

Un réglage ajouté à une section paraît dans les deux ateliers. Le jeu ne pèse rien de plus. Les comportements à états et la conduite de R-01 demanderont leurs propres décisions.
