# ADR 0246 — Orchestrer s'ouvre sur des phrases, et tout se règle au centre

Date : 2026-12-24. Statut : accepté (choix A de greg). Remplace l'arrivée sur le graphe et la fiche dans l'inspecteur (ADR 0197, ADR 0203 pour la fenêtre « Quand / Faire »). Détail : [docs/174](../174-orchestrer-clair.md).

## Décision

1. L'onglet s'ouvre sur une phrase par réaction, rangée par pièce. Le schéma en nœuds reste à un clic, et ce choix est gardé.
2. Les réglages d'une réaction, d'une mémoire ou d'un lien s'ouvrent au centre. L'inspecteur montre la vue 3D et l'objet.
3. Un déclencheur, une condition et une action se choisissent par le même composant, en deux temps, avec recherche.

## Pourquoi

Une phrase se lit sans suivre de fil et tient sur une ligne ; le graphe d'un niveau réel dépasse plusieurs écrans. Un réglage à côté de ce qu'il change évite l'aller-retour vers un volet étroit.

## Conséquences

Aucun changement du format des niveaux ni du jeu exporté. La fenêtre « Quand / Faire » disparaît : la fiche du centre a déjà la largeur.

## Retour arrière

Ouvrir par défaut sur `schema` dans `automation-editor/index.ts` (`prefs.mode`).
